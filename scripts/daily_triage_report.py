import mysql.connector
import datetime

def generate_morning_triage():
    conn = mysql.connector.connect(
        host="127.0.0.1",
        port=3309,
        user="mirth_svc",
        password="MirthSvcPass2026!",
        database="hospital_integration"
    )
    cursor = conn.cursor(dictionary=True)
    cursor.execute("""
        SELECT ticket_id, msg_control_id, patient_mrn_hash, message_type, sending_facility, reject_reason, created_at
        FROM daily_triage_tickets
        WHERE ticket_status = 'OPEN_REJECTED'
        ORDER BY created_at ASC
    """)
    tickets = cursor.fetchall()
    cursor.close()
    conn.close()

    print("=" * 76)
    print(f"DAILY INTERFACE QUEUE TRIAGE REPORT — {datetime.datetime.now().strftime('%Y-%m-%d 09:00 AM EST')}")
    print("HIPAA NOTICE: Zero plaintext PHI included. Reference MSH-10 Control IDs only.")
    print("=" * 76)

    if not tickets:
        print("Queue Healthy: 0 OPEN_REJECTED tickets requiring upstream follow-up.")
        return

    for t in tickets:
        print(f"\n[Ticket #{t['ticket_id']}] Facility: {t['sending_facility']} | Type: {t['message_type']}")
        print(f"  MSH-10 Control ID : {t['msg_control_id']}")
        print(f"  MRN SHA-256 Hash  : {t['patient_mrn_hash'][:16]}...")
        print(f"  Rejection Reason  : {t['reject_reason']}")
        print(f"  Action Required   : Send ServiceNow notice to {t['sending_facility']} analyst to remediate in source EHR and replay.")

if __name__ == "__main__":
    generate_morning_triage()

