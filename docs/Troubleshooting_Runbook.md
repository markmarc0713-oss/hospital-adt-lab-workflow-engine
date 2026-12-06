# Hospital Interface Support Runbook (Tier 1 / Tier 2 Troubleshooting SOP)

## 1. Morning Queue Triage Protocol (09:00 AM Daily Checklist)
1. Open **Mirth Connect Dashboard** and filter by channels with `Errored > 0` or `Queued > 10`.
2. Inspect the oldest errored message first (FIFO order) to prevent downstream clinical sequence out-of-order issues (e.g., `ADT^A03` Discharge arriving before `ADT^A01` Admit).
3. Classify every error into one of **three standard resolution paths**:

| Error Category | Symptoms in Mirth Logs | Authorized Junior Engineer Action | Prohibited Action (HIPAA Red Line) |
| :--- | :--- | :--- | :--- |
| **A. Upstream Clinical / Format Defect** | `MSA|AE` returned; missing 10-digit NPI (`ORC-12`), missing ICD-10 (`DG1-3`), or pipe `|` delimiter shift. | Export `MSH-10` Control ID + error screenshot; open **ServiceNow** ticket for sending clinic/LIS to fix in source EHR and **Replay**. | **NEVER** manually edit patient demographics, codes, or clinical values inside Mirth and reprocess. |
| **B. Transient Network / Downstream Timeout** | `Connection refused`, `SocketTimeoutException`, or `Queued` backlog during scheduled LIS/EHR maintenance. | Verify TCP port connectivity (`Test-NetConnection`), confirm downstream maintenance window closed, then select messages and click **Reprocess**. | Do not purge queued clinical messages without clinical analyst sign-off. |
| **C. Defensive Code / Mapping Defect** | `JavaScriptTransformerException` (e.g., missing optional `DG1` segment) or unmapped local test code in lookup table. | Patch defensive null-check in Stage/Test, validate with synthetic patient `TEST^DONALD`, deploy via Change Request, and **Reprocess** affected messages. | Never deploy unvalidated script edits directly to Production without regression testing. |

## 2. How to Reproduce & Practice Troubleshooting Locally
1. Run `python scripts/simulate_production_incidents.py` to inject real-world malformed/edge-case payloads (or send samples from `docs/Dirty_Payload_Samples.md`).
2. Open Mirth Dashboard -> Double-click `Channel_1_ADT_ORM_Triage` -> Inspect the `Errors`, `Mappings`, and `Response` tabs.
3. Observe how missing segments or pipe shifts surface in Rhino JS, issue ServiceNow remediation notice, and verify closed-loop `Reprocess`.
