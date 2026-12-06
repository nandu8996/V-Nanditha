-- MySQL Reference Schema for Emergency Blood Donor Finder System
-- Note: The live AI Studio runtime uses an equivalent SQLite relational schema via Node.js (src/server/db.ts).

CREATE DATABASE IF NOT EXISTS emergency_blood_finder;
USE emergency_blood_finder;

CREATE TABLE IF NOT EXISTS blood_groups (
  id INT AUTO_INCREMENT PRIMARY KEY,
  code VARCHAR(5) NOT NULL UNIQUE,
  can_donate_to VARCHAR(64) NOT NULL,
  can_receive_from VARCHAR(64) NOT NULL
);

CREATE TABLE IF NOT EXISTS locations (
  id INT AUTO_INCREMENT PRIMARY KEY,
  state VARCHAR(100) NOT NULL,
  district VARCHAR(100) NOT NULL,
  city VARCHAR(100) NOT NULL,
  area VARCHAR(120) NOT NULL,
  latitude DECIMAL(9, 6) NOT NULL,
  longitude DECIMAL(9, 6) NOT NULL,
  INDEX idx_location_lookup (state, district, city, area)
);

CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  full_name VARCHAR(150) NOT NULL,
  email VARCHAR(190) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  password_salt VARCHAR(64) NOT NULL,
  phone VARCHAR(20) NOT NULL,
  role ENUM('user', 'donor', 'admin') DEFAULT 'user',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS donors (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NULL,
  full_name VARCHAR(150) NOT NULL,
  age INT NOT NULL,
  gender VARCHAR(30) NULL,
  blood_group VARCHAR(5) NOT NULL,
  mobile_number VARCHAR(20) NOT NULL,
  email VARCHAR(190) NOT NULL,
  state VARCHAR(100) NOT NULL,
  district VARCHAR(100) NOT NULL,
  city VARCHAR(100) NOT NULL,
  area VARCHAR(120) NOT NULL,
  latitude DECIMAL(9, 6) NULL,
  longitude DECIMAL(9, 6) NULL,
  last_donation_date DATE NULL,
  is_available TINYINT(1) DEFAULT 1,
  consent_to_contact TINYINT(1) DEFAULT 0,
  notify_emergency TINYINT(1) DEFAULT 1,
  is_verified TINYINT(1) DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_donor_search (blood_group, is_verified, is_available)
);

CREATE TABLE IF NOT EXISTS emergency_requests (
  id INT AUTO_INCREMENT PRIMARY KEY,
  tracking_code VARCHAR(20) NOT NULL UNIQUE,
  requester_user_id INT NULL,
  patient_name VARCHAR(150) NOT NULL,
  required_blood_group VARCHAR(5) NOT NULL,
  hospital_name VARCHAR(200) NOT NULL,
  hospital_state VARCHAR(100) NOT NULL,
  hospital_district VARCHAR(100) NOT NULL,
  hospital_city VARCHAR(100) NOT NULL,
  hospital_area VARCHAR(120) NOT NULL,
  latitude DECIMAL(9, 6) NULL,
  longitude DECIMAL(9, 6) NULL,
  required_units INT NOT NULL DEFAULT 1,
  contact_number VARCHAR(20) NOT NULL,
  emergency_level ENUM('critical', 'urgent', 'standard') NOT NULL DEFAULT 'urgent',
  required_date DATE NOT NULL,
  additional_info TEXT NULL,
  matched_radius_km INT NULL,
  status ENUM('pending', 'accepted', 'rejected', 'completed') NOT NULL DEFAULT 'pending',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (requester_user_id) REFERENCES users(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS donor_responses (
  id INT AUTO_INCREMENT PRIMARY KEY,
  request_id INT NULL,
  donor_id INT NOT NULL,
  response_type ENUM('alert', 'contact_request') NOT NULL,
  status ENUM('pending', 'accepted', 'rejected', 'completed') NOT NULL DEFAULT 'pending',
  requester_name VARCHAR(150) NULL,
  requester_phone VARCHAR(20) NULL,
  message TEXT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (request_id) REFERENCES emergency_requests(id) ON DELETE CASCADE,
  FOREIGN KEY (donor_id) REFERENCES donors(id) ON DELETE CASCADE
);
