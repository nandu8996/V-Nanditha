export type BloodGroup = 'A+' | 'A-' | 'B+' | 'B-' | 'AB+' | 'AB-' | 'O+' | 'O-';

export type AppPage =
  | 'home'
  | 'find'
  | 'register'
  | 'emergency'
  | 'track'
  | 'portal';

export interface StatsData {
  totalRegisteredDonors: number;
  verifiedEligibleDonors: number;
  availableVerifiedDonors: number;
  completedRequests: number;
  activeRequests: number;
  availableBloodGroups: { bloodGroup: string; count: number }[];
}

export interface LocationItem {
  state: string;
  district: string;
  city: string;
  area: string;
  latitude: number;
  longitude: number;
}

export interface PublicDonor {
  id: number;
  fullName: string;
  age: number;
  gender: string | null;
  bloodGroup: BloodGroup;
  state: string;
  district: string;
  city: string;
  area: string;
  maskedMobile: string;
  maskedEmail: string;
  isAvailable: boolean;
  isVerified: boolean;
  eligible: boolean;
  matchType: 'exact' | 'compatible';
  distanceKm: number | null;
  createdAt: string;
}

export interface DonorProfile {
  id: number;
  fullName: string;
  age: number;
  gender: string | null;
  bloodGroup: BloodGroup;
  mobileNumber: string;
  email: string;
  state: string;
  district: string;
  city: string;
  area: string;
  lastDonationDate: string | null;
  isAvailable: boolean;
  consentToContact: boolean;
  notifyEmergency: boolean;
  isVerified: boolean;
  eligibility: {
    eligible: boolean;
    reason: string | null;
    daysSinceLastDonation: number | null;
    nextEligibleDate: string | null;
  };
}

export interface AuthUser {
  id: number;
  fullName: string;
  email: string;
  phone: string;
  role: 'user' | 'donor' | 'admin';
}

export interface DonorAlert {
  id: number;
  request_id: number | null;
  response_type: 'alert' | 'contact_request';
  status: 'pending' | 'accepted' | 'rejected' | 'completed';
  requester_name: string | null;
  requester_phone: string | null;
  message: string | null;
  created_at: string;
  tracking_code: string | null;
  patient_name: string | null;
  required_blood_group: string | null;
  hospital_name: string | null;
  hospital_area: string | null;
  hospital_city: string | null;
  required_units: number | null;
  emergency_level: string | null;
  required_date: string | null;
  hospital_contact: string | null;
}

export interface EmergencyRequestPublic {
  id: number;
  trackingCode: string;
  patientName: string;
  requiredBloodGroup: BloodGroup;
  hospitalName: string;
  hospitalState: string;
  hospitalDistrict: string;
  hospitalCity: string;
  hospitalArea: string;
  requiredUnits: number;
  maskedContact: string;
  emergencyLevel: 'critical' | 'urgent' | 'standard';
  requiredDate: string;
  additionalInfo: string | null;
  matchedRadiusKm: number | null;
  status: 'pending' | 'accepted' | 'rejected' | 'completed';
  alertedCount?: number;
  acceptedCount?: number;
  createdAt: string;
  updatedAt?: string;
}

export interface AdminDonorRow extends DonorProfile {
  createdAt: string;
}

export interface AdminRequestRow extends Omit<EmergencyRequestPublic, 'maskedContact'> {
  contactNumber: string;
}
