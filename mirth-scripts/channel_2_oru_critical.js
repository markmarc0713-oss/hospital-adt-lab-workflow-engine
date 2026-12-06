function sha256Hex(inputStr) {
    var md = java.security.MessageDigest.getInstance("SHA-256");
    var bytes = md.digest(new java.lang.String(String(inputStr)).getBytes("UTF-8"));
    var sb = new java.lang.StringBuilder();
    for (var i = 0; i < bytes.length; i++) {
        sb.append(java.lang.String.format("%02x", java.lang.Byte.valueOf(bytes[i])));
    }
    return String(sb.toString());
}

var rawPayload   = String(connectorMessage.getRawData());
var payloadHash  = sha256Hex(rawPayload);
var msgControlId = String(msg['MSH']['MSH.10']['MSH.10.1'].toString() || '').trim();
var rawMrn       = String(msg['PID']['PID.3']['PID.3.1'].toString() || '').trim();
var mrnHash      = rawMrn ? sha256Hex(rawMrn) : "MISSING_MRN";

var testCode     = String(msg['OBX']['OBX.3']['OBX.3.1'].toString() || 'UNKNOWN').trim();
var testName     = String(msg['OBX']['OBX.3']['OBX.3.2'].toString() || 'UNKNOWN_TEST').trim();
var obsValue     = String(msg['OBX']['OBX.5']['OBX.5.1'].toString() || '').trim();
var refRange     = String(msg['OBX']['OBX.7']['OBX.7.1'].toString() || '').trim();
var abnormalFlag = String(msg['OBX']['OBX.8']['OBX.8.1'].toString() || 'N').trim().toUpperCase();

var dbConn = DatabaseConnectionFactory.createDatabaseConnection(
    'com.mysql.cj.jdbc.Driver',
    'jdbc:mysql://hospital-mysql:3306/hospital_integration?useSSL=false&allowPublicKeyRetrieval=true',
    'mirth_svc',
    'MirthSvcPass2026!'
);

try {
    var isCritical = (abnormalFlag === "HH" || abnormalFlag === "LL" || abnormalFlag === "AA");

    if (isCritical) {
        var insertAlert = dbConn.prepareStatement(
            "INSERT INTO critical_lab_alerts (msg_control_id, patient_mrn_hash, lab_test_code, lab_test_name, observed_value, reference_range, abnormal_flag) " +
            "VALUES (?, ?, ?, ?, ?, ?, ?)"
        );
        insertAlert.setString(1, msgControlId);
        insertAlert.setString(2, mrnHash);
        insertAlert.setString(3, testCode);
        insertAlert.setString(4, testName);
        insertAlert.setString(5, obsValue);
        insertAlert.setString(6, refRange);
        insertAlert.setString(7, abnormalFlag);
        insertAlert.executeUpdate();
        insertAlert.close();
    }

    var auditAction = isCritical ? "CRITICAL_RESULT_ESCALATED" : "ROUTINE_RESULT_ROUTED";
    var insertAudit = dbConn.prepareStatement(
        "INSERT INTO hipaa_audit_trail (channel_name, msg_control_id, patient_mrn_hash, action_taken, payload_sha256) " +
        "VALUES ('Channel_2_ORU_Critical_Lab', ?, ?, ?, ?)"
    );
    insertAudit.setString(1, msgControlId);
    insertAudit.setString(2, mrnHash);
    insertAudit.setString(3, auditAction);
    insertAudit.setString(4, payloadHash);
    insertAudit.executeUpdate();
    insertAudit.close();

    var ts = DateUtil.getCurrentDate('yyyyMMddHHmmss');
    var ack = "MSH|^~\\&|MIRTH_HOSP_HUB|METRO_HEALTH_NY|LIS_LAB|METRO_HEALTH_NY|" + ts + "||ACK|" + msgControlId + "_ACK|P|2.5\r" +
              "MSA|AA|" + msgControlId + "|ORU processed (" + auditAction + ")\r";
    responseMap.put("CustomACK", ResponseFactory.getSentResponse(ack));
} finally {
    dbConn.close();
}

