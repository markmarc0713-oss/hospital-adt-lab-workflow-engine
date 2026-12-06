import socket
import datetime
import os

MLLP_START = b'\x0b'
MLLP_END = b'\x1c\x0d'

def send_mllp(host, port, hl7_msg):
    payload = MLLP_START + hl7_msg.replace('\n', '\r').encode('utf-8') + MLLP_END
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.settimeout(5.0)
        s.connect((host, port))
        s.sendall(payload)
        raw_resp = s.recv(4096)
    return raw_resp.strip(b'\x0b\x1c\x0d').decode('utf-8', errors='replace')

def run_regression():
    ts = datetime.datetime.now().strftime("%Y%m%d%H%M%S")
    test_cases = [
        {
            "name": "TC-01: Valid ED Patient Admission (ADT^A01)",
            "port": 6671,
            "expected_msa": "AA",
            "msg": (
                f"MSH|^~\\&|ED_REG|METRO_HEALTH_NY|MIRTH_HOSP_HUB|METRO_HEALTH_NY|{ts}||ADT^A01|MSG_ADT_{ts}_01|P|2.5\r"
                "PID|1||SYNTH_MRN_9001^^^METRO_HEALTH^MR||TEST^DONALD^J||19800101|M\r"
                "PV1|1|E|ED_BAY_04^01^A\r"
            )
        },
        {
            "name": "TC-02: Non-Compliant Lab Order Missing NPI & ICD-10 (Must Reject MSA|AE)",
            "port": 6671,
            "expected_msa": "AE",
            "msg": (
                f"MSH|^~\\&|EPIC_ORD|METRO_HEALTH_NY|MIRTH_HOSP_HUB|METRO_HEALTH_NY|{ts}||ORM^O01|MSG_ORM_{ts}_ERR1|P|2.5\r"
                "PID|1||SYNTH_MRN_9002^^^METRO_HEALTH^MR||TEST^DAISY^M||19850505|F\r"
                "PV1|1|O|CARDIOLOGY_CLINIC\r"
                "ORC|NW|ORD_77881|||||||20261205090000|||INVALID_NPI\r"
                "OBR|1|ORD_77881||85025^CBC WITH DIFF^CPT\r"
                "DG1|1|I10||\r"
            )
        },
        {
            "name": "TC-03: Upstream Remediated Replay for MRN_9002 (Auto-Close Ticket)",
            "port": 6671,
            "expected_msa": "AA",
            "msg": (
                f"MSH|^~\\&|EPIC_ORD|METRO_HEALTH_NY|MIRTH_HOSP_HUB|METRO_HEALTH_NY|{ts}||ORM^O01|MSG_ORM_{ts}_FIX1|P|2.5\r"
                "PID|1||SYNTH_MRN_9002^^^METRO_HEALTH^MR||TEST^DAISY^M||19850505|F\r"
                "PV1|1|O|CARDIOLOGY_CLINIC\r"
                "ORC|NW|ORD_77881|||||||20261205091500|||1234567890^SMITH^JOHN^^^DR\r"
                "OBR|1|ORD_77881||85025^CBC WITH DIFF^CPT\r"
                "DG1|1|I10|R53.83^OTHER FATIGUE^I10\r"
            )
        },
        {
            "name": "TC-04: Unresolved Rejected Order for Morning Triage Queue (MRN_9003)",
            "port": 6671,
            "expected_msa": "AE",
            "msg": (
                f"MSH|^~\\&|OUTPATIENT_CLINIC|METRO_HEALTH_NY|MIRTH_HOSP_HUB|METRO_HEALTH_NY|{ts}||ORM^O01|MSG_ORM_{ts}_OPEN|P|2.5\r"
                "PID|1||SYNTH_MRN_9003^^^METRO_HEALTH^MR||TEST^MICKEY^M||19751118|M\r"
                "PV1|1|O|NEUROLOGY_CLINIC\r"
                "ORC|NW|ORD_77999|||||||20261205092000|||\r"
                "OBR|1|ORD_77999||80053^COMPREHENSIVE METABOLIC PANEL^CPT\r"
                "DG1|1|I10||\r"
            )
        },
        {
            "name": "TC-05: Critical Potassium Lab Result Escalation (ORU^R01 HH Flag)",
            "port": 6672,
            "expected_msa": "AA",
            "msg": (
                f"MSH|^~\\&|LIS_LAB|METRO_HEALTH_NY|MIRTH_HOSP_HUB|METRO_HEALTH_NY|{ts}||ORU^R01|MSG_ORU_{ts}_CRIT|P|2.5\r"
                "PID|1||SYNTH_MRN_9001^^^METRO_HEALTH^MR||TEST^DONALD^J||19800101|M\r"
                "OBX|1|NM|2823-3^POTASSIUM^LN||6.8|mmol/L|3.5-5.1|HH|||F\r"
            )
        }
    ]

    results = []
    all_passed = True

    for tc in test_cases:
        ack = send_mllp("127.0.0.1", tc["port"], tc["msg"])
        actual_msa = "UNKNOWN"
        for line in ack.split('\r'):
            if line.startswith("MSA|"):
                parts = line.split('|')
                if len(parts) > 1:
                    actual_msa = parts[1]
        passed = (actual_msa == tc["expected_msa"])
        if not passed:
            all_passed = False
        results.append((tc["name"], tc["expected_msa"], actual_msa, "PASS" if passed else "FAIL", ack.strip()))
        print(f"[{ 'PASS' if passed else 'FAIL' }] {tc['name']} -> MSA|{actual_msa}")

    os.makedirs("docs", exist_ok=True)
    report_path = "docs/UAT_SignOff_Report.md"
    with open(report_path, "w", encoding="utf-8") as f:
        f.write("# EHR Quarterly Upgrade — Interface Regression & Compliance UAT Report\n\n")
        f.write(f"- **Execution Timestamp (EST)**: {datetime.datetime.now().isoformat()}\n")
        f.write("- **Environment**: Pre-Production / Stage (Synthetic De-Identified Test Patients Only)\n")
        f.write("- **Compliance Standard**: HIPAA § 164.312(b) & § 164.312(c)(1) — Zero Manual Payload Tampering\n")
        f.write(f"- **Overall Sign-Off Status**: **{'APPROVED FOR GO-LIVE' if all_passed else 'BLOCKED - DEFECTS FOUND'}**\n\n")
        f.write("| Test Case | Expected MSA | Actual MSA | Status |\n")
        f.write("| :--- | :--- | :--- | :--- |\n")
        for name, exp, act, status, _ in results:
            f.write(f"| {name} | `{exp}` | `{act}` | **{status}** |\n")
        f.write("\n## Raw MLLP ACK/NACK Evidence\n\n")
        for name, _, _, status, ack in results:
            f.write(f"### {name} ({status})\n```hl7\n{ack}\n```\n\n")

    print(f"\nRegression completed. Sign-Off Report saved to: {report_path}")

if __name__ == "__main__":
    run_regression()

