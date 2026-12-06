function sha256Hex(inputStr) {
    var md = java.security.MessageDigest.getInstance("SHA-256");
    var bytes = md.digest(new java.lang.String(String(inputStr)).getBytes("UTF-8"));
    var sb = new java.lang.StringBuilder();
    for (var i = 0; i < bytes.length; i++) {
        sb.append(java.lang.String.format("%02x", java.lang.Byte.valueOf(bytes[i])));
    }
    return String(sb.toString());
}

function buildAck(msg, ackCode, errorText) {
    var mshSendingApp = String(msg['MSH']['MSH.3']['MSH.3.1'].toString() || 'UNKNOWN_APP');
    var mshSendingFac = String(msg['MSH']['MSH.4']['MSH.4.1'].toString() || 'UNKNOWN_FAC');
    var mshControlId  = String(msg['MSH']['MSH.10']['MSH.10.1'].toString() || 'NO_ID');
    var timestamp     = DateUtil.getCurrentDate('yyyyMMddHHmmss');

    var ack = "MSH|^~\\&|MIRTH_HOSP_HUB|METRO_HEALTH_NY|" + mshSendingApp + "|" + mshSendingFac + "|" + timestamp + "||ACK|" + mshControlId + "_ACK|P|2.5\r";
    ack += "MSA|" + ackCode + "|" + mshControlId + "|" + errorText + "\r";
    return ack;
}

var rawPayload = String(connectorMessage.getRawData());
var payloadHash = sha256Hex(rawPayload);

var msgControlId = String(msg['MSH']['MSH.10']['MSH.10.1'].toString() || '').trim();
var msgType      = String(msg['MSH']['MSH.9']['MSH.9.1'].toString() + "^" + msg['MSH']['MSH.9']['MSH.9.2'].toString()).trim();
var sendingFac   = String(msg['MSH']['MSH.4']['MSH.4.1'].toString() || 'UNKNOWN').trim();
var rawMrn       = String(msg['PID']['PID.3']['PID.3.1'].toString() || '').trim();
var patientLoc   = String(msg['PV1']['PV1.3']['PV1.3.1'].toString() || '').trim();

var mrnHash = rawMrn ? sha256Hex(rawMrn) : "MISSING_MRN";
var rejectReasons = [];

if (!rawMrn) {
    rejectReasons.push("Missing Patient MRN (PID-3.1)");
}
if (!patientLoc) {
    rejectReasons.push("Missing Assigned Patient Location/Department (PV1-3.1)");
}

if (msgType === "ORM^O01") {
    var orderingNpi = String(msg['ORC']['ORC.12']['ORC.12.1'].toString() || '').trim();
    var icd10Code   = String(msg['DG1']['DG1.3']['DG1.3.1'].toString() || '').trim();

    if (!/^\d{10}$/.test(orderingNpi)) {
        rejectReasons.push("Invalid/Missing 10-digit Ordering Provider NPI (ORC-12.1)");
    }
    if (!icd10Code) {
        rejectReasons.push("Missing ICD-10 Diagnosis Code required for medical necessity (DG1-3.1)");
    }
}

var dbConn = DatabaseConnectionFactory.createDatabaseConnection(
    'com.mysql.cj.jdbc.Driver',
    'jdbc:mysql://hospital-mysql:3306/hospital_integration?useSSL=false&allowPublicKeyRetrieval=true',
    'mirth_svc',
    'MirthSvcPass2026!'
);

try {
    if (rejectReasons.length > 0) {
        var combinedReason = rejectReasons.join("; ");

        var insertTicket = dbConn.prepareStatement(
            "INSERT INTO daily_triage_tickets (msg_control_id, patient_mrn_hash, message_type, sending_facility, reject_reason, ticket_status) " +
            "VALUES (?, ?, ?, ?, ?, 'OPEN_REJECTED')"
        );
        insertTicket.setString(1, msgControlId);
        insertTicket.setString(2, mrnHash);
        insertTicket.setString(3, msgType);
        insertTicket.setString(4, sendingFac);
        insertTicket.setString(5, combinedReason);
        insertTicket.executeUpdate();
        insertTicket.close();

        var insertAudit = dbConn.prepareStatement(
            "INSERT INTO hipaa_audit_trail (channel_name, msg_control_id, patient_mrn_hash, action_taken, payload_sha256) " +
            "VALUES ('Channel_1_ADT_ORM_Triage', ?, ?, 'REJECTED_NACK_UPSTREAM', ?)"
        );
        insertAudit.setString(1, msgControlId);
        insertAudit.setString(2, mrnHash);
        insertAudit.setString(3, payloadHash);
        insertAudit.executeUpdate();
        insertAudit.close();

        var nackResponse = buildAck(msg, "AE", "COMPLIANCE REJECT: " + combinedReason + ". Fix in source system and replay.");
        responseMap.put("CustomACK", ResponseFactory.getErrorResponse(nackResponse));
        channelMap.put("ROUTE_STATUS", "REJECTED");`r`n        throw new Error("COMPLIANCE REJECT: " + combinedReason);
    } else {
        var resolveTicket = dbConn.prepareStatement(
            "UPDATE daily_triage_tickets SET ticket_status = 'RESOLVED_RESENT', resolved_at = CURRENT_TIMESTAMP " +
            "WHERE patient_mrn_hash = ? AND message_type = ? AND ticket_status = 'OPEN_REJECTED'"
        );
        resolveTicket.setString(1, mrnHash);
        resolveTicket.setString(2, msgType);
        var closedCount = resolveTicket.executeUpdate();
        resolveTicket.close();

        var auditAction = (closedCount > 0) ? "ACCEPTED_AFTER_REPLAY" : "ACCEPTED_ROUTED";

        var insertAuditOk = dbConn.prepareStatement(
            "INSERT INTO hipaa_audit_trail (channel_name, msg_control_id, patient_mrn_hash, action_taken, payload_sha256) " +
            "VALUES ('Channel_1_ADT_ORM_Triage', ?, ?, ?, ?)"
        );
        insertAuditOk.setString(1, msgControlId);
        insertAuditOk.setString(2, mrnHash);
        insertAuditOk.setString(3, auditAction);
        insertAuditOk.setString(4, payloadHash);
        insertAuditOk.executeUpdate();
        insertAuditOk.close();

        var ackResponse = buildAck(msg, "AA", "Message validated and routed to downstream EHR/LIS.");
        responseMap.put("CustomACK", ResponseFactory.getSentResponse(ackResponse));
        channelMap.put("ROUTE_STATUS", "ACCEPTED");
    }
} finally {
    dbConn.close();
}


