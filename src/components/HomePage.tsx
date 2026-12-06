import { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Clock,
  HeartHandshake,
  MapPin,
  Search,
  ShieldAlert,
  UserPlus,
} from 'lucide-react';
import type { AppPage, EmergencyRequestPublic, StatsData } from '../types';
import { useLanguage } from '../context/LanguageContext';
import { BLOOD_GROUPS, COMPATIBLE_DONORS_MAP } from '../utils/compatibility';
import { MedicalCrossHeroFallback, RadiusExpansionGraphic } from './MedicalIllustrationSvg';

interface HomePageProps {
  stats: StatsData | null;
  statsLoading: boolean;
  recentRequests: EmergencyRequestPublic[];
  onNavigate: (page: AppPage) => void;
}

export function HomePage({
  stats,
  statsLoading,
  recentRequests,
  onNavigate,
}: HomePageProps) {
  const { t } = useLanguage();
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const activeRequests = recentRequests.filter(
    (r) => r.status === 'pending' || r.status === 'accepted'
  );

  return (
    <div className="space-y-12 pb-16">
      {/* 1. Split Hero Section */}
      <section className="bg-white border-b border-neutral-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 lg:py-14">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
            <div className="lg:col-span-7 flex flex-col justify-center">
              <h1
                className="font-display font-extrabold text-neutral-900 tracking-tight leading-[1.1] max-w-2xl"
                style={{ fontSize: 'clamp(2.25rem, 4vw, 3.5rem)', textWrap: 'balance' }}
              >
                {t('heroTitle')}
              </h1>
              <p className="mt-4 text-base sm:text-lg text-neutral-600 leading-relaxed max-w-xl">
                {t('heroSubtitle')}
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-3.5">
                <button
                  type="button"
                  onClick={() => onNavigate('find')}
                  className="inline-flex items-center justify-center gap-2.5 px-6 py-3.5 text-base font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg transition-colors min-h-[48px] whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600"
                >
                  <Search className="w-5 h-5 shrink-0" aria-hidden="true" />
                  <span>{t('btnFindDonor')}</span>
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate('register')}
                  className="inline-flex items-center justify-center gap-2.5 px-6 py-3.5 text-base font-semibold text-neutral-900 bg-neutral-100 hover:bg-neutral-200 border border-neutral-300 rounded-lg transition-colors min-h-[48px] whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900"
                >
                  <UserPlus className="w-5 h-5 text-red-600 shrink-0" aria-hidden="true" />
                  <span>{t('btnBecomeDonor')}</span>
                </button>
              </div>

              <div className="mt-5">
                <button
                  type="button"
                  onClick={() => onNavigate('emergency')}
                  className="inline-flex items-center gap-2 text-sm font-semibold text-red-700 hover:text-red-800 underline underline-offset-4 min-h-[40px]"
                >
                  <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{t('btnEmergencyRequest')}</span>
                  <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="h-full min-h-[260px] rounded-xl overflow-hidden border border-neutral-200 bg-neutral-100">
                {heroImgFailed ? (
                  <MedicalCrossHeroFallback />
                ) : (
                  <img
                    src="/src/assets/images/hero_blood_care_1796540404017.jpg"
                    alt="Medical nurse caring for a smiling voluntary blood donor in a bright clinical donation center"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgFailed(true)}
                    className="w-full h-full object-cover"
                  />
                )}
              </div>
            </div>
          </div>

          {/* 2. Live Database Statistics Strip (Actual DB values only) */}
          <div className="mt-10 pt-8 border-t border-neutral-200">
            <div className="flex flex-wrap items-baseline justify-between gap-2 mb-5">
              <h2 className="text-lg font-bold text-neutral-900">{t('statsHeading')}</h2>
              <p className="text-sm text-neutral-500">{t('statsSubheading')}</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="p-5 bg-neutral-50 border border-neutral-200 rounded-xl">
                <p className="text-sm font-medium text-neutral-600">{t('statRegisteredDonors')}</p>
                <p className="mt-2 text-3xl font-bold text-neutral-900 tabular-nums font-mono">
                  {statsLoading ? '—' : stats?.totalRegisteredDonors ?? 0}
                </p>
              </div>

              <div className="p-5 bg-neutral-50 border border-neutral-200 rounded-xl">
                <p className="text-sm font-medium text-neutral-600">{t('statVerifiedEligible')}</p>
                <p className="mt-2 text-3xl font-bold text-red-700 tabular-nums font-mono">
                  {statsLoading ? '—' : stats?.verifiedEligibleDonors ?? 0}
                </p>
              </div>

              <div className="p-5 bg-neutral-50 border border-neutral-200 rounded-xl">
                <p className="text-sm font-medium text-neutral-600">{t('statCompletedRequests')}</p>
                <p className="mt-2 text-3xl font-bold text-neutral-900 tabular-nums font-mono">
                  {statsLoading ? '—' : stats?.completedRequests ?? 0}
                </p>
              </div>

              <div className="p-5 bg-neutral-50 border border-neutral-200 rounded-xl">
                <p className="text-sm font-medium text-neutral-600">{t('statBloodGroupsAvailable')}</p>
                {statsLoading ? (
                  <p className="mt-2 text-3xl font-bold text-neutral-900 font-mono">—</p>
                ) : stats && stats.availableBloodGroups.length > 0 ? (
                  <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-sm font-semibold text-neutral-900 font-mono tabular-nums">
                    {stats.availableBloodGroups.map((bg) => (
                      <span key={bg.bloodGroup}>
                        <span className="text-red-700">{bg.bloodGroup}</span> ({bg.count})
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="mt-2 text-sm text-neutral-500">{t('noBloodGroupsYet')}</p>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Active Emergency Blood Requests Section (Live DB records) */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
          <div>
            <h2 className="text-2xl font-bold text-neutral-900">{t('activeRequestsTitle')}</h2>
            <p className="text-sm text-neutral-600 mt-1">{t('activeRequestsSubtitle')}</p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('track')}
            className="text-sm font-semibold text-red-700 hover:text-red-800 inline-flex items-center gap-1.5 min-h-[40px]"
          >
            <span>{t('viewAllRequests')}</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {activeRequests.length === 0 ? (
          <div className="bg-white border border-neutral-200 rounded-xl p-8 text-center">
            <HeartHandshake className="w-10 h-10 text-neutral-400 mx-auto mb-3" aria-hidden="true" />
            <p className="text-base font-medium text-neutral-800">{t('noActiveRequests')}</p>
            <button
              type="button"
              onClick={() => onNavigate('emergency')}
              className="mt-4 inline-flex items-center justify-center px-5 py-2.5 text-sm font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg transition-colors min-h-[44px]"
            >
              {t('createFirstRequest')}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {activeRequests.slice(0, 6).map((req) => (
              <article
                key={req.id}
                className="bg-white border border-neutral-200 rounded-xl p-5 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs font-mono text-neutral-500">
                        {req.trackingCode} · {req.emergencyLevel.toUpperCase()}
                      </p>
                      <h3 className="mt-1 text-lg font-bold text-neutral-900">{req.hospitalName}</h3>
                    </div>
                    <div className="px-3 py-1.5 bg-red-50 border border-red-200 rounded-lg text-base font-bold font-mono text-red-700 shrink-0">
                      {req.requiredBloodGroup}
                    </div>
                  </div>

                  <div className="mt-3 space-y-1.5 text-sm text-neutral-600">
                    <p className="flex items-center gap-2">
                      <MapPin className="w-4 h-4 text-neutral-400 shrink-0" aria-hidden="true" />
                      <span>
                        {req.hospitalArea}, {req.hospitalCity}
                      </span>
                    </p>
                    <p className="flex items-center gap-2 tabular-nums">
                      <Clock className="w-4 h-4 text-neutral-400 shrink-0" aria-hidden="true" />
                      <span>
                        {req.requiredUnits} {t('unitsUnit')} · {req.requiredDate}
                      </span>
                    </p>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-neutral-100 flex items-center justify-between text-xs text-neutral-500">
                  <span>
                    Status: <strong className="text-neutral-800 capitalize">{req.status}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => onNavigate('track')}
                    className="font-semibold text-red-700 hover:underline"
                  >
                    {t('viewAllRequests')}
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* 4. Smart Matching & Radius Expansion + Blood Compatibility Table */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-5 bg-white border border-neutral-200 rounded-xl p-6 space-y-6">
          <div>
            <h2 className="text-xl font-bold text-neutral-900">{t('howItWorksTitle')}</h2>
          </div>

          <RadiusExpansionGraphic />

          <div className="space-y-4">
            <div>
              <h3 className="text-base font-semibold text-neutral-900">{t('step1Title')}</h3>
              <p className="text-sm text-neutral-600 mt-1 leading-relaxed">{t('step1Desc')}</p>
            </div>
            <div className="pt-4 border-t border-neutral-100">
              <h3 className="text-base font-semibold text-neutral-900">{t('step2Title')}</h3>
              <p className="text-sm text-neutral-600 mt-1 leading-relaxed">{t('step2Desc')}</p>
            </div>
            <div className="pt-4 border-t border-neutral-100">
              <h3 className="text-base font-semibold text-neutral-900">{t('step3Title')}</h3>
              <p className="text-sm text-neutral-600 mt-1 leading-relaxed">{t('step3Desc')}</p>
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 bg-white border border-neutral-200 rounded-xl p-6">
          <h2 className="text-xl font-bold text-neutral-900">{t('compatibilityTitle')}</h2>
          <p className="text-sm text-neutral-600 mt-1 mb-5">{t('compatibilityDesc')}</p>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-neutral-200 text-neutral-600">
                  <th className="py-2.5 pr-4 font-semibold">{t('recipientCol')}</th>
                  <th className="py-2.5 font-semibold">{t('compatibleDonorsCol')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {BLOOD_GROUPS.map((bg) => (
                  <tr key={bg} className="hover:bg-neutral-50">
                    <td className="py-2.5 pr-4 font-mono font-bold text-red-700 whitespace-nowrap">
                      {bg}
                    </td>
                    <td className="py-2.5 font-mono text-neutral-800">
                      {COMPATIBLE_DONORS_MAP[bg].join(' · ')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* 5. Mandatory Medical Disclaimer */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="bg-neutral-100 border border-neutral-300 rounded-xl p-6 flex items-start gap-4">
          <ShieldAlert className="w-6 h-6 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <h2 className="text-base font-bold text-neutral-900">{t('medicalDisclaimerTitle')}</h2>
            <p className="text-sm text-neutral-700 mt-1 leading-relaxed">{t('medicalDisclaimerBody')}</p>
          </div>
        </div>
      </section>
    </div>
  );
}
