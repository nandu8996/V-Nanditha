export const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'] as const;
export type BloodGroup = (typeof BLOOD_GROUPS)[number];

/**
 * Medically validated Red Blood Cell (RBC) transfusion compatibility:
 * Keys = Recipient Blood Group
 * Values = Compatible Donor Blood Groups (ordered by preference: exact match first)
 */
export const COMPATIBLE_DONORS_MAP: Record<BloodGroup, BloodGroup[]> = {
  'O-': ['O-'],
  'O+': ['O+', 'O-'],
  'A-': ['A-', 'O-'],
  'A+': ['A+', 'A-', 'O+', 'O-'],
  'B-': ['B-', 'O-'],
  'B+': ['B+', 'B-', 'O+', 'O-'],
  'AB-': ['AB-', 'A-', 'B-', 'O-'],
  'AB+': ['AB+', 'AB-', 'A+', 'A-', 'B+', 'B-', 'O+', 'O-'],
};

export const COMPATIBLE_RECIPIENTS_MAP: Record<BloodGroup, BloodGroup[]> = {
  'O-': ['O-', 'O+', 'A-', 'A+', 'B-', 'B+', 'AB-', 'AB+'],
  'O+': ['O+', 'A+', 'B+', 'AB+'],
  'A-': ['A-', 'A+', 'AB-', 'AB+'],
  'A+': ['A+', 'AB+'],
  'B-': ['B-', 'B+', 'AB-', 'AB+'],
  'B+': ['B+', 'AB+'],
  'AB-': ['AB-', 'AB+'],
  'AB+': ['AB+'],
};

export function isValidBloodGroup(value: string): value is BloodGroup {
  return (BLOOD_GROUPS as readonly string[]).includes(value);
}

export function getCompatibleDonorGroups(recipientGroup: BloodGroup): BloodGroup[] {
  return COMPATIBLE_DONORS_MAP[recipientGroup] ?? [];
}

/**
 * Haversine great-circle distance in kilometers between two lat/lng coordinates.
 */
export function haversineDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371; // Earth radius in km
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

export interface EligibilityCheckResult {
  eligible: boolean;
  reason: string | null;
  daysSinceLastDonation: number | null;
  nextEligibleDate: string | null;
}

const MIN_DONATION_INTERVAL_DAYS = 90;

export function checkDonorEligibility(
  age: number,
  lastDonationDate?: string | null
): EligibilityCheckResult {
  if (!Number.isFinite(age) || age < 18 || age > 65) {
    return {
      eligible: false,
      reason: 'Donor age must be between 18 and 65 years.',
      daysSinceLastDonation: null,
      nextEligibleDate: null,
    };
  }

  if (!lastDonationDate || lastDonationDate.trim() === '') {
    return {
      eligible: true,
      reason: null,
      daysSinceLastDonation: null,
      nextEligibleDate: null,
    };
  }

  const parsed = new Date(lastDonationDate);
  if (Number.isNaN(parsed.getTime())) {
    return {
      eligible: false,
      reason: 'Invalid last donation date.',
      daysSinceLastDonation: null,
      nextEligibleDate: null,
    };
  }

  const now = new Date();
  if (parsed.getTime() > now.getTime()) {
    return {
      eligible: false,
      reason: 'Last donation date cannot be in the future.',
      daysSinceLastDonation: null,
      nextEligibleDate: null,
    };
  }

  const diffMs = now.getTime() - parsed.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  if (diffDays < MIN_DONATION_INTERVAL_DAYS) {
    const nextDate = new Date(parsed.getTime() + MIN_DONATION_INTERVAL_DAYS * 24 * 60 * 60 * 1000);
    return {
      eligible: false,
      reason: `Minimum 90-day waiting interval required after previous donation (${MIN_DONATION_INTERVAL_DAYS - diffDays} days remaining).`,
      daysSinceLastDonation: diffDays,
      nextEligibleDate: nextDate.toISOString().slice(0, 10),
    };
  }

  return {
    eligible: true,
    reason: null,
    daysSinceLastDonation: diffDays,
    nextEligibleDate: null,
  };
}

export function maskPhoneNumber(phone: string): string {
  const digits = phone.replace(/\s+/g, '');
  if (digits.length <= 4) return '••••';
  return `${digits.slice(0, 2)}${'•'.repeat(Math.max(4, digits.length - 5))}${digits.slice(-3)}`;
}

export function maskEmailAddress(email: string): string {
  const parts = email.split('@');
  if (parts.length !== 2) return '••••';
  const [local, domain] = parts;
  const visible = local.slice(0, 2);
  return `${visible}${'•'.repeat(Math.max(3, local.length - 2))}@${domain}`;
}
