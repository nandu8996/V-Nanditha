import React, { useState } from 'react';
import { BellRing, CheckCircle2, Clock, MapPin, Search, XCircle } from 'lucide-react';
import type { EmergencyRequestPublic } from '../types';
import { useLanguage } from '../context/LanguageContext';

interface TrackRequestsPageProps {
  requests: EmergencyRequestPublic[];
  onRefresh: () => Promise<void>;
}

export function TrackRequestsPage({ requests, onRefresh }: TrackRequestsPageProps) {
  const { t } = useLanguage();
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'accepted' | 'rejected' | 'completed'>('all');
  const [searchCode, setSearchCode] = useState('');
  const [lookupResult, setLookupResult] = useState<{
    request: EmergencyRequestPublic;
    responses: { id: number; status: string; response_type: string; blood_group: string; area: string; city: string; updated_at: string }[];
  } | null>(null);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [lookupLoading, setLookupLoading] = useState(false);

  const handleTrackSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchCode.trim()) {
      setLookupResult(null);
      setLookupError(null);
      return;
    }
    setLookupLoading(true);
    setLookupError(null);
    try {
      const res = await fetch(`/api/requests/${encodeURIComponent(searchCode.trim().toUpperCase())}`);
      const data = await res.json();
      if (!res.ok) {
        setLookupResult(null);
        setLookupError(data.error || 'Tracking code not found.');
      } else {
        setLookupResult(data);
      }
    } catch {
      setLookupError('Network error looking up tracking code.');
    } finally {
      setLookupLoading(false);
    }
  };

  const filteredRequests = requests.filter((r) => {
    if (statusFilter !== 'all' && r.status !== statusFilter) return false;
    if (searchCode.trim() && !r.trackingCode.toUpperCase().includes(searchCode.trim().toUpperCase())) {
      return false;
    }
    return true;
  });

  const statusTextAndIcon = (status: string) => {
    switch (status) {
      case 'accepted':
        return (
          <span className="inline-flex items-center gap-1.5 text-emerald-700 font-semibold">
            <CheckCircle2 className="w-4 h-4" /> {t('statusAccepted')}
          </span>
        );
      case 'completed':
        return (
          <span className="inline-flex items-center gap-1.5 text-neutral-900 font-semibold">
            <CheckCircle2 className="w-4 h-4 text-emerald-700" /> {t('statusCompleted')}
          </span>
        );
      case 'rejected':
        return (
          <span className="inline-flex items-center gap-1.5 text-red-700 font-semibold">
            <XCircle className="w-4 h-4" /> {t('statusRejected')}
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1.5 text-amber-700 font-semibold">
            <Clock className="w-4 h-4" /> {t('statusPending')}
          </span>
        );
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-neutral-900">{t('trackTitle')}</h1>
          <p className="mt-1.5 text-sm sm:text-base text-neutral-600">{t('trackSubtitle')}</p>
        </div>

        <button
          type="button"
          onClick={() => void onRefresh()}
          className="px-4 py-2 bg-white border border-neutral-300 hover:bg-neutral-50 rounded-lg text-sm font-medium text-neutral-700 min-h-[40px]"
        >
          Refresh Status
        </button>
      </div>

      {/* Lookup & Filter Bar */}
      <div className="bg-white border border-neutral-200 rounded-xl p-5 space-y-4">
        <form onSubmit={handleTrackSubmit} className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            value={searchCode}
            onChange={(e) => setSearchCode(e.target.value)}
            placeholder={t('enterTrackingPlaceholder')}
            className="flex-1 min-h-[44px] px-4 py-2 bg-neutral-50 border border-neutral-300 rounded-lg text-sm font-mono uppercase focus:outline-none focus:bg-white focus:border-red-600"
          />
          <button
            type="submit"
            disabled={lookupLoading}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-red-600 hover:bg-red-700 text-white text-sm font-semibold rounded-lg min-h-[44px] whitespace-nowrap"
          >
            <Search className="w-4 h-4" />
            <span>{lookupLoading ? 'Checking...' : t('trackBtn')}</span>
          </button>
        </form>

        <div className="flex flex-wrap items-center gap-1.5 p-1 bg-neutral-100 rounded-lg w-fit">
          {(['all', 'pending', 'accepted', 'rejected', 'completed'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setStatusFilter(tab)}
              className={`px-3.5 py-1.5 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
                statusFilter === tab
                  ? 'bg-white text-neutral-900 shadow-sm'
                  : 'text-neutral-600 hover:text-neutral-900'
              }`}
            >
              {tab === 'all'
                ? t('filterAll')
                : tab === 'pending'
                ? t('statusPending')
                : tab === 'accepted'
                ? t('statusAccepted')
                : tab === 'rejected'
                ? t('statusRejected')
                : t('statusCompleted')}
            </button>
          ))}
        </div>
      </div>

      {lookupError && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-sm text-red-800">
          {lookupError}
        </div>
      )}

      {lookupResult && (
        <div className="bg-white border border-neutral-300 rounded-xl p-6 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-xs font-mono text-neutral-500">
                {lookupResult.request.trackingCode} · {lookupResult.request.emergencyLevel.toUpperCase()}
              </p>
              <h2 className="text-xl font-bold text-neutral-900 mt-1">
                {lookupResult.request.patientName} — {lookupResult.request.hospitalName}
              </h2>
              <p className="text-sm text-neutral-600 mt-1">
                {lookupResult.request.hospitalArea}, {lookupResult.request.hospitalCity} ·{' '}
                {lookupResult.request.requiredUnits} {t('unitsUnit')} · Required {lookupResult.request.requiredDate}
              </p>
            </div>
            <div className="text-right">
              <div className="inline-block px-3 py-1 bg-red-50 border border-red-200 rounded-lg font-mono font-bold text-red-700">
                {lookupResult.request.requiredBloodGroup}
              </div>
              <div className="mt-2 text-sm">{statusTextAndIcon(lookupResult.request.status)}</div>
            </div>
          </div>

          <div className="pt-4 border-t border-neutral-100">
            <h3 className="text-sm font-semibold text-neutral-900 mb-2">
              Matched Donor Alerts ({lookupResult.responses.length})
            </h3>
            {lookupResult.responses.length === 0 ? (
              <p className="text-sm text-neutral-500">No verified donors matched in initial dispatch.</p>
            ) : (
              <div className="divide-y divide-neutral-100 text-sm">
                {lookupResult.responses.map((resp) => (
                  <div key={resp.id} className="py-2 flex items-center justify-between gap-4">
                    <span className="text-neutral-700">
                      <strong className="font-mono text-red-700">{resp.blood_group}</strong> · {resp.area}, {resp.city}
                    </span>
                    {statusTextAndIcon(resp.status)}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* List of Requests */}
      {filteredRequests.length === 0 ? (
        <div className="bg-white border border-neutral-200 rounded-xl p-8 text-center text-neutral-600">
          {t('noActiveRequests')}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {filteredRequests.map((r) => (
            <article key={r.id} className="bg-white border border-neutral-200 rounded-xl p-5 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-mono text-neutral-500">
                    {r.trackingCode} · {r.emergencyLevel.toUpperCase()}
                  </p>
                  <h2 className="text-lg font-bold text-neutral-900 mt-1">{r.hospitalName}</h2>
                  <p className="text-sm text-neutral-600">Patient: {r.patientName}</p>
                </div>
                <div className="px-3 py-1.5 bg-red-50 border border-red-200 rounded-lg font-mono font-bold text-red-700 shrink-0">
                  {r.requiredBloodGroup}
                </div>
              </div>

              <div className="text-sm text-neutral-600 space-y-1">
                <p className="flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-neutral-400 shrink-0" />
                  <span>
                    {r.hospitalArea}, {r.hospitalCity}, {r.hospitalState}
                  </span>
                </p>
                <p className="text-xs font-mono text-neutral-500 tabular-nums">
                  {r.requiredUnits} {t('unitsUnit')} · {r.requiredDate} · Contact: {r.maskedContact}
                </p>
              </div>

              <div className="pt-3 border-t border-neutral-100 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="text-sm">{statusTextAndIcon(r.status)}</div>
                <div className="flex items-center gap-3 text-neutral-600 font-mono tabular-nums">
                  <span className="inline-flex items-center gap-1">
                    <BellRing className="w-3.5 h-3.5 text-neutral-400" />
                    {r.alertedCount ?? 0} {t('alertedDonors')}
                  </span>
                  <span>
                    {r.acceptedCount ?? 0} {t('acceptedDonors')}
                  </span>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
