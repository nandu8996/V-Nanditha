import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { BLOOD_GROUPS, COMPATIBLE_DONORS_MAP, COMPATIBLE_RECIPIENTS_MAP } from './compatibility.ts';
import { REFERENCE_LOCATIONS } from './locations.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const DB_PATH = path.join(DATA_DIR, 'blood_donor.db');
export const db = new DatabaseSync(DB_PATH);

db.exec('PRAGMA foreign_keys = ON;');
db.exec('PRAGMA journal_mode = WAL;');

db.exec(`
  CREATE TABLE IF NOT EXISTS blood_groups (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    code TEXT NOT NULL UNIQUE,
    can_donate_to TEXT NOT NULL,
    can_receive_from TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS locations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    state TEXT NOT NULL,
    district TEXT NOT NULL,
    city TEXT NOT NULL,
    area TEXT NOT NULL,
    latitude REAL NOT NULL,
    longitude REAL NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_locations_lookup ON locations(state, district, city, area);

  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    full_name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    password_salt TEXT NOT NULL,
    phone TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'user',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS donors (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NULL REFERENCES users(id) ON DELETE SET NULL,
    full_name TEXT NOT NULL,
    age INTEGER NOT NULL,
    gender TEXT NULL,
    blood_group TEXT NOT NULL,
    mobile_number TEXT NOT NULL,
    email TEXT NOT NULL,
    state TEXT NOT NULL,
    district TEXT NOT NULL,
    city TEXT NOT NULL,
    area TEXT NOT NULL,
    latitude REAL NULL,
    longitude REAL NULL,
    last_donation_date TEXT NULL,
    is_available INTEGER NOT NULL DEFAULT 1,
    consent_to_contact INTEGER NOT NULL DEFAULT 0,
    notify_emergency INTEGER NOT NULL DEFAULT 1,
    is_verified INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE INDEX IF NOT EXISTS idx_donors_search ON donors(blood_group, is_verified, is_available);

  CREATE TABLE IF NOT EXISTS emergency_requests (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    tracking_code TEXT NOT NULL UNIQUE,
    requester_user_id INTEGER NULL REFERENCES users(id) ON DELETE SET NULL,
    patient_name TEXT NOT NULL,
    required_blood_group TEXT NOT NULL,
    hospital_name TEXT NOT NULL,
    hospital_state TEXT NOT NULL,
    hospital_district TEXT NOT NULL,
    hospital_city TEXT NOT NULL,
    hospital_area TEXT NOT NULL,
    latitude REAL NULL,
    longitude REAL NULL,
    required_units INTEGER NOT NULL DEFAULT 1,
    contact_number TEXT NOT NULL,
    emergency_level TEXT NOT NULL DEFAULT 'urgent',
    required_date TEXT NOT NULL,
    additional_info TEXT NULL,
    matched_radius_km INTEGER NULL,
    status TEXT NOT NULL DEFAULT 'pending',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS donor_responses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    request_id INTEGER NULL REFERENCES emergency_requests(id) ON DELETE CASCADE,
    donor_id INTEGER NOT NULL REFERENCES donors(id) ON DELETE CASCADE,
    response_type TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending',
    requester_name TEXT NULL,
    requester_phone TEXT NULL,
    message TEXT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS admin_config (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    password_hash TEXT NOT NULL,
    password_salt TEXT NOT NULL,
    claimed_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
`);

// Seed medical reference blood groups (static medical definitions, not fake donors)
const bgCountRow = db.prepare('SELECT COUNT(*) as cnt FROM blood_groups').get() as { cnt: number };
if (bgCountRow.cnt === 0) {
  const insertBg = db.prepare(
    'INSERT INTO blood_groups (code, can_donate_to, can_receive_from) VALUES (?, ?, ?)'
  );
  for (const bg of BLOOD_GROUPS) {
    insertBg.run(
      bg,
      COMPATIBLE_RECIPIENTS_MAP[bg].join(', '),
      COMPATIBLE_DONORS_MAP[bg].join(', ')
    );
  }
}

// Seed geographic reference coordinates (public geography, not fake donors)
const locCountRow = db.prepare('SELECT COUNT(*) as cnt FROM locations').get() as { cnt: number };
if (locCountRow.cnt === 0) {
  const insertLoc = db.prepare(
    'INSERT INTO locations (state, district, city, area, latitude, longitude) VALUES (?, ?, ?, ?, ?, ?)'
  );
  for (const loc of REFERENCE_LOCATIONS) {
    insertLoc.run(loc.state, loc.district, loc.city, loc.area, loc.latitude, loc.longitude);
  }
}

export function resolveCoordinatesFromDb(params: {
  state?: string;
  district?: string;
  city?: string;
  area?: string;
}): { latitude: number | null; longitude: number | null; matchLevel: string | null } {
  const state = (params.state ?? '').trim();
  const district = (params.district ?? '').trim();
  const city = (params.city ?? '').trim();
  const area = (params.area ?? '').trim();

  if (area && city) {
    const exactArea = db
      .prepare(
        `SELECT latitude, longitude FROM locations
         WHERE LOWER(city) = LOWER(?) AND LOWER(area) LIKE LOWER(?) LIMIT 1`
      )
      .get(city, `%${area}%`) as { latitude: number; longitude: number } | undefined;
    if (exactArea) {
      return { latitude: exactArea.latitude, longitude: exactArea.longitude, matchLevel: 'area' };
    }
  }

  if (area) {
    const areaOnly = db
      .prepare(`SELECT latitude, longitude FROM locations WHERE LOWER(area) LIKE LOWER(?) LIMIT 1`)
      .get(`%${area}%`) as { latitude: number; longitude: number } | undefined;
    if (areaOnly) {
      return { latitude: areaOnly.latitude, longitude: areaOnly.longitude, matchLevel: 'area' };
    }
  }

  if (city) {
    const cityRow = db
      .prepare(`SELECT AVG(latitude) as latitude, AVG(longitude) as longitude FROM locations WHERE LOWER(city) = LOWER(?)`)
      .get(city) as { latitude: number | null; longitude: number | null } | undefined;
    if (cityRow && cityRow.latitude !== null && cityRow.longitude !== null) {
      return { latitude: cityRow.latitude, longitude: cityRow.longitude, matchLevel: 'city' };
    }
  }

  if (district) {
    const distRow = db
      .prepare(`SELECT AVG(latitude) as latitude, AVG(longitude) as longitude FROM locations WHERE LOWER(district) = LOWER(?)`)
      .get(district) as { latitude: number | null; longitude: number | null } | undefined;
    if (distRow && distRow.latitude !== null && distRow.longitude !== null) {
      return { latitude: distRow.latitude, longitude: distRow.longitude, matchLevel: 'district' };
    }
  }

  if (state) {
    const stateRow = db
      .prepare(`SELECT AVG(latitude) as latitude, AVG(longitude) as longitude FROM locations WHERE LOWER(state) = LOWER(?)`)
      .get(state) as { latitude: number | null; longitude: number | null } | undefined;
    if (stateRow && stateRow.latitude !== null && stateRow.longitude !== null) {
      return { latitude: stateRow.latitude, longitude: stateRow.longitude, matchLevel: 'state' };
    }
  }

  return { latitude: null, longitude: null, matchLevel: null };
}
