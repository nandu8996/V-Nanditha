import crypto from 'node:crypto';
import path from 'node:path';
import express from 'express';
import dotenv from 'dotenv';
import { createServer as createViteServer } from 'vite';
import { db, resolveCoordinatesFromDb } from './src/server/db.ts';
import {
  BLOOD_GROUPS,
  checkDonorEligibility,
  getCompatibleDonorGroups,
  haversineDistanceKm,
  isValidBloodGroup,
  maskEmailAddress,
  maskPhoneNumber,
  type BloodGroup,
} from './src/server/compatibility.ts';
import {
  extractOptionalAuth,
  hashPassword,
  requireAdminAuth,
  requireUserAuth,
  signToken,
  timingSafeStringCompare,
  verifyPassword,
  type AuthedRequest,
} from './src/server/auth.ts';

dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json({ limit: '1mb' }));

interface DonorRow {
  id: number;
  user_id: number | null;
  full_name: string;
  age: number;
  gender: string | null;
  blood_group: BloodGroup;
  mobile_number: string;
  email: string;
  state: string;
  district: string;
  city: string;
  area: string;
  latitude: number | null;
  longitude: number | null;
  last_donation_date: string | null;
  is_available: number;
  consent_to_contact: number;
  notify_emergency: number;
  is_verified: number;
  created_at: string;
  updated_at: string;
}

interface EmergencyRequestRow {
  id: number;
  tracking_code: string;
  requester_user_id: number | null;
  patient_name: string;
  required_blood_group: BloodGroup;
  hospital_name: string;
  hospital_state: string;
  hospital_district: string;
  hospital_city: string;
  hospital_area: string;
  latitude: number | null;
  longitude: number | null;
  required_units: number;
  contact_number: string;
  emergency_level: string;
  required_date: string;
  additional_info: string | null;
  matched_radius_km: number | null;
  status: string;
  created_at: string;
  updated_at: string;
}

function isValidPhone(phone: string): boolean {
  const digits = phone.replace(/\D/g, '');
  return digits.length >= 10 && digits.length <= 15;
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

function sanitizePublicDonor(donor: DonorRow, distanceKm: number | null, targetGroup?: BloodGroup) {
  const eligibility = checkDonorEligibility(donor.age, donor.last_donation_date);
  return {
    id: donor.id,
    fullName: donor.full_name,
    age: donor.age,
    gender: donor.gender,
    bloodGroup: donor.blood_group,
    state: donor.state,
    district: donor.district,
    city: donor.city,
    area: donor.area,
    maskedMobile: maskPhoneNumber(donor.mobile_number),
    maskedEmail: maskEmailAddress(donor.email),
    isAvailable: donor.is_available === 1,
    isVerified: donor.is_verified === 1,
    eligible: eligibility.eligible,
    matchType: targetGroup
      ? donor.blood_group === targetGroup
        ? 'exact'
        : 'compatible'
      : 'exact',
    distanceKm,
    createdAt: donor.created_at,
  };
}

function runSmartDonorSearch(params: {
  bloodGroup?: string;
  state?: string;
  district?: string;
  city?: string;
  area?: string;
  lat?: number | null;
  lng?: number | null;
  includeCompatible?: boolean;
  requireNotifyConsent?: boolean;
}) {
  const targetBloodGroup =
    params.bloodGroup && isValidBloodGroup(params.bloodGroup) ? params.bloodGroup : null;
  const includeCompatible = params.includeCompatible !== false;

  const allowedGroups: string[] = targetBloodGroup
    ? includeCompatible
      ? getCompatibleDonorGroups(targetBloodGroup)
      : [targetBloodGroup]
    : [...BLOOD_GROUPS];

  const placeholders = allowedGroups.map(() => '?').join(', ');
  const notifyClause = params.requireNotifyConsent ? 'AND notify_emergency = 1' : '';

  const candidateRows = db
    .prepare(
      `SELECT * FROM donors
       WHERE is_verified = 1
         AND is_available = 1
         AND consent_to_contact = 1
         ${notifyClause}
         AND blood_group IN (${placeholders})
       ORDER BY created_at DESC`
    )
    .all(...allowedGroups) as unknown as DonorRow[];

  // Filter strictly by medical eligibility (age 18-65 & >= 90 days since last donation)
  const eligibleDonors = candidateRows.filter(
    (d) => checkDonorEligibility(d.age, d.last_donation_date).eligible
  );

  // Resolve search origin coordinates
  let originLat = typeof params.lat === 'number' && Number.isFinite(params.lat) ? params.lat : null;
  let originLng = typeof params.lng === 'number' && Number.isFinite(params.lng) ? params.lng : null;

  if (originLat === null || originLng === null) {
    const resolved = resolveCoordinatesFromDb({
      state: params.state,
      district: params.district,
      city: params.city,
      area: params.area,
    });
    originLat = resolved.latitude;
    originLng = resolved.longitude;
  }

  // Case 1: Coordinate-based Automatic Radius Expansion (5 km -> 10 km -> 20 km)
  if (originLat !== null && originLng !== null) {
    const withDistance = eligibleDonors
      .map((donor) => {
        let dLat = donor.latitude;
        let dLng = donor.longitude;
        if (dLat === null || dLng === null) {
          const r = resolveCoordinatesFromDb({
            state: donor.state,
            district: donor.district,
            city: donor.city,
            area: donor.area,
          });
          dLat = r.latitude;
          dLng = r.longitude;
        }
        const distanceKm =
          dLat !== null && dLng !== null
            ? haversineDistanceKm(originLat!, originLng!, dLat, dLng)
            : null;
        return { donor, distanceKm };
      })
      .filter((item) => item.distanceKm !== null) as { donor: DonorRow; distanceKm: number }[];

    const radii = [5, 10, 20];
    const expansionStepsTried: number[] = [];

    for (const radius of radii) {
      expansionStepsTried.push(radius);
      const matchedInRadius = withDistance
        .filter((item) => item.distanceKm <= radius)
        .sort((a, b) => {
          if (targetBloodGroup) {
            const aExact = a.donor.blood_group === targetBloodGroup ? 0 : 1;
            const bExact = b.donor.blood_group === targetBloodGroup ? 0 : 1;
            if (aExact !== bExact) return aExact - bExact;
          }
          return a.distanceKm - b.distanceKm;
        });

      if (matchedInRadius.length > 0) {
        return {
          donors: matchedInRadius.map((m) => ({
            rawDonor: m.donor,
            publicDonor: sanitizePublicDonor(m.donor, m.distanceKm, targetBloodGroup ?? undefined),
          })),
          radiusUsedKm: radius,
          expansionStepsTried,
          matchScope: `${radius}km`,
        };
      }
    }

    // Fallback: match by city/district/state text if nobody within 20 km
    const textMatches = eligibleDonors.filter((d) => {
      if (params.city && d.city.toLowerCase() === params.city.trim().toLowerCase()) return true;
      if (params.district && d.district.toLowerCase() === params.district.trim().toLowerCase()) return true;
      if (params.state && d.state.toLowerCase() === params.state.trim().toLowerCase()) return true;
      return false;
    });

    return {
      donors: textMatches.map((d) => ({
        rawDonor: d,
        publicDonor: sanitizePublicDonor(d, null, targetBloodGroup ?? undefined),
      })),
      radiusUsedKm: 20,
      expansionStepsTried,
      matchScope: textMatches.length > 0 ? 'region' : 'none',
    };
  }

  // Case 2: Textual State / District / City / Area filter (no coordinate center supplied)
  const filtered = eligibleDonors.filter((d) => {
    if (params.state && d.state.toLowerCase() !== params.state.trim().toLowerCase()) return false;
    if (params.district && d.district.toLowerCase() !== params.district.trim().toLowerCase()) return false;
    if (params.city && d.city.toLowerCase() !== params.city.trim().toLowerCase()) return false;
    if (params.area && !d.area.toLowerCase().includes(params.area.trim().toLowerCase())) return false;
    return true;
  });

  filtered.sort((a, b) => {
    if (targetBloodGroup) {
      const aExact = a.blood_group === targetBloodGroup ? 0 : 1;
      const bExact = b.blood_group === targetBloodGroup ? 0 : 1;
      if (aExact !== bExact) return aExact - bExact;
    }
    return 0;
  });

  return {
    donors: filtered.map((d) => ({
      rawDonor: d,
      publicDonor: sanitizePublicDonor(d, null, targetBloodGroup ?? undefined),
    })),
    radiusUsedKm: null,
    expansionStepsTried: [],
    matchScope: params.area ? 'area' : params.city ? 'city' : params.district ? 'district' : params.state ? 'state' : 'all',
  };
}

// ---------------- HEALTH & STATS ----------------

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

app.get('/api/stats', (_req, res) => {
  const totalRegistered = (
    db.prepare('SELECT COUNT(*) as cnt FROM donors').get() as { cnt: number }
  ).cnt;

  const verifiedCandidates = db
    .prepare('SELECT age, last_donation_date, blood_group, is_available FROM donors WHERE is_verified = 1')
    .all() as { age: number; last_donation_date: string | null; blood_group: string; is_available: number }[];

  let verifiedEligibleCount = 0;
  let availableVerifiedCount = 0;
  const availableBloodGroupCounts: Record<string, number> = {};

  for (const row of verifiedCandidates) {
    if (checkDonorEligibility(row.age, row.last_donation_date).eligible) {
      verifiedEligibleCount += 1;
      if (row.is_available === 1) {
        availableVerifiedCount += 1;
        availableBloodGroupCounts[row.blood_group] =
          (availableBloodGroupCounts[row.blood_group] ?? 0) + 1;
      }
    }
  }

  const completedRequests = (
    db.prepare("SELECT COUNT(*) as cnt FROM emergency_requests WHERE status = 'completed'").get() as {
      cnt: number;
    }
  ).cnt;

  const activeRequests = (
    db
      .prepare("SELECT COUNT(*) as cnt FROM emergency_requests WHERE status IN ('pending', 'accepted')")
      .get() as { cnt: number }
  ).cnt;

  res.json({
    totalRegisteredDonors: totalRegistered,
    verifiedEligibleDonors: verifiedEligibleCount,
    availableVerifiedDonors: availableVerifiedCount,
    completedRequests,
    activeRequests,
    availableBloodGroups: Object.entries(availableBloodGroupCounts).map(([bloodGroup, count]) => ({
      bloodGroup,
      count,
    })),
  });
});

app.get('/api/locations', (_req, res) => {
  const rows = db
    .prepare('SELECT state, district, city, area, latitude, longitude FROM locations ORDER BY state, district, city, area')
    .all();
  res.json({ locations: rows });
});

// ---------------- USER AUTHENTICATION ----------------

app.post('/api/auth/register', (req, res) => {
  const { fullName, email, phone, password } = req.body ?? {};
  if (!fullName || typeof fullName !== 'string' || fullName.trim().length < 2) {
    return res.status(400).json({ error: 'Full name must be at least 2 characters.' });
  }
  if (!email || typeof email !== 'string' || !isValidEmail(email)) {
    return res.status(400).json({ error: 'Please enter a valid email address.' });
  }
  if (!phone || typeof phone !== 'string' || !isValidPhone(phone)) {
    return res.status(400).json({ error: 'Please enter a valid 10-digit mobile number.' });
  }
  if (!password || typeof password !== 'string' || password.length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters.' });
  }

  const normalizedEmail = email.trim().toLowerCase();
  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(normalizedEmail);
  if (existing) {
    return res.status(409).json({ error: 'An account with this email already exists. Please sign in.' });
  }

  const { hash, salt } = hashPassword(password);
  const result = db
    .prepare(
      'INSERT INTO users (full_name, email, password_hash, password_salt, phone, role) VALUES (?, ?, ?, ?, ?, ?)'
    )
    .run(fullName.trim(), normalizedEmail, hash, salt, phone.trim(), 'user');

  const userId = Number(result.lastInsertRowid);

  // Link existing donor profile with matching email if one exists and has no user_id yet
  db.prepare('UPDATE donors SET user_id = ? WHERE LOWER(email) = ? AND user_id IS NULL').run(
    userId,
    normalizedEmail
  );

  const token = signToken({
    sub: userId,
    email: normalizedEmail,
    role: 'user',
    fullName: fullName.trim(),
  });

  const donorProfile = db
    .prepare('SELECT * FROM donors WHERE user_id = ? LIMIT 1')
    .get(userId) as DonorRow | undefined;

  res.status(201).json({
    token,
    user: {
      id: userId,
      fullName: fullName.trim(),
      email: normalizedEmail,
      phone: phone.trim(),
      role: 'user',
    },
    donorProfile: donorProfile ?? null,
  });
});

app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body ?? {};
  if (!email || typeof email !== 'string' || !password || typeof password !== 'string') {
    return res.status(400).json({ error: 'Email and password are required.' });
  }

  const normalizedEmail = email.trim().toLowerCase();
  const user = db
    .prepare('SELECT id, full_name, email, password_hash, password_salt, phone, role FROM users WHERE email = ?')
    .get(normalizedEmail) as
    | {
        id: number;
        full_name: string;
        email: string;
        password_hash: string;
        password_salt: string;
        phone: string;
        role: 'user' | 'donor';
      }
    | undefined;

  if (!user || !verifyPassword(password, user.password_salt, user.password_hash)) {
    return res.status(401).json({ error: 'Invalid email or password.' });
  }

  const donorProfile = db
    .prepare('SELECT * FROM donors WHERE user_id = ? LIMIT 1')
    .get(user.id) as DonorRow | undefined;

  const role = donorProfile ? 'donor' : user.role;
  const token = signToken({
    sub: user.id,
    email: user.email,
    role,
    fullName: user.full_name,
  });

  res.json({
    token,
    user: {
      id: user.id,
      fullName: user.full_name,
      email: user.email,
      phone: user.phone,
      role,
    },
    donorProfile: donorProfile ?? null,
  });
});

app.get('/api/auth/me', requireUserAuth, (req: AuthedRequest, res) => {
  const userId = req.authUser!.sub as number;
  const user = db
    .prepare('SELECT id, full_name, email, phone, role, created_at FROM users WHERE id = ?')
    .get(userId) as
    | { id: number; full_name: string; email: string; phone: string; role: string; created_at: string }
    | undefined;

  if (!user) {
    return res.status(404).json({ error: 'User account not found.' });
  }

  const donorProfile = db
    .prepare('SELECT * FROM donors WHERE user_id = ? LIMIT 1')
    .get(userId) as DonorRow | undefined;

  const alerts = donorProfile
    ? db
        .prepare(
          `SELECT dr.id, dr.request_id, dr.response_type, dr.status, dr.requester_name,
                  CASE WHEN dr.status = 'accepted' THEN dr.requester_phone ELSE NULL END as requester_phone,
                  dr.message, dr.created_at,
                  er.tracking_code, er.patient_name, er.required_blood_group, er.hospital_name,
                  er.hospital_area, er.hospital_city, er.required_units, er.emergency_level, er.required_date,
                  CASE WHEN dr.status = 'accepted' THEN er.contact_number ELSE NULL END as hospital_contact
           FROM donor_responses dr
           LEFT JOIN emergency_requests er ON dr.request_id = er.id
           WHERE dr.donor_id = ?
           ORDER BY dr.created_at DESC`
        )
        .all(donorProfile.id)
    : [];

  const myRequests = db
    .prepare(
      `SELECT id, tracking_code, patient_name, required_blood_group, hospital_name, hospital_city,
              required_units, emergency_level, required_date, status, matched_radius_km, created_at
       FROM emergency_requests WHERE requester_user_id = ? ORDER BY created_at DESC`
    )
    .all(userId);

  res.json({
    user: {
      id: user.id,
      fullName: user.full_name,
      email: user.email,
      phone: user.phone,
      role: donorProfile ? 'donor' : user.role,
      createdAt: user.created_at,
    },
    donorProfile: donorProfile
      ? {
          id: donorProfile.id,
          fullName: donorProfile.full_name,
          age: donorProfile.age,
          gender: donorProfile.gender,
          bloodGroup: donorProfile.blood_group,
          mobileNumber: donorProfile.mobile_number,
          email: donorProfile.email,
          state: donorProfile.state,
          district: donorProfile.district,
          city: donorProfile.city,
          area: donorProfile.area,
          lastDonationDate: donorProfile.last_donation_date,
          isAvailable: donorProfile.is_available === 1,
          consentToContact: donorProfile.consent_to_contact === 1,
          notifyEmergency: donorProfile.notify_emergency === 1,
          isVerified: donorProfile.is_verified === 1,
          eligibility: checkDonorEligibility(donorProfile.age, donorProfile.last_donation_date),
        }
      : null,
    alerts,
    myRequests,
  });
});

app.put('/api/auth/profile', requireUserAuth, (req: AuthedRequest, res) => {
  const userId = req.authUser!.sub as number;
  const { fullName, phone } = req.body ?? {};
  if (!fullName || typeof fullName !== 'string' || fullName.trim().length < 2) {
    return res.status(400).json({ error: 'Full name must be at least 2 characters.' });
  }
  if (!phone || typeof phone !== 'string' || !isValidPhone(phone)) {
    return res.status(400).json({ error: 'Please enter a valid mobile number.' });
  }

  db.prepare('UPDATE users SET full_name = ?, phone = ? WHERE id = ?').run(
    fullName.trim(),
    phone.trim(),
    userId
  );

  res.json({ ok: true, fullName: fullName.trim(), phone: phone.trim() });
});

// ---------------- DONOR REGISTRATION, SEARCH & MANAGEMENT ----------------

app.post('/api/donors/register', extractOptionalAuth, (req: AuthedRequest, res) => {
  const {
    fullName,
    age,
    gender,
    bloodGroup,
    mobileNumber,
    email,
    state,
    district,
    city,
    area,
    lastDonationDate,
    isAvailable,
    consentToContact,
    notifyEmergency,
    accountPassword,
  } = req.body ?? {};

  const parsedAge = Number(age);
  if (!fullName || typeof fullName !== 'string' || fullName.trim().length < 2) {
    return res.status(400).json({ error: 'Full name is required.' });
  }
  if (!Number.isFinite(parsedAge) || parsedAge < 18 || parsedAge > 65) {
    return res.status(400).json({ error: 'Donor age must be between 18 and 65 years.' });
  }
  if (!bloodGroup || !isValidBloodGroup(String(bloodGroup))) {
    return res.status(400).json({ error: 'Please select a valid blood group.' });
  }
  if (!mobileNumber || !isValidPhone(String(mobileNumber))) {
    return res.status(400).json({ error: 'Please enter a valid 10-digit mobile number.' });
  }
  if (!email || !isValidEmail(String(email))) {
    return res.status(400).json({ error: 'Please enter a valid email address.' });
  }
  if (!state || !district || !city || !area) {
    return res.status(400).json({ error: 'State, district, city, and area are required.' });
  }
  if (!consentToContact) {
    return res.status(400).json({ error: 'Consent to be contacted is required to register as a donor.' });
  }

  const normalizedEmail = String(email).trim().toLowerCase();
  const existingDonor = db
    .prepare('SELECT id FROM donors WHERE LOWER(email) = ? OR mobile_number = ?')
    .get(normalizedEmail, String(mobileNumber).trim());
  if (existingDonor) {
    return res.status(409).json({
      error: 'A donor profile with this email or mobile number is already registered.',
    });
  }

  let linkedUserId: number | null =
    req.authUser && typeof req.authUser.sub === 'number' ? req.authUser.sub : null;
  let issuedToken: string | null = null;

  if (!linkedUserId && accountPassword && typeof accountPassword === 'string') {
    if (accountPassword.length < 6) {
      return res.status(400).json({ error: 'Account password must be at least 6 characters.' });
    }
    const existingUser = db
      .prepare('SELECT id FROM users WHERE email = ?')
      .get(normalizedEmail) as { id: number } | undefined;
    if (existingUser) {
      return res.status(409).json({
        error: 'An account with this email already exists. Please sign in before registering.',
      });
    }
    const { hash, salt } = hashPassword(accountPassword);
    const userRes = db
      .prepare(
        'INSERT INTO users (full_name, email, password_hash, password_salt, phone, role) VALUES (?, ?, ?, ?, ?, ?)'
      )
      .run(
        fullName.trim(),
        normalizedEmail,
        hash,
        salt,
        String(mobileNumber).trim(),
        'donor'
      );
    linkedUserId = Number(userRes.lastInsertRowid);
    issuedToken = signToken({
      sub: linkedUserId,
      email: normalizedEmail,
      role: 'donor',
      fullName: fullName.trim(),
    });
  }

  const coords = resolveCoordinatesFromDb({
    state: String(state),
    district: String(district),
    city: String(city),
    area: String(area),
  });

  const cleanDate =
    lastDonationDate && String(lastDonationDate).trim() !== ''
      ? String(lastDonationDate).trim()
      : null;

  const eligibility = checkDonorEligibility(parsedAge, cleanDate);

  const insertRes = db
    .prepare(
      `INSERT INTO donors (
        user_id, full_name, age, gender, blood_group, mobile_number, email,
        state, district, city, area, latitude, longitude, last_donation_date,
        is_available, consent_to_contact, notify_emergency, is_verified
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`
    )
    .run(
      linkedUserId,
      fullName.trim(),
      parsedAge,
      gender ? String(gender).trim() : null,
      bloodGroup,
      String(mobileNumber).trim(),
      normalizedEmail,
      String(state).trim(),
      String(district).trim(),
      String(city).trim(),
      String(area).trim(),
      coords.latitude,
      coords.longitude,
      cleanDate,
      isAvailable === false ? 0 : 1,
      1,
      notifyEmergency === false ? 0 : 1
    );

  res.status(201).json({
    id: Number(insertRes.lastInsertRowid),
    isVerified: false,
    eligibility,
    token: issuedToken,
    user: issuedToken
      ? {
          id: linkedUserId,
          fullName: fullName.trim(),
          email: normalizedEmail,
          phone: String(mobileNumber).trim(),
          role: 'donor',
        }
      : null,
  });
});

app.get('/api/donors/search', (req, res) => {
  const bloodGroup = typeof req.query.bloodGroup === 'string' ? req.query.bloodGroup.trim() : '';
  const state = typeof req.query.state === 'string' ? req.query.state.trim() : '';
  const district = typeof req.query.district === 'string' ? req.query.district.trim() : '';
  const city = typeof req.query.city === 'string' ? req.query.city.trim() : '';
  const area = typeof req.query.area === 'string' ? req.query.area.trim() : '';
  const lat = req.query.lat ? Number(req.query.lat) : null;
  const lng = req.query.lng ? Number(req.query.lng) : null;
  const includeCompatible = req.query.includeCompatible !== 'false';

  const result = runSmartDonorSearch({
    bloodGroup: bloodGroup || undefined,
    state: state || undefined,
    district: district || undefined,
    city: city || undefined,
    area: area || undefined,
    lat: lat !== null && Number.isFinite(lat) ? lat : null,
    lng: lng !== null && Number.isFinite(lng) ? lng : null,
    includeCompatible,
  });

  res.json({
    donors: result.donors.map((d) => d.publicDonor),
    searchMeta: {
      bloodGroupRequested: bloodGroup || null,
      compatibleGroupsChecked:
        bloodGroup && isValidBloodGroup(bloodGroup)
          ? includeCompatible
            ? getCompatibleDonorGroups(bloodGroup)
            : [bloodGroup]
          : BLOOD_GROUPS,
      radiusUsedKm: result.radiusUsedKm,
      expansionStepsTried: result.expansionStepsTried,
      matchScope: result.matchScope,
      totalMatches: result.donors.length,
    },
  });
});

app.post('/api/donors/:id/contact', (req, res) => {
  const donorId = Number(req.params.id);
  const { requesterName, requesterPhone, message } = req.body ?? {};

  if (!Number.isInteger(donorId) || donorId <= 0) {
    return res.status(400).json({ error: 'Invalid donor ID.' });
  }
  if (!requesterName || typeof requesterName !== 'string' || requesterName.trim().length < 2) {
    return res.status(400).json({ error: 'Your name is required.' });
  }
  if (!requesterPhone || !isValidPhone(String(requesterPhone))) {
    return res.status(400).json({ error: 'A valid contact number is required.' });
  }

  const donor = db
    .prepare('SELECT * FROM donors WHERE id = ? AND is_verified = 1 AND is_available = 1 AND consent_to_contact = 1')
    .get(donorId) as DonorRow | undefined;

  if (!donor) {
    return res.status(404).json({ error: 'Verified available donor not found.' });
  }

  db.prepare(
    `INSERT INTO donor_responses (request_id, donor_id, response_type, status, requester_name, requester_phone, message)
     VALUES (NULL, ?, 'contact_request', 'pending', ?, ?, ?)`
  ).run(
    donorId,
    requesterName.trim(),
    String(requesterPhone).trim(),
    message ? String(message).trim().slice(0, 500) : 'Urgent blood donor contact request.'
  );

  res.status(201).json({
    ok: true,
    donorName: donor.full_name,
    message: 'Your privacy-protected contact request has been sent to the verified donor.',
  });
});

app.put('/api/donors/me', requireUserAuth, (req: AuthedRequest, res) => {
  const userId = req.authUser!.sub as number;
  const donor = db.prepare('SELECT * FROM donors WHERE user_id = ? LIMIT 1').get(userId) as DonorRow | undefined;
  if (!donor) {
    return res.status(404).json({ error: 'No donor profile linked to this account.' });
  }

  const {
    isAvailable,
    lastDonationDate,
    mobileNumber,
    state,
    district,
    city,
    area,
    consentToContact,
    notifyEmergency,
  } = req.body ?? {};

  const nextMobile = mobileNumber ? String(mobileNumber).trim() : donor.mobile_number;
  if (!isValidPhone(nextMobile)) {
    return res.status(400).json({ error: 'Invalid mobile number.' });
  }

  const nextState = state ? String(state).trim() : donor.state;
  const nextDistrict = district ? String(district).trim() : donor.district;
  const nextCity = city ? String(city).trim() : donor.city;
  const nextArea = area ? String(area).trim() : donor.area;
  const nextLastDate =
    lastDonationDate !== undefined
      ? lastDonationDate && String(lastDonationDate).trim() !== ''
        ? String(lastDonationDate).trim()
        : null
      : donor.last_donation_date;

  const coords = resolveCoordinatesFromDb({
    state: nextState,
    district: nextDistrict,
    city: nextCity,
    area: nextArea,
  });

  db.prepare(
    `UPDATE donors SET
      mobile_number = ?,
      state = ?,
      district = ?,
      city = ?,
      area = ?,
      latitude = ?,
      longitude = ?,
      last_donation_date = ?,
      is_available = ?,
      consent_to_contact = ?,
      notify_emergency = ?,
      updated_at = datetime('now')
     WHERE id = ?`
  ).run(
    nextMobile,
    nextState,
    nextDistrict,
    nextCity,
    nextArea,
    coords.latitude ?? donor.latitude,
    coords.longitude ?? donor.longitude,
    nextLastDate,
    typeof isAvailable === 'boolean' ? (isAvailable ? 1 : 0) : donor.is_available,
    typeof consentToContact === 'boolean' ? (consentToContact ? 1 : 0) : donor.consent_to_contact,
    typeof notifyEmergency === 'boolean' ? (notifyEmergency ? 1 : 0) : donor.notify_emergency,
    donor.id
  );

  const updated = db.prepare('SELECT * FROM donors WHERE id = ?').get(donor.id) as unknown as DonorRow;
  res.json({
    ok: true,
    donorProfile: {
      id: updated.id,
      fullName: updated.full_name,
      age: updated.age,
      gender: updated.gender,
      bloodGroup: updated.blood_group,
      mobileNumber: updated.mobile_number,
      email: updated.email,
      state: updated.state,
      district: updated.district,
      city: updated.city,
      area: updated.area,
      lastDonationDate: updated.last_donation_date,
      isAvailable: updated.is_available === 1,
      consentToContact: updated.consent_to_contact === 1,
      notifyEmergency: updated.notify_emergency === 1,
      isVerified: updated.is_verified === 1,
      eligibility: checkDonorEligibility(updated.age, updated.last_donation_date),
    },
  });
});

// ---------------- EMERGENCY BLOOD REQUESTS & TRACKING ----------------

app.post('/api/requests', extractOptionalAuth, (req: AuthedRequest, res) => {
  const {
    patientName,
    requiredBloodGroup,
    hospitalName,
    hospitalState,
    hospitalDistrict,
    hospitalCity,
    hospitalArea,
    requiredUnits,
    contactNumber,
    emergencyLevel,
    requiredDate,
    additionalInfo,
  } = req.body ?? {};

  if (!patientName || typeof patientName !== 'string' || patientName.trim().length < 2) {
    return res.status(400).json({ error: 'Patient name is required.' });
  }
  if (!requiredBloodGroup || !isValidBloodGroup(String(requiredBloodGroup))) {
    return res.status(400).json({ error: 'Valid required blood group is required.' });
  }
  if (!hospitalName || typeof hospitalName !== 'string' || hospitalName.trim().length < 2) {
    return res.status(400).json({ error: 'Hospital name is required.' });
  }
  if (!hospitalState || !hospitalDistrict || !hospitalCity || !hospitalArea) {
    return res.status(400).json({ error: 'Hospital state, district, city, and area are required.' });
  }
  const units = Number(requiredUnits);
  if (!Number.isInteger(units) || units < 1 || units > 20) {
    return res.status(400).json({ error: 'Required units must be between 1 and 20.' });
  }
  if (!contactNumber || !isValidPhone(String(contactNumber))) {
    return res.status(400).json({ error: 'Please enter a valid contact number.' });
  }
  const level = String(emergencyLevel ?? 'urgent').toLowerCase();
  if (!['critical', 'urgent', 'standard'].includes(level)) {
    return res.status(400).json({ error: 'Invalid emergency level.' });
  }
  if (!requiredDate || typeof requiredDate !== 'string') {
    return res.status(400).json({ error: 'Required date is mandatory.' });
  }

  const coords = resolveCoordinatesFromDb({
    state: String(hospitalState),
    district: String(hospitalDistrict),
    city: String(hospitalCity),
    area: String(hospitalArea),
  });

  // Smart matching & automatic radius expansion (5 km -> 10 km -> 20 km)
  const searchMatches = runSmartDonorSearch({
    bloodGroup: requiredBloodGroup,
    state: String(hospitalState),
    district: String(hospitalDistrict),
    city: String(hospitalCity),
    area: String(hospitalArea),
    lat: coords.latitude,
    lng: coords.longitude,
    includeCompatible: true,
    requireNotifyConsent: true,
  });

  const trackingCode = `EBF-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  const requesterUserId =
    req.authUser && typeof req.authUser.sub === 'number' ? req.authUser.sub : null;

  const insertReq = db
    .prepare(
      `INSERT INTO emergency_requests (
        tracking_code, requester_user_id, patient_name, required_blood_group,
        hospital_name, hospital_state, hospital_district, hospital_city, hospital_area,
        latitude, longitude, required_units, contact_number, emergency_level,
        required_date, additional_info, matched_radius_km, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')`
    )
    .run(
      trackingCode,
      requesterUserId,
      patientName.trim(),
      requiredBloodGroup,
      hospitalName.trim(),
      String(hospitalState).trim(),
      String(hospitalDistrict).trim(),
      String(hospitalCity).trim(),
      String(hospitalArea).trim(),
      coords.latitude,
      coords.longitude,
      units,
      String(contactNumber).trim(),
      level,
      requiredDate.trim(),
      additionalInfo ? String(additionalInfo).trim().slice(0, 1000) : null,
      searchMatches.radiusUsedKm
    );

  const requestId = Number(insertReq.lastInsertRowid);

  // Dispatch Emergency Alerts to matched verified, eligible, consented donors
  const insertAlert = db.prepare(
    `INSERT INTO donor_responses (request_id, donor_id, response_type, status, requester_name, requester_phone, message)
     VALUES (?, ?, 'alert', 'pending', ?, ?, ?)`
  );

  for (const matched of searchMatches.donors) {
    insertAlert.run(
      requestId,
      matched.rawDonor.id,
      patientName.trim(),
      String(contactNumber).trim(),
      `${level.toUpperCase()} request: ${units} unit(s) of ${requiredBloodGroup} needed at ${hospitalName.trim()}, ${String(hospitalArea).trim()}, ${String(hospitalCity).trim()}.`
    );
  }

  res.status(201).json({
    id: requestId,
    trackingCode,
    status: 'pending',
    matchedRadiusKm: searchMatches.radiusUsedKm,
    expansionStepsTried: searchMatches.expansionStepsTried,
    alertedDonorsCount: searchMatches.donors.length,
    compatibleBloodGroups: getCompatibleDonorGroups(requiredBloodGroup),
  });
});

app.get('/api/requests', (req, res) => {
  const status = typeof req.query.status === 'string' ? req.query.status.trim().toLowerCase() : '';
  const code = typeof req.query.code === 'string' ? req.query.code.trim().toUpperCase() : '';

  let sql = `
    SELECT er.*,
      (SELECT COUNT(*) FROM donor_responses dr WHERE dr.request_id = er.id AND dr.response_type = 'alert') as alerted_count,
      (SELECT COUNT(*) FROM donor_responses dr WHERE dr.request_id = er.id AND dr.status = 'accepted') as accepted_count
    FROM emergency_requests er
  `;
  const conditions: string[] = [];
  const params: string[] = [];

  if (status && ['pending', 'accepted', 'rejected', 'completed'].includes(status)) {
    conditions.push('er.status = ?');
    params.push(status);
  }
  if (code) {
    conditions.push('UPPER(er.tracking_code) LIKE ?');
    params.push(`%${code}%`);
  }

  if (conditions.length > 0) {
    sql += ` WHERE ${conditions.join(' AND ')}`;
  }
  sql += ' ORDER BY er.created_at DESC LIMIT 50';

  const rows = db.prepare(sql).all(...params) as unknown as (EmergencyRequestRow & {
    alerted_count: number;
    accepted_count: number;
  })[];

  res.json({
    requests: rows.map((r) => ({
      id: r.id,
      trackingCode: r.tracking_code,
      patientName: r.patient_name,
      requiredBloodGroup: r.required_blood_group,
      hospitalName: r.hospital_name,
      hospitalState: r.hospital_state,
      hospitalDistrict: r.hospital_district,
      hospitalCity: r.hospital_city,
      hospitalArea: r.hospital_area,
      requiredUnits: r.required_units,
      maskedContact: maskPhoneNumber(r.contact_number),
      emergencyLevel: r.emergency_level,
      requiredDate: r.required_date,
      additionalInfo: r.additional_info,
      matchedRadiusKm: r.matched_radius_km,
      status: r.status,
      alertedCount: r.alerted_count,
      acceptedCount: r.accepted_count,
      createdAt: r.created_at,
    })),
  });
});

app.get('/api/requests/:trackingCode', (req, res) => {
  const code = req.params.trackingCode.trim().toUpperCase();
  const row = db
    .prepare('SELECT * FROM emergency_requests WHERE UPPER(tracking_code) = ?')
    .get(code) as EmergencyRequestRow | undefined;

  if (!row) {
    return res.status(404).json({ error: 'No emergency request found with that tracking code.' });
  }

  const responses = db
    .prepare(
      `SELECT dr.id, dr.status, dr.response_type, dr.created_at, dr.updated_at,
              d.blood_group, d.area, d.city
       FROM donor_responses dr
       JOIN donors d ON dr.donor_id = d.id
       WHERE dr.request_id = ?
       ORDER BY dr.updated_at DESC`
    )
    .all(row.id);

  res.json({
    request: {
      id: row.id,
      trackingCode: row.tracking_code,
      patientName: row.patient_name,
      requiredBloodGroup: row.required_blood_group,
      hospitalName: row.hospital_name,
      hospitalState: row.hospital_state,
      hospitalDistrict: row.hospital_district,
      hospitalCity: row.hospital_city,
      hospitalArea: row.hospital_area,
      requiredUnits: row.required_units,
      maskedContact: maskPhoneNumber(row.contact_number),
      emergencyLevel: row.emergency_level,
      requiredDate: row.required_date,
      additionalInfo: row.additional_info,
      matchedRadiusKm: row.matched_radius_km,
      status: row.status,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    },
    responses,
  });
});

app.post('/api/alerts/:responseId/respond', requireUserAuth, (req: AuthedRequest, res) => {
  const userId = req.authUser!.sub as number;
  const responseId = Number(req.params.responseId);
  const { status } = req.body ?? {};

  if (!['accepted', 'rejected', 'completed'].includes(String(status))) {
    return res.status(400).json({ error: 'Invalid response status.' });
  }

  const donor = db.prepare('SELECT id FROM donors WHERE user_id = ? LIMIT 1').get(userId) as
    | { id: number }
    | undefined;
  if (!donor) {
    return res.status(403).json({ error: 'Donor profile required to respond.' });
  }

  const alert = db
    .prepare('SELECT * FROM donor_responses WHERE id = ? AND donor_id = ?')
    .get(responseId, donor.id) as { id: number; request_id: number | null } | undefined;

  if (!alert) {
    return res.status(404).json({ error: 'Alert or contact request not found.' });
  }

  db.prepare("UPDATE donor_responses SET status = ?, updated_at = datetime('now') WHERE id = ?").run(
    status,
    responseId
  );

  if (alert.request_id && status === 'accepted') {
    db.prepare(
      "UPDATE emergency_requests SET status = 'accepted', updated_at = datetime('now') WHERE id = ? AND status = 'pending'"
    ).run(alert.request_id);
  }

  res.json({ ok: true, status });
});

app.patch('/api/requests/:trackingCode/status', requireUserAuth, (req: AuthedRequest, res) => {
  const userId = req.authUser!.sub as number;
  const code = req.params.trackingCode.trim().toUpperCase();
  const { status } = req.body ?? {};

  if (!['pending', 'accepted', 'rejected', 'completed'].includes(String(status))) {
    return res.status(400).json({ error: 'Invalid status value.' });
  }

  const row = db
    .prepare('SELECT id, requester_user_id FROM emergency_requests WHERE UPPER(tracking_code) = ?')
    .get(code) as { id: number; requester_user_id: number | null } | undefined;

  if (!row) {
    return res.status(404).json({ error: 'Request not found.' });
  }

  if (row.requester_user_id !== userId) {
    return res.status(403).json({ error: 'Only the request creator or an administrator can update this status.' });
  }

  db.prepare("UPDATE emergency_requests SET status = ?, updated_at = datetime('now') WHERE id = ?").run(
    status,
    row.id
  );

  res.json({ ok: true, status });
});

// ---------------- ADMIN AUTH & DASHBOARD ----------------

app.get('/api/admin/status', (_req, res) => {
  const envPass = (process.env.ADMIN_PASSCODE ?? '').trim();
  if (envPass.length > 0) {
    return res.json({ configured: true, source: 'env' });
  }
  const claimed = db.prepare('SELECT id FROM admin_config WHERE id = 1').get();
  if (claimed) {
    return res.json({ configured: true, source: 'claimed' });
  }
  return res.json({ configured: false, source: 'unclaimed' });
});

app.post('/api/admin/setup', (req, res) => {
  const envPass = (process.env.ADMIN_PASSCODE ?? '').trim();
  if (envPass.length > 0) {
    return res.status(403).json({ error: 'Admin passcode is already configured via environment secrets.' });
  }
  const existing = db.prepare('SELECT id FROM admin_config WHERE id = 1').get();
  if (existing) {
    return res.status(403).json({ error: 'Admin account has already been claimed.' });
  }

  const { passcode } = req.body ?? {};
  if (!passcode || typeof passcode !== 'string' || passcode.trim().length < 6) {
    return res.status(400).json({ error: 'Admin passcode must be at least 6 characters.' });
  }

  const { hash, salt } = hashPassword(passcode.trim());
  db.prepare('INSERT INTO admin_config (id, password_hash, password_salt) VALUES (1, ?, ?)').run(
    hash,
    salt
  );

  const token = signToken({
    sub: 'admin',
    email: 'admin@bloodfinder.local',
    role: 'admin',
    fullName: 'System Administrator',
  });

  res.status(201).json({ token, role: 'admin' });
});

app.post('/api/admin/login', (req, res) => {
  const { passcode } = req.body ?? {};
  if (!passcode || typeof passcode !== 'string') {
    return res.status(400).json({ error: 'Passcode is required.' });
  }

  const envPass = (process.env.ADMIN_PASSCODE ?? '').trim();
  if (envPass.length > 0) {
    if (!timingSafeStringCompare(passcode.trim(), envPass)) {
      return res.status(401).json({ error: 'Invalid administrator passcode.' });
    }
  } else {
    const config = db
      .prepare('SELECT password_hash, password_salt FROM admin_config WHERE id = 1')
      .get() as { password_hash: string; password_salt: string } | undefined;

    if (!config) {
      return res.status(409).json({ error: 'Admin passcode not configured yet. Complete initial setup first.' });
    }

    if (!verifyPassword(passcode.trim(), config.password_salt, config.password_hash)) {
      return res.status(401).json({ error: 'Invalid administrator passcode.' });
    }
  }

  const token = signToken({
    sub: 'admin',
    email: 'admin@bloodfinder.local',
    role: 'admin',
    fullName: 'System Administrator',
  });

  res.json({ token, role: 'admin' });
});

app.get('/api/admin/donors', requireAdminAuth, (_req, res) => {
  const rows = db.prepare('SELECT * FROM donors ORDER BY created_at DESC').all() as unknown as DonorRow[];
  res.json({
    donors: rows.map((d) => ({
      id: d.id,
      fullName: d.full_name,
      age: d.age,
      gender: d.gender,
      bloodGroup: d.blood_group,
      mobileNumber: d.mobile_number,
      email: d.email,
      state: d.state,
      district: d.district,
      city: d.city,
      area: d.area,
      lastDonationDate: d.last_donation_date,
      isAvailable: d.is_available === 1,
      consentToContact: d.consent_to_contact === 1,
      notifyEmergency: d.notify_emergency === 1,
      isVerified: d.is_verified === 1,
      eligibility: checkDonorEligibility(d.age, d.last_donation_date),
      createdAt: d.created_at,
    })),
  });
});

app.patch('/api/admin/donors/:id/verify', requireAdminAuth, (req, res) => {
  const donorId = Number(req.params.id);
  const { isVerified } = req.body ?? {};
  if (!Number.isInteger(donorId) || donorId <= 0) {
    return res.status(400).json({ error: 'Invalid donor ID.' });
  }
  const existing = db.prepare('SELECT id FROM donors WHERE id = ?').get(donorId);
  if (!existing) {
    return res.status(404).json({ error: 'Donor not found.' });
  }

  db.prepare("UPDATE donors SET is_verified = ?, updated_at = datetime('now') WHERE id = ?").run(
    isVerified ? 1 : 0,
    donorId
  );
  res.json({ ok: true, isVerified: Boolean(isVerified) });
});

app.patch('/api/admin/donors/:id', requireAdminAuth, (req, res) => {
  const donorId = Number(req.params.id);
  const { isAvailable, isVerified, fullName, city, area } = req.body ?? {};
  if (!Number.isInteger(donorId) || donorId <= 0) {
    return res.status(400).json({ error: 'Invalid donor ID.' });
  }
  const donor = db.prepare('SELECT * FROM donors WHERE id = ?').get(donorId) as DonorRow | undefined;
  if (!donor) {
    return res.status(404).json({ error: 'Donor not found.' });
  }

  db.prepare(
    `UPDATE donors SET
      full_name = ?,
      city = ?,
      area = ?,
      is_available = ?,
      is_verified = ?,
      updated_at = datetime('now')
     WHERE id = ?`
  ).run(
    fullName ? String(fullName).trim() : donor.full_name,
    city ? String(city).trim() : donor.city,
    area ? String(area).trim() : donor.area,
    typeof isAvailable === 'boolean' ? (isAvailable ? 1 : 0) : donor.is_available,
    typeof isVerified === 'boolean' ? (isVerified ? 1 : 0) : donor.is_verified,
    donorId
  );

  res.json({ ok: true });
});

app.delete('/api/admin/donors/:id', requireAdminAuth, (req, res) => {
  const donorId = Number(req.params.id);
  if (!Number.isInteger(donorId) || donorId <= 0) {
    return res.status(400).json({ error: 'Invalid donor ID.' });
  }
  const info = db.prepare('DELETE FROM donors WHERE id = ?').run(donorId);
  if (info.changes === 0) {
    return res.status(404).json({ error: 'Donor not found.' });
  }
  res.json({ ok: true });
});

app.get('/api/admin/requests', requireAdminAuth, (_req, res) => {
  const rows = db
    .prepare(
      `SELECT er.*,
        (SELECT COUNT(*) FROM donor_responses dr WHERE dr.request_id = er.id AND dr.response_type = 'alert') as alerted_count,
        (SELECT COUNT(*) FROM donor_responses dr WHERE dr.request_id = er.id AND dr.status = 'accepted') as accepted_count
       FROM emergency_requests er
       ORDER BY er.created_at DESC`
    )
    .all() as unknown as (EmergencyRequestRow & { alerted_count: number; accepted_count: number })[];

  res.json({
    requests: rows.map((r) => ({
      id: r.id,
      trackingCode: r.tracking_code,
      patientName: r.patient_name,
      requiredBloodGroup: r.required_blood_group,
      hospitalName: r.hospital_name,
      hospitalState: r.hospital_state,
      hospitalDistrict: r.hospital_district,
      hospitalCity: r.hospital_city,
      hospitalArea: r.hospital_area,
      requiredUnits: r.required_units,
      contactNumber: r.contact_number,
      emergencyLevel: r.emergency_level,
      requiredDate: r.required_date,
      additionalInfo: r.additional_info,
      matchedRadiusKm: r.matched_radius_km,
      status: r.status,
      alertedCount: r.alerted_count,
      acceptedCount: r.accepted_count,
      createdAt: r.created_at,
    })),
  });
});

app.patch('/api/admin/requests/:id/status', requireAdminAuth, (req, res) => {
  const reqId = Number(req.params.id);
  const { status } = req.body ?? {};
  if (!Number.isInteger(reqId) || reqId <= 0) {
    return res.status(400).json({ error: 'Invalid request ID.' });
  }
  if (!['pending', 'accepted', 'rejected', 'completed'].includes(String(status))) {
    return res.status(400).json({ error: 'Invalid status.' });
  }

  const info = db
    .prepare("UPDATE emergency_requests SET status = ?, updated_at = datetime('now') WHERE id = ?")
    .run(status, reqId);
  if (info.changes === 0) {
    return res.status(404).json({ error: 'Emergency request not found.' });
  }

  res.json({ ok: true, status });
});

// ---------------- VITE / STATIC SERVING ----------------

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Emergency Blood Donor Finder System running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
