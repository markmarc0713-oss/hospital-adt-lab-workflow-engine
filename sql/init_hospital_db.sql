CREATE DATABASE IF NOT EXISTS hospital_integration;
USE hospital_integration;

CREATE TABLE IF NOT EXISTS daily_triage_tickets (
    ticket_id INT AUTO_INCREMENT PRIMARY KEY,
    msg_control_id VARCHAR(64) NOT NULL,
    patient_mrn_hash VARCHAR(64) NOT NULL,
    message_type VARCHAR(20) NOT NULL,
    sending_facility VARCHAR(50) NOT NULL,
    reject_reason VARCHAR(255) NOT NULL,
    ticket_status ENUM('OPEN_REJECTED', 'RESOLVED_RESENT') DEFAULT 'OPEN_REJECTED',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    resolved_at TIMESTAMP NULL,
    INDEX idx_mrn_type (patient_mrn_hash, message_type, ticket_status)
);

CREATE TABLE IF NOT EXISTS critical_lab_alerts (
    alert_id INT AUTO_INCREMENT PRIMARY KEY,
    msg_control_id VARCHAR(64) NOT NULL,
    patient_mrn_hash VARCHAR(64) NOT NULL,
    lab_test_code VARCHAR(50) NOT NULL,
    lab_test_name VARCHAR(100) NOT NULL,
    observed_value VARCHAR(50) NOT NULL,
    reference_range VARCHAR(50),
    abnormal_flag VARCHAR(10) NOT NULL,
    routed_station VARCHAR(50) DEFAULT 'ED_NURSE_STATION_ALERTS',
    acknowledged BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS hipaa_audit_trail (
    audit_id INT AUTO_INCREMENT PRIMARY KEY,
    channel_name VARCHAR(100) NOT NULL,
    msg_control_id VARCHAR(64) NOT NULL,
    patient_mrn_hash VARCHAR(64) NOT NULL,
    action_taken VARCHAR(50) NOT NULL,
    payload_sha256 VARCHAR(64) NOT NULL,
    processed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

