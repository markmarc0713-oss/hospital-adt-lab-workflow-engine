# Hospital HL7 v2 Dirty Payload & Upstream Remediation Samples

This reference guide documents the **5 most frequent upstream HL7 v2.5 data defects** encountered during daily Tier-1/Tier-2 hospital interface triage, alongside their compliant **upstream-remediated replay payloads** (per HIPAA § 164.312(c)(1) zero-tampering policy).

---

## 1. Missing 10-Digit Ordering Provider NPI (`ORC-12.1`)
- **Symptom**: `COMPLIANCE REJECT: Invalid/Missing 10-digit Ordering Provider NPI (ORC-12.1)`
- **Root Cause**: Unmapped or inactive provider profile in upstream Epic order entry.

### Rejected Dirty Payload (`MSA|AE`)
```hl7
MSH|^~\&|EPIC_ORD|METRO_HEALTH_NY|MIRTH_HOSP_HUB|METRO_HEALTH_NY|20261206115001||ORM^O01|DIRTY_NO_NPI_01|P|2.5
PID|1||SYNTH_MRN_7001^^^METRO_HEALTH^MR||TEST^LINDA^K||19790322|F
PV1|1|O|ONCOLOGY_CLINIC
ORC|NW|ORD_5001|||||||20261206115000|||
OBR|1|ORD_5001||85025^CBC WITH DIFF^CPT
DG1|1|I10|C50.919^MALIGNANT NEOPLASM OF BREAST^I10
```

### Upstream Remediated Replay (`MSA|AA` -> Auto-Closes Ticket)
```hl7
MSH|^~\&|EPIC_ORD|METRO_HEALTH_NY|MIRTH_HOSP_HUB|METRO_HEALTH_NY|20261206121501||ORM^O01|REPLAY_FIX_NPI_01|P|2.5
PID|1||SYNTH_MRN_7001^^^METRO_HEALTH^MR||TEST^LINDA^K||19790322|F
PV1|1|O|ONCOLOGY_CLINIC
ORC|NW|ORD_5001|||||||20261206121500|||1457382910^CHEN^EMILY^^^DR
OBR|1|ORD_5001||85025^CBC WITH DIFF^CPT
DG1|1|I10|C50.919^MALIGNANT NEOPLASM OF BREAST^I10
```

---

## 2. Unescaped Pipe-Delimiter Field Shift (`|`)
- **Symptom**: Fields right-shift by one position when an unescaped `|` is entered in a text field (`1234567890^LEE|DAVID`).
- **Root Cause**: Upstream system failed to escape HL7 delimiter characters (`\F\`).

### Dirty Payload
```hl7
MSH|^~\&|EPIC_ORD|METRO_HEALTH_NY|MIRTH_HOSP_HUB|METRO_HEALTH_NY|20261206115002||ORM^O01|DIRTY_PIPE_SHIFT_02|P|2.5
PID|1||SYNTH_MRN_7002^^^METRO_HEALTH^MR||TEST^ROBERT^M||19651108|M
PV1|1|O|CARDIOLOGY_CLINIC
ORC|NW|ORD_5002|||||||20261206115000|||1234567890^LEE|DAVID^^^DR
OBR|1|ORD_5002||93000^ELECTROCARDIOGRAM^CPT
DG1|1|I10|I10^ESSENTIAL HYPERTENSION^I10
```

---

## 3. Missing Assigned Patient Location (`PV1-3.1`)
- **Symptom**: `COMPLIANCE REJECT: Missing Assigned Patient Location/Department (PV1-3.1)`
- **Root Cause**: ED registration clerk saved admission before assigning a bay/bed.

### Rejected Dirty Payload (`MSA|AE`)
```hl7
MSH|^~\&|ED_REG|METRO_HEALTH_NY|MIRTH_HOSP_HUB|METRO_HEALTH_NY|20261206115003||ADT^A01|DIRTY_NO_LOC_03|P|2.5
PID|1||SYNTH_MRN_7003^^^METRO_HEALTH^MR||TEST^SUSAN^B||19920714|F
PV1|1|E|
```

### Upstream Remediated Replay (`MSA|AA`)
```hl7
MSH|^~\&|ED_REG|METRO_HEALTH_NY|MIRTH_HOSP_HUB|METRO_HEALTH_NY|20261206121503||ADT^A01|REPLAY_FIX_LOC_03|P|2.5
PID|1||SYNTH_MRN_7003^^^METRO_HEALTH^MR||TEST^SUSAN^B||19920714|F
PV1|1|E|ED_TRAUMA_02^01^A
```

---

## 4. Missing Medical Necessity ICD-10 Code (`DG1-3.1`)
- **Symptom**: `COMPLIANCE REJECT: Missing ICD-10 Diagnosis Code required for medical necessity (DG1-3.1)`
- **Root Cause**: Outpatient provider placed lab order without attaching a billable ICD-10 diagnosis code.

### Rejected Dirty Payload (`MSA|AE`)
```hl7
MSH|^~\&|EPIC_ORD|METRO_HEALTH_NY|MIRTH_HOSP_HUB|METRO_HEALTH_NY|20261206115004||ORM^O01|DIRTY_NO_ICD10_04|P|2.5
PID|1||SYNTH_MRN_7004^^^METRO_HEALTH^MR||TEST^KEVIN^P||19840930|M
PV1|1|O|ENDOCRINOLOGY
ORC|NW|ORD_5004|||||||20261206115000|||9876543210^PATEL^ANITA^^^DR
OBR|1|ORD_5004||83036^HEMOGLOBIN A1C^CPT
DG1|1|I10||
```

### Upstream Remediated Replay (`MSA|AA`)
```hl7
MSH|^~\&|EPIC_ORD|METRO_HEALTH_NY|MIRTH_HOSP_HUB|METRO_HEALTH_NY|20261206121504||ORM^O01|REPLAY_FIX_ICD10_04|P|2.5
PID|1||SYNTH_MRN_7004^^^METRO_HEALTH^MR||TEST^KEVIN^P||19840930|M
PV1|1|O|ENDOCRINOLOGY
ORC|NW|ORD_5004|||||||20261206121500|||9876543210^PATEL^ANITA^^^DR
OBR|1|ORD_5004||83036^HEMOGLOBIN A1C^CPT
DG1|1|I10|E11.9^TYPE 2 DIABETES MELLITUS^I10
```

---

## 5. Missing Patient MRN (`PID-3.1`)
- **Symptom**: `COMPLIANCE REJECT: Missing Patient MRN (PID-3.1)`
- **Root Cause**: Orphan message from external clinic before Master Patient Index (MPI) reconciliation.

### Rejected Dirty Payload (`MSA|AE`)
```hl7
MSH|^~\&|EXT_CLINIC|METRO_HEALTH_NY|MIRTH_HOSP_HUB|METRO_HEALTH_NY|20261206115005||ADT^A01|DIRTY_NO_MRN_05|P|2.5
PID|1||||TEST^DONALD^J||19800101|M
PV1|1|O|PRIMARY_CARE_02
```
