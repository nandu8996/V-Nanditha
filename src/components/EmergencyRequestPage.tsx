import React, { useState } from 'react';
import { BellRing, CheckCircle2, ShieldAlert } from 'lucide-react';
import type { AppPage, BloodGroup, LocationItem } from '../types';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import { BLOOD_GROUPS, COMPATIBLE_DONORS_MAP } from '../utils/compatibility';
import { LocationFields } from './LocationFields';

interface EmergencyRequestPageProps {
  locations: LocationItem[];
  onCreated: () => void;
  onNavigate: (page: AppPage) => void;
}

export function EmergencyRequestPage({
  locations,
  onCreated,
  onNavigate,
}: EmergencyRequestPageProps) {
  const { t } = useLanguage();
  const { userToken } = useAuth();

  const [patientName, setPatientName] = useState('');
  const [requiredBloodGroup, setRequiredBloodGroup] = useState<BloodGroup>('O+');
  const [hospitalName, setHospitalName] = useState('');
  const [hospitalState, setHospitalState] = useState('Karnataka');
  const [hospitalDistrict, setHospitalDistrict] = useState('Bengaluru Urban');
  const [hospitalCity, setHospitalCity] = useState('Bengaluru');
  const [hospitalArea, setHospitalArea] = useState('');
  const [requiredUnits, setRequiredUnits] = useState('1');
  const [contactNumber, setContactNumber] = useState('');
  const [emergencyLevel, setEmergencyLevel] = useState<'critical' | 'urgent' | 'standard'>('critical');
  const [requiredDate, setRequiredDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [additionalInfo, setAdditionalInfo] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdResult, setCreatedResult] = useState<{
    trackingCode: string;
    matchedRadiusKm: number | null;
    alertedDonorsCount: number;
    compatibleBloodGroups: string[];
  } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (userToken) {
        headers.Authorization = `Bearer ${userToken}`;
      }

      const res = await fetch('/api/requests', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          patientName,
          requiredBloodGroup,
          hospitalName,
          hospitalState,
          hospitalDistrict,
          hospitalCity,
          hospitalArea,
          requiredUnits: Number(requiredUnits),
          contactNumber,
          emergencyLevel,
          requiredDate,
          additionalInfo,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not submit emergency request.');
      } else {
        setCreatedResult(data);
        onCreated();
      }
    } catch {
      setError('Network error submitting emergency request.');
    } finally {
      setSubmitting(false);
    }
  };

  if (createdResult) {
    return (
      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-12">
        <div className="bg-white border border-neutral-200 rounded-xl p-8 space-y-5">
          <div className="flex items-center gap-3 text-emerald-700">
            <CheckCircle2 className="w-8 h-8 shrink-0" />
            <h1 className="text-2xl font-bold text-neutral-900">{t('requestCreatedTitle')}</h1>
          </div>

          <div className="p-5 bg-neutral-50 border border-neutral-200 rounded-xl space-y-2">
            <p className="text-xs font-medium text-neutral-500">{t('trackingCodeLabel')}</p>
            <p className="text-2xl font-mono font-bold text-red-700">{createdResult.trackingCode}</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div className="p-4 border border-neutral-200 rounded-lg">
              <p className="text-neutral-500">Matched Search Radius</p>
              <p className="mt-1 font-bold font-mono text-neutral-900">
                {createdResult.matchedRadiusKm ? `${createdResult.matchedRadiusKm} km` : 'Regional'}
              </p>
            </div>
            <div className="p-4 border border-neutral-200 rounded-lg">
              <p className="text-neutral-500 flex items-center gap-1.5">
                <BellRing className="w-4 h-4 text-red-600" />
                <span>Verified Donors Alerted</span>
              </p>
              <p className="mt-1 font-bold font-mono text-neutral-900">
                {createdResult.alertedDonorsCount}
              </p>
            </div>
          </div>

          <p className="text-sm text-neutral-600">
            Compatible donor groups checked:{' '}
            <span className="font-mono font-semibold text-neutral-900">
              {createdResult.compatibleBloodGroups.join(', ')}
            </span>
          </p>

          <div className="flex flex-wrap gap-3 pt-2">
            <button
              type="button"
              onClick={() => onNavigate('track')}
              className="px-5 py-3 bg-red-600 hover:bg-red-700 text-white text-sm font-semibold rounded-lg min-h-[44px]"
            >
              {t('viewAllRequests')}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('find')}
              className="px-5 py-3 bg-neutral-100 hover:bg-neutral-200 text-neutral-900 text-sm font-semibold rounded-lg min-h-[44px]"
            >
              {t('btnFindDonor')}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-neutral-900">{t('emergencyTitle')}</h1>
        <p className="mt-2 text-sm sm:text-base text-neutral-600 max-w-2xl">{t('emergencySubtitle')}</p>
      </div>

      <form onSubmit={handleSubmit} className="bg-white border border-neutral-200 rounded-xl p-6 sm:p-8 space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <label htmlFor="req-patient" className="block text-sm font-medium text-neutral-700 mb-1.5">
              {t('patientNameLabel')} <span className="text-red-600">*</span>
            </label>
            <input
              id="req-patient"
              type="text"
              required
              value={patientName}
              onChange={(e) => setPatientName(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 border border-neutral-300 rounded-lg text-sm"
            />
          </div>

          <div>
            <label htmlFor="req-blood-group" className="block text-sm font-medium text-neutral-700 mb-1.5">
              {t('bloodGroupLabel')} <span className="text-red-600">*</span>
            </label>
            <select
              id="req-blood-group"
              required
              value={requiredBloodGroup}
              onChange={(e) => setRequiredBloodGroup(e.target.value as BloodGroup)}
              className="w-full min-h-[44px] px-3 py-2 bg-white border border-neutral-300 rounded-lg text-sm font-mono font-bold text-red-700"
            >
              {BLOOD_GROUPS.map((bg) => (
                <option key={bg} value={bg}>
                  {bg}
                </option>
              ))}
            </select>
            <p className="mt-1 text-xs text-neutral-500 font-mono">
              Compatible: {COMPATIBLE_DONORS_MAP[requiredBloodGroup].join(', ')}
            </p>
          </div>

          <div>
            <label htmlFor="req-units" className="block text-sm font-medium text-neutral-700 mb-1.5">
              {t('unitsLabel')} <span className="text-red-600">*</span>
            </label>
            <input
              id="req-units"
              type="number"
              min={1}
              max={20}
              required
              value={requiredUnits}
              onChange={(e) => setRequiredUnits(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 border border-neutral-300 rounded-lg text-sm tabular-nums"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="req-hospital" className="block text-sm font-medium text-neutral-700 mb-1.5">
              {t('hospitalNameLabel')} <span className="text-red-600">*</span>
            </label>
            <input
              id="req-hospital"
              type="text"
              required
              value={hospitalName}
              onChange={(e) => setHospitalName(e.target.value)}
              placeholder="e.g. Sakra World Hospital"
              className="w-full min-h-[44px] px-3 py-2 border border-neutral-300 rounded-lg text-sm"
            />
          </div>

          <div>
            <label htmlFor="req-contact" className="block text-sm font-medium text-neutral-700 mb-1.5">
              {t('yourPhoneLabel')} <span className="text-red-600">*</span>
            </label>
            <input
              id="req-contact"
              type="tel"
              required
              value={contactNumber}
              onChange={(e) => setContactNumber(e.target.value)}
              placeholder="10-digit hospital/family contact"
              className="w-full min-h-[44px] px-3 py-2 border border-neutral-300 rounded-lg text-sm"
            />
          </div>
        </div>

        <div className="pt-2 border-t border-neutral-100 space-y-3">
          <h2 className="text-sm font-semibold text-neutral-900">{t('hospitalLocationHeading')}</h2>
          <LocationFields
            locations={locations}
            stateValue={hospitalState}
            districtValue={hospitalDistrict}
            cityValue={hospitalCity}
            areaValue={hospitalArea}
            required
            idPrefix="hosp"
            onChange={(next) => {
              setHospitalState(next.state);
              setHospitalDistrict(next.district);
              setHospitalCity(next.city);
              setHospitalArea(next.area);
            }}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-neutral-100">
          <div>
            <label htmlFor="req-level" className="block text-sm font-medium text-neutral-700 mb-1.5">
              {t('emergencyLevelLabel')} <span className="text-red-600">*</span>
            </label>
            <select
              id="req-level"
              value={emergencyLevel}
              onChange={(e) => setEmergencyLevel(e.target.value as 'critical' | 'urgent' | 'standard')}
              className="w-full min-h-[44px] px-3 py-2 bg-white border border-neutral-300 rounded-lg text-sm"
            >
              <option value="critical">{t('levelCritical')}</option>
              <option value="urgent">{t('levelUrgent')}</option>
              <option value="standard">{t('levelStandard')}</option>
            </select>
          </div>

          <div>
            <label htmlFor="req-date" className="block text-sm font-medium text-neutral-700 mb-1.5">
              {t('requiredDateLabel')} <span className="text-red-600">*</span>
            </label>
            <input
              id="req-date"
              type="date"
              required
              min={new Date().toISOString().slice(0, 10)}
              value={requiredDate}
              onChange={(e) => setRequiredDate(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 border border-neutral-300 rounded-lg text-sm"
            />
          </div>
        </div>

        <div>
          <label htmlFor="req-info" className="block text-sm font-medium text-neutral-700 mb-1.5">
            {t('additionalInfoLabel')}
          </label>
          <textarea
            id="req-info"
            rows={3}
            value={additionalInfo}
            onChange={(e) => setAdditionalInfo(e.target.value)}
            placeholder="ICU/Ward number, blood bank counter details, or cross-match instructions"
            className="w-full px-3 py-2 border border-neutral-300 rounded-lg text-sm"
          />
        </div>

        <div className="p-4 bg-neutral-50 border border-neutral-200 rounded-lg flex items-start gap-3 text-xs sm:text-sm text-neutral-600">
          <ShieldAlert className="w-5 h-5 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{t('medicalDisclaimerBody')}</span>
        </div>

        {error && (
          <div className="p-3.5 bg-red-50 border border-red-200 rounded-lg text-sm text-red-800 font-medium">
            {error}
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={submitting}
            className="w-full sm:w-auto px-7 py-3.5 bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white text-base font-semibold rounded-lg min-h-[48px]"
          >
            {submitting ? 'Matching & Alerting Donors...' : t('submitRequestBtn')}
          </button>
        </div>
      </form>
    </div>
  );
}
