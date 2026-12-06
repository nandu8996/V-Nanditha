import React, { useCallback, useEffect, useState } from 'react';
import {
  BellRing,
  CheckCircle2,
  LogOut,
  ShieldCheck,
  Trash2,
  UserCheck,
  XCircle,
} from 'lucide-react';
import type { AdminDonorRow, AdminRequestRow, LocationItem } from '../types';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import { LocationFields } from './LocationFields';

interface PortalPageProps {
  locations: LocationItem[];
  onDataChanged: () => void;
}

export function PortalPage({ locations, onDataChanged }: PortalPageProps) {
  const { t } = useLanguage();
  const {
    userToken,
    adminToken,
    user,
    donorProfile,
    alerts,
    setUserSession,
    setAdminSession,
    clearUserSession,
    clearAdminSession,
    refreshMe,
  } = useAuth();

  const [portalMode, setPortalMode] = useState<'user' | 'admin'>('user');

  // User Auth Form State
  const [authTab, setAuthTab] = useState<'login' | 'signup'>('login');
  const [authFullName, setAuthFullName] = useState('');
  const [authEmail, setAuthEmail] = useState('');
  const [authPhone, setAuthPhone] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  // Donor Profile Update State
  const [editAvailable, setEditAvailable] = useState(donorProfile?.isAvailable ?? true);
  const [editMobile, setEditMobile] = useState(donorProfile?.mobileNumber ?? '');
  const [editLastDate, setEditLastDate] = useState(donorProfile?.lastDonationDate ?? '');
  const [editNotify, setEditNotify] = useState(donorProfile?.notifyEmergency ?? true);
  const [editConsent, setEditConsent] = useState(donorProfile?.consentToContact ?? true);
  const [editState, setEditState] = useState(donorProfile?.state ?? 'Karnataka');
  const [editDistrict, setEditDistrict] = useState(donorProfile?.district ?? '');
  const [editCity, setEditCity] = useState(donorProfile?.city ?? '');
  const [editArea, setEditArea] = useState(donorProfile?.area ?? '');
  const [profileMsg, setProfileMsg] = useState<string | null>(null);

  useEffect(() => {
    if (donorProfile) {
      setEditAvailable(donorProfile.isAvailable);
      setEditMobile(donorProfile.mobileNumber);
      setEditLastDate(donorProfile.lastDonationDate ?? '');
      setEditNotify(donorProfile.notifyEmergency);
      setEditConsent(donorProfile.consentToContact);
      setEditState(donorProfile.state);
      setEditDistrict(donorProfile.district);
      setEditCity(donorProfile.city);
      setEditArea(donorProfile.area);
    }
  }, [donorProfile]);

  // Admin State
  const [adminConfigured, setAdminConfigured] = useState<boolean | null>(null);
  const [adminPasscode, setAdminPasscode] = useState('');
  const [adminAuthError, setAdminAuthError] = useState<string | null>(null);
  const [adminTab, setAdminTab] = useState<'donors' | 'requests'>('donors');
  const [adminDonors, setAdminDonors] = useState<AdminDonorRow[]>([]);
  const [adminRequests, setAdminRequests] = useState<AdminRequestRow[]>([]);
  const [adminLoading, setAdminLoading] = useState(false);

  const loadAdminStatus = useCallback(async () => {
    const res = await fetch('/api/admin/status');
    if (res.ok) {
      const data = await res.json();
      setAdminConfigured(Boolean(data.configured));
    }
  }, []);

  const loadAdminData = useCallback(async () => {
    if (!adminToken) return;
    setAdminLoading(true);
    try {
      const [donRes, reqRes] = await Promise.all([
        fetch('/api/admin/donors', { headers: { Authorization: `Bearer ${adminToken}` } }),
        fetch('/api/admin/requests', { headers: { Authorization: `Bearer ${adminToken}` } }),
      ]);
      if (donRes.ok) {
        const d = await donRes.json();
        setAdminDonors(d.donors ?? []);
      }
      if (reqRes.ok) {
        const r = await reqRes.json();
        setAdminRequests(r.requests ?? []);
      }
    } finally {
      setAdminLoading(false);
    }
  }, [adminToken]);

  useEffect(() => {
    if (portalMode === 'admin') {
      void loadAdminStatus();
      if (adminToken) {
        void loadAdminData();
      }
    }
  }, [portalMode, adminToken, loadAdminStatus, loadAdminData]);

  const handleUserAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthLoading(true);
    try {
      const endpoint = authTab === 'login' ? '/api/auth/login' : '/api/auth/register';
      const body =
        authTab === 'login'
          ? { email: authEmail, password: authPassword }
          : { fullName: authFullName, email: authEmail, phone: authPhone, password: authPassword };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data.error || 'Authentication failed.');
      } else {
        setUserSession(data.token, data.user, data.donorProfile ?? null);
        setAuthPassword('');
      }
    } catch {
      setAuthError('Network error during authentication.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSaveDonorProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userToken) return;
    setProfileMsg(null);
    const res = await fetch('/api/donors/me', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${userToken}`,
      },
      body: JSON.stringify({
        isAvailable: editAvailable,
        mobileNumber: editMobile,
        lastDonationDate: editLastDate || null,
        notifyEmergency: editNotify,
        consentToContact: editConsent,
        state: editState,
        district: editDistrict,
        city: editCity,
        area: editArea,
      }),
    });
    if (res.ok) {
      setProfileMsg('Profile and availability updated.');
      await refreshMe();
      onDataChanged();
    } else {
      const d = await res.json();
      setProfileMsg(d.error || 'Failed to update profile.');
    }
  };

  const handleRespondAlert = async (alertId: number, status: 'accepted' | 'rejected' | 'completed') => {
    if (!userToken) return;
    const res = await fetch(`/api/alerts/${alertId}/respond`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${userToken}`,
      },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      await refreshMe();
      onDataChanged();
    }
  };

  const handleAdminSetupOrLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdminAuthError(null);
    const endpoint = adminConfigured ? '/api/admin/login' : '/api/admin/setup';
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ passcode: adminPasscode }),
    });
    const data = await res.json();
    if (!res.ok) {
      setAdminAuthError(data.error || 'Could not authenticate administrator.');
    } else {
      setAdminSession(data.token);
      setAdminPasscode('');
      setAdminConfigured(true);
    }
  };

  const handleVerifyDonor = async (id: number, isVerified: boolean) => {
    if (!adminToken) return;
    const res = await fetch(`/api/admin/donors/${id}/verify`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ isVerified }),
    });
    if (res.ok) {
      await loadAdminData();
      onDataChanged();
    }
  };

  const handleDeleteDonor = async (id: number) => {
    if (!adminToken) return;
    const res = await fetch(`/api/admin/donors/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    if (res.ok) {
      await loadAdminData();
      onDataChanged();
    }
  };

  const handleUpdateRequestStatus = async (
    id: number,
    status: 'pending' | 'accepted' | 'rejected' | 'completed'
  ) => {
    if (!adminToken) return;
    const res = await fetch(`/api/admin/requests/${id}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      await loadAdminData();
      onDataChanged();
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl sm:text-3xl font-bold text-neutral-900">{t('portalTitle')}</h1>

        <div className="inline-flex p-1 bg-neutral-100 border border-neutral-200 rounded-lg">
          <button
            type="button"
            onClick={() => setPortalMode('user')}
            className={`px-4 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
              portalMode === 'user' ? 'bg-white text-neutral-900 shadow-sm' : 'text-neutral-600'
            }`}
          >
            {t('userTab')}
          </button>
          <button
            type="button"
            onClick={() => setPortalMode('admin')}
            className={`px-4 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
              portalMode === 'admin' ? 'bg-white text-neutral-900 shadow-sm' : 'text-neutral-600'
            }`}
          >
            {t('adminTab')}
          </button>
        </div>
      </div>

      {/* USER & DONOR PORTAL */}
      {portalMode === 'user' && (
        <>
          {!userToken || !user ? (
            <div className="max-w-lg mx-auto bg-white border border-neutral-200 rounded-xl p-6 sm:p-8 space-y-6">
              <div className="flex gap-1 p-1 bg-neutral-100 rounded-lg">
                <button
                  type="button"
                  onClick={() => {
                    setAuthTab('login');
                    setAuthError(null);
                  }}
                  className={`flex-1 py-2 text-sm font-medium rounded-md ${
                    authTab === 'login' ? 'bg-white text-neutral-900 shadow-sm' : 'text-neutral-600'
                  }`}
                >
                  {t('signInBtn')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthTab('signup');
                    setAuthError(null);
                  }}
                  className={`flex-1 py-2 text-sm font-medium rounded-md ${
                    authTab === 'signup' ? 'bg-white text-neutral-900 shadow-sm' : 'text-neutral-600'
                  }`}
                >
                  {t('signUpBtn')}
                </button>
              </div>

              <h2 className="text-xl font-bold text-neutral-900">
                {authTab === 'login' ? t('signInHeading') : t('createAccountHeading')}
              </h2>

              <form onSubmit={handleUserAuthSubmit} className="space-y-4">
                {authTab === 'signup' && (
                  <>
                    <div>
                      <label htmlFor="auth-fullname" className="block text-sm font-medium text-neutral-700 mb-1">
                        {t('fullNameLabel')}
                      </label>
                      <input
                        id="auth-fullname"
                        type="text"
                        required
                        value={authFullName}
                        onChange={(e) => setAuthFullName(e.target.value)}
                        className="w-full min-h-[44px] px-3 py-2 border border-neutral-300 rounded-lg text-sm"
                      />
                    </div>
                    <div>
                      <label htmlFor="auth-phone" className="block text-sm font-medium text-neutral-700 mb-1">
                        {t('mobileLabel')}
                      </label>
                      <input
                        id="auth-phone"
                        type="tel"
                        required
                        value={authPhone}
                        onChange={(e) => setAuthPhone(e.target.value)}
                        className="w-full min-h-[44px] px-3 py-2 border border-neutral-300 rounded-lg text-sm"
                      />
                    </div>
                  </>
                )}

                <div>
                  <label htmlFor="auth-email" className="block text-sm font-medium text-neutral-700 mb-1">
                    {t('emailLabel')}
                  </label>
                  <input
                    id="auth-email"
                    type="email"
                    required
                    value={authEmail}
                    onChange={(e) => setAuthEmail(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 border border-neutral-300 rounded-lg text-sm"
                  />
                </div>

                <div>
                  <label htmlFor="auth-password" className="block text-sm font-medium text-neutral-700 mb-1">
                    {t('passwordLabel')}
                  </label>
                  <input
                    id="auth-password"
                    type="password"
                    required
                    minLength={6}
                    value={authPassword}
                    onChange={(e) => setAuthPassword(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 border border-neutral-300 rounded-lg text-sm"
                  />
                </div>

                {authError && (
                  <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                    {authError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={authLoading}
                  className="w-full py-3 bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white text-sm font-semibold rounded-lg min-h-[44px]"
                >
                  {authLoading ? 'Please wait...' : authTab === 'login' ? t('signInBtn') : t('signUpBtn')}
                </button>
              </form>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="bg-white border border-neutral-200 rounded-xl p-6 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="text-xl font-bold text-neutral-900">{user.fullName}</h2>
                  <p className="text-sm text-neutral-600">
                    {user.email} · {user.phone}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={clearUserSession}
                  className="inline-flex items-center gap-2 px-4 py-2 border border-neutral-300 hover:bg-neutral-50 rounded-lg text-sm font-medium text-neutral-700 min-h-[40px]"
                >
                  <LogOut className="w-4 h-4" />
                  <span>{t('signOutBtn')}</span>
                </button>
              </div>

              {donorProfile ? (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                  <form
                    onSubmit={handleSaveDonorProfile}
                    className="lg:col-span-6 bg-white border border-neutral-200 rounded-xl p-6 space-y-5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h3 className="text-lg font-bold text-neutral-900">{t('myProfileHeading')}</h3>
                        <p className="text-xs text-neutral-500 mt-1">
                          {donorProfile.isVerified
                            ? 'Verified Donor Account'
                            : 'Pending Administrator Verification'}
                        </p>
                      </div>
                      <div className="px-3 py-1 bg-red-50 border border-red-200 rounded-lg font-mono font-bold text-red-700">
                        {donorProfile.bloodGroup}
                      </div>
                    </div>

                    <div>
                      <span className="block text-sm font-medium text-neutral-700 mb-1.5">
                        {t('availabilityLabel')}
                      </span>
                      <div className="flex items-center gap-2 p-1 bg-neutral-100 rounded-lg">
                        <button
                          type="button"
                          onClick={() => setEditAvailable(true)}
                          className={`flex-1 py-2 px-3 rounded-md text-sm font-medium ${
                            editAvailable ? 'bg-white text-neutral-900 shadow-sm' : 'text-neutral-600'
                          }`}
                        >
                          {t('availableNow')}
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditAvailable(false)}
                          className={`flex-1 py-2 px-3 rounded-md text-sm font-medium ${
                            !editAvailable ? 'bg-white text-neutral-900 shadow-sm' : 'text-neutral-600'
                          }`}
                        >
                          {t('unavailableNow')}
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label htmlFor="edit-mobile" className="block text-sm font-medium text-neutral-700 mb-1">
                          {t('mobileLabel')}
                        </label>
                        <input
                          id="edit-mobile"
                          type="tel"
                          value={editMobile}
                          onChange={(e) => setEditMobile(e.target.value)}
                          className="w-full min-h-[44px] px-3 py-2 border border-neutral-300 rounded-lg text-sm"
                        />
                      </div>
                      <div>
                        <label htmlFor="edit-last-date" className="block text-sm font-medium text-neutral-700 mb-1">
                          {t('lastDonationLabel')}
                        </label>
                        <input
                          id="edit-last-date"
                          type="date"
                          value={editLastDate}
                          onChange={(e) => setEditLastDate(e.target.value)}
                          className="w-full min-h-[44px] px-3 py-2 border border-neutral-300 rounded-lg text-sm"
                        />
                      </div>
                    </div>

                    <LocationFields
                      locations={locations}
                      stateValue={editState}
                      districtValue={editDistrict}
                      cityValue={editCity}
                      areaValue={editArea}
                      idPrefix="edit"
                      onChange={(next) => {
                        setEditState(next.state);
                        setEditDistrict(next.district);
                        setEditCity(next.city);
                        setEditArea(next.area);
                      }}
                    />

                    <div className="space-y-2.5 text-sm">
                      <label className="flex items-center gap-2.5">
                        <input
                          type="checkbox"
                          checked={editConsent}
                          onChange={(e) => setEditConsent(e.target.checked)}
                          className="w-4 h-4 accent-red-600"
                        />
                        <span>{t('consentContactLabel')}</span>
                      </label>
                      <label className="flex items-center gap-2.5">
                        <input
                          type="checkbox"
                          checked={editNotify}
                          onChange={(e) => setEditNotify(e.target.checked)}
                          className="w-4 h-4 accent-red-600"
                        />
                        <span>{t('notifyEmergencyLabel')}</span>
                      </label>
                    </div>

                    {profileMsg && (
                      <p className="text-sm text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
                        {profileMsg}
                      </p>
                    )}

                    <button
                      type="submit"
                      className="w-full py-3 bg-neutral-900 hover:bg-neutral-800 text-white text-sm font-semibold rounded-lg min-h-[44px]"
                    >
                      {t('saveProfileBtn')}
                    </button>
                  </form>

                  {/* Incoming Emergency Alerts Inbox */}
                  <div className="lg:col-span-6 bg-white border border-neutral-200 rounded-xl p-6 space-y-4">
                    <div className="flex items-center gap-2">
                      <BellRing className="w-5 h-5 text-red-600" />
                      <h3 className="text-lg font-bold text-neutral-900">{t('incomingAlertsHeading')}</h3>
                    </div>

                    {alerts.length === 0 ? (
                      <p className="text-sm text-neutral-500 py-6 text-center border border-dashed border-neutral-200 rounded-lg">
                        {t('noAlertsYet')}
                      </p>
                    ) : (
                      <div className="space-y-3">
                        {alerts.map((al) => (
                          <div key={al.id} className="p-4 border border-neutral-200 rounded-lg space-y-2.5">
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <p className="text-xs font-mono text-neutral-500">
                                  {al.response_type === 'alert'
                                    ? `EMERGENCY ALERT · ${al.tracking_code ?? ''}`
                                    : 'PRIVATE CONTACT REQUEST'}
                                </p>
                                <p className="text-sm font-semibold text-neutral-900 mt-0.5">
                                  {al.hospital_name || al.requester_name}
                                </p>
                              </div>
                              <span className="text-xs font-semibold capitalize text-neutral-700">
                                {al.status}
                              </span>
                            </div>

                            {al.message && <p className="text-sm text-neutral-600">{al.message}</p>}

                            {al.status === 'accepted' && (al.hospital_contact || al.requester_phone) && (
                              <p className="text-sm font-mono text-emerald-800 bg-emerald-50 border border-emerald-200 rounded px-3 py-1.5">
                                Contact Number: {al.hospital_contact || al.requester_phone}
                              </p>
                            )}

                            {al.status === 'pending' && (
                              <div className="flex flex-wrap gap-2 pt-1">
                                <button
                                  type="button"
                                  onClick={() => void handleRespondAlert(al.id, 'accepted')}
                                  className="px-3.5 py-2 bg-red-600 hover:bg-red-700 text-white text-xs font-semibold rounded-lg min-h-[36px]"
                                >
                                  {t('acceptAlertBtn')}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void handleRespondAlert(al.id, 'rejected')}
                                  className="px-3.5 py-2 bg-neutral-100 hover:bg-neutral-200 text-neutral-800 text-xs font-semibold rounded-lg min-h-[36px]"
                                >
                                  {t('rejectAlertBtn')}
                                </button>
                              </div>
                            )}

                            {al.status === 'accepted' && (
                              <button
                                type="button"
                                onClick={() => void handleRespondAlert(al.id, 'completed')}
                                className="px-3.5 py-2 bg-neutral-900 text-white text-xs font-semibold rounded-lg min-h-[36px]"
                              >
                                {t('completeAlertBtn')}
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div className="bg-white border border-neutral-200 rounded-xl p-6 text-sm text-neutral-700">
                  Your user account is active. To appear as a donor and receive emergency alerts, submit the Donor Registration form using this email address ({user.email}).
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* ADMIN DASHBOARD */}
      {portalMode === 'admin' && (
        <>
          {!adminToken ? (
            <div className="max-w-md mx-auto bg-white border border-neutral-200 rounded-xl p-6 sm:p-8 space-y-5">
              <div className="flex items-center gap-2.5 text-red-700">
                <ShieldCheck className="w-6 h-6 shrink-0" />
                <h2 className="text-xl font-bold text-neutral-900">
                  {adminConfigured === false ? t('adminSetupHeading') : t('adminLoginHeading')}
                </h2>
              </div>

              {adminConfigured === false && (
                <p className="text-sm text-neutral-600 leading-relaxed">{t('adminSetupDesc')}</p>
              )}

              <form onSubmit={handleAdminSetupOrLogin} className="space-y-4">
                <div>
                  <label htmlFor="admin-passcode" className="block text-sm font-medium text-neutral-700 mb-1.5">
                    {t('adminPasscodeLabel')}
                  </label>
                  <input
                    id="admin-passcode"
                    type="password"
                    required
                    minLength={6}
                    value={adminPasscode}
                    onChange={(e) => setAdminPasscode(e.target.value)}
                    placeholder="Minimum 6 characters"
                    className="w-full min-h-[44px] px-3 py-2 border border-neutral-300 rounded-lg text-sm"
                  />
                </div>

                {adminAuthError && (
                  <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                    {adminAuthError}
                  </p>
                )}

                <button
                  type="submit"
                  className="w-full py-3 bg-red-600 hover:bg-red-700 text-white text-sm font-semibold rounded-lg min-h-[44px]"
                >
                  {adminConfigured === false ? t('claimAdminBtn') : t('unlockAdminBtn')}
                </button>
              </form>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="bg-white border border-neutral-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
                <div className="inline-flex p-1 bg-neutral-100 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setAdminTab('donors')}
                    className={`px-4 py-2 text-sm font-medium rounded-md ${
                      adminTab === 'donors' ? 'bg-white text-neutral-900 shadow-sm' : 'text-neutral-600'
                    }`}
                  >
                    {t('adminDonorsTab')} ({adminDonors.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setAdminTab('requests')}
                    className={`px-4 py-2 text-sm font-medium rounded-md ${
                      adminTab === 'requests' ? 'bg-white text-neutral-900 shadow-sm' : 'text-neutral-600'
                    }`}
                  >
                    {t('adminRequestsTab')} ({adminRequests.length})
                  </button>
                </div>

                <button
                  type="button"
                  onClick={clearAdminSession}
                  className="inline-flex items-center gap-2 px-4 py-2 border border-neutral-300 hover:bg-neutral-50 rounded-lg text-sm font-medium text-neutral-700 min-h-[40px]"
                >
                  <LogOut className="w-4 h-4" />
                  <span>{t('signOutBtn')}</span>
                </button>
              </div>

              {adminLoading ? (
                <div className="bg-white border border-neutral-200 rounded-xl p-8 text-center text-neutral-500">
                  Loading records...
                </div>
              ) : adminTab === 'donors' ? (
                <div className="bg-white border border-neutral-200 rounded-xl overflow-x-auto">
                  {adminDonors.length === 0 ? (
                    <p className="p-8 text-center text-sm text-neutral-500">No donors registered yet.</p>
                  ) : (
                    <table className="w-full text-left border-collapse text-sm">
                      <thead>
                        <tr className="border-b border-neutral-200 bg-neutral-50 text-neutral-600">
                          <th className="py-3 px-4 font-semibold">Donor</th>
                          <th className="py-3 px-4 font-semibold">Group</th>
                          <th className="py-3 px-4 font-semibold">Location</th>
                          <th className="py-3 px-4 font-semibold">Contact</th>
                          <th className="py-3 px-4 font-semibold">Status</th>
                          <th className="py-3 px-4 font-semibold text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-neutral-100">
                        {adminDonors.map((d) => (
                          <tr key={d.id} className="hover:bg-neutral-50">
                            <td className="py-3 px-4">
                              <p className="font-semibold text-neutral-900">{d.fullName}</p>
                              <p className="text-xs text-neutral-500 tabular-nums">Age {d.age}</p>
                            </td>
                            <td className="py-3 px-4 font-mono font-bold text-red-700">{d.bloodGroup}</td>
                            <td className="py-3 px-4 text-neutral-700">
                              {d.area}, {d.city}
                            </td>
                            <td className="py-3 px-4 text-xs font-mono text-neutral-600">
                              <p>{d.mobileNumber}</p>
                              <p>{d.email}</p>
                            </td>
                            <td className="py-3 px-4 text-xs">
                              <p className={d.isVerified ? 'text-emerald-700 font-semibold' : 'text-amber-700 font-semibold'}>
                                {d.isVerified ? 'Verified' : 'Pending Verification'}
                              </p>
                              <p className="text-neutral-500">
                                {d.isAvailable ? 'Available' : 'Unavailable'} ·{' '}
                                {d.eligibility.eligible ? 'Eligible' : 'Ineligible'}
                              </p>
                            </td>
                            <td className="py-3 px-4 text-right whitespace-nowrap space-x-2">
                              <button
                                type="button"
                                onClick={() => void handleVerifyDonor(d.id, !d.isVerified)}
                                className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold min-h-[34px] ${
                                  d.isVerified
                                    ? 'bg-neutral-100 hover:bg-neutral-200 text-neutral-800'
                                    : 'bg-emerald-700 hover:bg-emerald-800 text-white'
                                }`}
                              >
                                {d.isVerified ? (
                                  <>
                                    <XCircle className="w-3.5 h-3.5" />
                                    <span>{t('unverifyBtn')}</span>
                                  </>
                                ) : (
                                  <>
                                    <UserCheck className="w-3.5 h-3.5" />
                                    <span>{t('verifyBtn')}</span>
                                  </>
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleDeleteDonor(d.id)}
                                className="inline-flex items-center gap-1 px-3 py-1.5 bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 rounded-lg text-xs font-semibold min-h-[34px]"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>{t('removeBtn')}</span>
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              ) : (
                <div className="bg-white border border-neutral-200 rounded-xl overflow-x-auto">
                  {adminRequests.length === 0 ? (
                    <p className="p-8 text-center text-sm text-neutral-500">No emergency requests yet.</p>
                  ) : (
                    <table className="w-full text-left border-collapse text-sm">
                      <thead>
                        <tr className="border-b border-neutral-200 bg-neutral-50 text-neutral-600">
                          <th className="py-3 px-4 font-semibold">Code / Patient</th>
                          <th className="py-3 px-4 font-semibold">Group</th>
                          <th className="py-3 px-4 font-semibold">Hospital</th>
                          <th className="py-3 px-4 font-semibold">Contact</th>
                          <th className="py-3 px-4 font-semibold">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-neutral-100">
                        {adminRequests.map((r) => (
                          <tr key={r.id} className="hover:bg-neutral-50">
                            <td className="py-3 px-4">
                              <p className="font-mono text-xs text-neutral-500">{r.trackingCode}</p>
                              <p className="font-semibold text-neutral-900">{r.patientName}</p>
                            </td>
                            <td className="py-3 px-4 font-mono font-bold text-red-700">
                              {r.requiredBloodGroup} ({r.requiredUnits})
                            </td>
                            <td className="py-3 px-4 text-neutral-700">
                              <p>{r.hospitalName}</p>
                              <p className="text-xs text-neutral-500">
                                {r.hospitalArea}, {r.hospitalCity}
                              </p>
                            </td>
                            <td className="py-3 px-4 font-mono text-xs text-neutral-700">
                              {r.contactNumber}
                            </td>
                            <td className="py-3 px-4">
                              <div className="flex items-center gap-2">
                                <select
                                  aria-label={`Update status for ${r.trackingCode}`}
                                  value={r.status}
                                  onChange={(e) =>
                                    void handleUpdateRequestStatus(
                                      r.id,
                                      e.target.value as 'pending' | 'accepted' | 'rejected' | 'completed'
                                    )
                                  }
                                  className="min-h-[36px] px-2.5 py-1 bg-white border border-neutral-300 rounded-lg text-xs font-medium"
                                >
                                  <option value="pending">{t('statusPending')}</option>
                                  <option value="accepted">{t('statusAccepted')}</option>
                                  <option value="rejected">{t('statusRejected')}</option>
                                  <option value="completed">{t('statusCompleted')}</option>
                                </select>
                                {r.status === 'completed' && (
                                  <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                                )}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
