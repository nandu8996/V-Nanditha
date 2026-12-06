import type { BloodGroup } from '../types';

export const BLOOD_GROUPS: BloodGroup[] = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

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

export interface ParsedVoiceQuery {
  bloodGroup: BloodGroup | '';
  locationText: string;
}

/**
 * Extracts blood group (e.g. "O positive", "A-", "AB+", Kannada blood words)
 * and neighborhood/city name from natural spoken or typed search queries.
 */
export function parseVoiceSearchQuery(raw: string, knownLocations: string[]): ParsedVoiceQuery {
  const text = raw.trim();
  const lower = text.toLowerCase();

  let bloodGroup: BloodGroup | '' = '';

  const patterns: { regex: RegExp; group: BloodGroup }[] = [
    { regex: /\bab\s*(positive|\+|pos|ಪಾಸಿಟಿವ್)\b/i, group: 'AB+' },
    { regex: /\bab\s*(negative|-|neg|ನೆಗೆಟಿವ್)\b/i, group: 'AB-' },
    { regex: /\ba\s*(positive|\+|pos|ಪಾಸಿಟಿವ್)\b/i, group: 'A+' },
    { regex: /\ba\s*(negative|-|neg|ನೆಗೆಟಿವ್)\b/i, group: 'A-' },
    { regex: /\bb\s*(positive|\+|pos|ಪಾಸಿಟಿವ್)\b/i, group: 'B+' },
    { regex: /\bb\s*(negative|-|neg|ನೆಗೆಟಿವ್)\b/i, group: 'B-' },
    { regex: /\b(o|0|oh|ಓ)\s*(positive|\+|pos|ಪಾಸಿಟಿವ್)\b/i, group: 'O+' },
    { regex: /\b(o|0|oh|ಓ)\s*(negative|-|neg|ನೆಗೆಟಿವ್)\b/i, group: 'O-' },
    { regex: /\bAB\+/i, group: 'AB+' },
    { regex: /\bAB-/i, group: 'AB-' },
    { regex: /\bA\+/i, group: 'A+' },
    { regex: /\bA-/i, group: 'A-' },
    { regex: /\bB\+/i, group: 'B+' },
    { regex: /\bB-/i, group: 'B-' },
    { regex: /\bO\+/i, group: 'O+' },
    { regex: /\bO-/i, group: 'O-' },
  ];

  for (const p of patterns) {
    if (p.regex.test(text)) {
      bloodGroup = p.group;
      break;
    }
  }

  let locationText = '';
  for (const loc of knownLocations) {
    if (loc && lower.includes(loc.toLowerCase())) {
      if (loc.length > locationText.length) {
        locationText = loc;
      }
    }
  }

  if (!locationText) {
    const nearMatch = text.match(/(?:near|in|at|around|ಹತ್ತಿರ|ನಲ್ಲಿ)\s+([A-Za-z\s]{2,40})$/i);
    if (nearMatch && nearMatch[1]) {
      locationText = nearMatch[1].trim();
    }
  }

  return { bloodGroup, locationText };
}
