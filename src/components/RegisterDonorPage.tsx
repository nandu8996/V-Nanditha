import React, { useMemo, useState } from 'react';
import { CheckCircle2, Info, ShieldAlert } from 'lucide-react';
import type { AppPage, BloodGroup, LocationItem } from '../types';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import { BLOOD_GROUPS } from '../utils/compatibility';
import { LocationFields } from './LocationFields';

interface RegisterDonorPageProps {
  locations: LocationItem[];
  onRegistered: () => void;
  onNavigate: (page: AppPage) => void;
}

export function RegisterDonorPage({
  locations,
  onRegistered,
  onNavigate,
}: RegisterDonorPageProps) {
  const { t } = useLanguage();
  const { user, userToken, setUserSession } = useAuth();

  const [fullName, setFullName] = useState(user?.fullName ?? '');
  const [age, setAge] = useState('');
  const [gender, setGender] = useState('');
  const [bloodGroup, setBloodGroup] = useState<BloodGroup>('O+');
  const [mobileNumber, setMobileNumber] = useState(user?.phone ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [stateVal, setStateVal] = useState('Karnataka');
  const [districtVal, setDistrictVal] = useState('Bengaluru Urban');
  const [cityVal, setCityVal] = useState('Bengaluru');
  const [areaVal, setAreaVal] = useState('');
  const [lastDonationDate, setLastDonationDate] = useState('');
  const [isAvailable, setIsAvailable] = useState(true);
  const [consentToContact, setConsentToContact] = useState(false);
  const [notifyEmergency, setNotifyEmergency] = useState(true);
  const [accountPassword, setAccountPassword] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successInfo, setSuccessInfo] = useState<{ eligible: boolean; reason: string | null } | null>(null);

  const eligibilityPreview = useMemo(() => {
    const parsedAge = Number(age);
    if (age && (!Number.isFinite(parsedAge) || parsedAge < 18 || parsedAge > 65)) {
      return 'Donors must be between 18 and 65 years old.';
    }
    if (lastDonationDate) {
      const d = new Date(lastDonationDate);
      const diffDays = Math.floor((Date.now() - d.getTime()) / (1000 * 60 * 60 * 24));
      if (diffDays < 0) return 'Last donation date cannot be in the future.';
      if (diffDays < 90) {
        return `Note: ${90 - diffDays} days remain in the mandatory 90-day waiting window before you appear as eligible.`;
      }
    }
    return null;
  }, [age, lastDonationDate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (userToken) {
        headers.Authorization = `Bearer ${userToken}`;
      }

      const res = await fetch('/api/donors/register', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          fullName,
          age: Number(age),
          gender,
          bloodGroup,
          mobileNumber,
          email,
          state: stateVal,
          district: districtVal,
          city: cityVal,
          area: areaVal,
          lastDonationDate,
          isAvailable,
          consentToContact,
          notifyEmergency,
          accountPassword: !userToken && accountPassword ? accountPassword : undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not complete registration.');
      } else {
        if (data.token && data.user) {
          setUserSession(data.token, data.user, null);
        }
        setSuccessInfo({
          eligible: data.eligibility?.eligible ?? true,
          reason: data.eligibility?.reason ?? null,
        });
        onRegistered();
      }
    } catch {
      setError('Network error while submitting registration.');
    } finally {
      setSubmitting(false);
    }
  };

  if (successInfo) {
    return (
      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-12">
        <div className="bg-white border border-neutral-200 rounded-xl p-8 space-y-5">
          <div className="flex items-center gap-3 text-emerald-700">
            <CheckCircle2 className="w-8 h-8 shrink-0" />
            <h1 className="text-2xl font-bold text-neutral-900">{t('registerSuccessTitle')}</h1>
          </div>
          <p className="text-base text-neutral-700 leading-relaxed">{t('registerSuccessBody')}</p>
          {!successInfo.eligible && successInfo.reason && (
            <div className="p-4 bg-amber-50 border border-amber-200 rounded-lg text-sm text-amber-900">
              {successInfo.reason}
            </div>
          )}
          <div className="flex flex-wrap gap-3 pt-2">
            <button
              type="button"
              onClick={() => onNavigate('portal')}
              className="px-5 py-3 bg-red-600 hover:bg-red-700 text-white text-sm font-semibold rounded-lg min-h-[44px]"
            >
              {t('navMyPortal')}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('home')}
              className="px-5 py-3 bg-neutral-100 hover:bg-neutral-200 text-neutral-900 text-sm font-semibold rounded-lg min-h-[44px]"
            >
              {t('navHome')}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-neutral-900">{t('registerTitle')}</h1>
        <p className="mt-2 text-sm sm:text-base text-neutral-600 max-w-2xl">{t('registerSubtitle')}</p>
      </div>

      <form onSubmit={handleSubmit} className="bg-white border border-neutral-200 rounded-xl p-6 sm:p-8 space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div className="sm:col-span-2 lg:col-span-1">
            <label htmlFor="donor-fullname" className="block text-sm font-medium text-neutral-700 mb-1.5">
              {t('fullNameLabel')} <span className="text-red-600">*</span>
            </label>
            <input
              id="donor-fullname"
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 border border-neutral-300 rounded-lg text-sm focus:outline-none focus:border-red-600 focus:ring-2 focus:ring-red-600/20"
            />
          </div>

          <div>
            <label htmlFor="donor-age" className="block text-sm font-medium text-neutral-700 mb-1.5">
              {t('ageLabel')} <span className="text-red-600">*</span>
            </label>
            <input
              id="donor-age"
              type="number"
              min={18}
              max={65}
              required
              value={age}
              onChange={(e) => setAge(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 border border-neutral-300 rounded-lg text-sm tabular-nums focus:outline-none focus:border-red-600 focus:ring-2 focus:ring-red-600/20"
            />
          </div>

          <div>
            <label htmlFor="donor-gender" className="block text-sm font-medium text-neutral-700 mb-1.5">
              {t('genderLabel')}
            </label>
            <select
              id="donor-gender"
              value={gender}
              onChange={(e) => setGender(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 bg-white border border-neutral-300 rounded-lg text-sm focus:outline-none focus:border-red-600 focus:ring-2 focus:ring-red-600/20"
            >
              <option value="">{t('genderPreferNot')}</option>
              <option value="Female">{t('genderFemale')}</option>
              <option value="Male">{t('genderMale')}</option>
              <option value="Other">{t('genderOther')}</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <label htmlFor="donor-blood-group" className="block text-sm font-medium text-neutral-700 mb-1.5">
              {t('bloodGroupLabel')} <span className="text-red-600">*</span>
            </label>
            <select
              id="donor-blood-group"
              required
              value={bloodGroup}
              onChange={(e) => setBloodGroup(e.target.value as BloodGroup)}
              className="w-full min-h-[44px] px-3 py-2 bg-white border border-neutral-300 rounded-lg text-sm font-mono font-bold text-red-700 focus:outline-none focus:border-red-600 focus:ring-2 focus:ring-red-600/20"
            >
              {BLOOD_GROUPS.map((bg) => (
                <option key={bg} value={bg}>
                  {bg}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="donor-mobile" className="block text-sm font-medium text-neutral-700 mb-1.5">
              {t('mobileLabel')} <span className="text-red-600">*</span>
            </label>
            <input
              id="donor-mobile"
              type="tel"
              required
              value={mobileNumber}
              onChange={(e) => setMobileNumber(e.target.value)}
              placeholder="e.g. 9876543210"
              className="w-full min-h-[44px] px-3 py-2 border border-neutral-300 rounded-lg text-sm focus:outline-none focus:border-red-600 focus:ring-2 focus:ring-red-600/20"
            />
          </div>

          <div>
            <label htmlFor="donor-email" className="block text-sm font-medium text-neutral-700 mb-1.5">
              {t('emailLabel')} <span className="text-red-600">*</span>
            </label>
            <input
              id="donor-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 border border-neutral-300 rounded-lg text-sm focus:outline-none focus:border-red-600 focus:ring-2 focus:ring-red-600/20"
            />
          </div>
        </div>

        <div className="pt-2 border-t border-neutral-100">
          <LocationFields
            locations={locations}
            stateValue={stateVal}
            districtValue={districtVal}
            cityValue={cityVal}
            areaValue={areaVal}
            required
            idPrefix="reg"
            onChange={(next) => {
              setStateVal(next.state);
              setDistrictVal(next.district);
              setCityVal(next.city);
              setAreaVal(next.area);
            }}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-neutral-100">
          <div>
            <label htmlFor="donor-last-date" className="block text-sm font-medium text-neutral-700 mb-1.5">
              {t('lastDonationLabel')}
            </label>
            <input
              id="donor-last-date"
              type="date"
              max={new Date().toISOString().slice(0, 10)}
              value={lastDonationDate}
              onChange={(e) => setLastDonationDate(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 border border-neutral-300 rounded-lg text-sm focus:outline-none focus:border-red-600 focus:ring-2 focus:ring-red-600/20"
            />
          </div>

          <div>
            <span className="block text-sm font-medium text-neutral-700 mb-1.5">
              {t('availabilityLabel')}
            </span>
            <div className="flex items-center gap-2 p-1 bg-neutral-100 rounded-lg min-h-[44px]">
              <button
                type="button"
                onClick={() => setIsAvailable(true)}
                className={`flex-1 py-2 px-3 rounded-md text-sm font-medium transition-colors ${
                  isAvailable ? 'bg-white text-neutral-900 shadow-sm' : 'text-neutral-600'
                }`}
              >
                {t('availableNow')}
              </button>
              <button
                type="button"
                onClick={() => setIsAvailable(false)}
                className={`flex-1 py-2 px-3 rounded-md text-sm font-medium transition-colors ${
                  !isAvailable ? 'bg-white text-neutral-900 shadow-sm' : 'text-neutral-600'
                }`}
              >
                {t('unavailableNow')}
              </button>
            </div>
          </div>
        </div>

        {eligibilityPreview && (
          <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-lg flex items-start gap-2.5 text-sm text-amber-900">
            <Info className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{eligibilityPreview}</span>
          </div>
        )}

        {!userToken && (
          <div className="p-4 bg-neutral-50 border border-neutral-200 rounded-lg space-y-2">
            <label htmlFor="donor-account-pw" className="block text-sm font-semibold text-neutral-900">
              {t('createLoginPrompt')}
            </label>
            <input
              id="donor-account-pw"
              type="password"
              minLength={6}
              value={accountPassword}
              onChange={(e) => setAccountPassword(e.target.value)}
              placeholder={t('passwordLabel')}
              className="w-full sm:max-w-sm min-h-[44px] px-3 py-2 bg-white border border-neutral-300 rounded-lg text-sm"
            />
          </div>
        )}

        <div className="space-y-3 pt-2 border-t border-neutral-100">
          <label className="flex items-start gap-3 cursor-pointer text-sm text-neutral-800">
            <input
              type="checkbox"
              required
              checked={consentToContact}
              onChange={(e) => setConsentToContact(e.target.checked)}
              className="mt-0.5 w-4 h-4 accent-red-600 rounded shrink-0"
            />
            <span>
              {t('consentContactLabel')} <span className="text-red-600">*</span>
            </span>
          </label>

          <label className="flex items-start gap-3 cursor-pointer text-sm text-neutral-700">
            <input
              type="checkbox"
              checked={notifyEmergency}
              onChange={(e) => setNotifyEmergency(e.target.checked)}
              className="mt-0.5 w-4 h-4 accent-red-600 rounded shrink-0"
            />
            <span>{t('notifyEmergencyLabel')}</span>
          </label>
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
            {submitting ? 'Submitting...' : t('submitDonorBtn')}
          </button>
        </div>
      </form>
    </div>
  );
}
