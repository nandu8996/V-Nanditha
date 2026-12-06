import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Compass,
  Lock,
  MapPin,
  Mic,
  MicOff,
  Search,
  Send,
  ShieldCheck,
  X,
} from 'lucide-react';
import type { BloodGroup, LocationItem, PublicDonor } from '../types';
import { useLanguage } from '../context/LanguageContext';
import { BLOOD_GROUPS, parseVoiceSearchQuery } from '../utils/compatibility';
import { LocationFields } from './LocationFields';

interface FindDonorPageProps {
  locations: LocationItem[];
}

interface SearchMeta {
  bloodGroupRequested: string | null;
  compatibleGroupsChecked: string[];
  radiusUsedKm: number | null;
  expansionStepsTried: number[];
  matchScope: string;
  totalMatches: number;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export function FindDonorPage({ locations }: FindDonorPageProps) {
  const { t, lang } = useLanguage();

  const [voiceText, setVoiceText] = useState('');
  const [listening, setListening] = useState(false);
  const [voiceMessage, setVoiceMessage] = useState<string | null>(null);

  const [bloodGroup, setBloodGroup] = useState<BloodGroup | ''>('');
  const [includeCompatible, setIncludeCompatible] = useState(true);
  const [stateVal, setStateVal] = useState('Karnataka');
  const [districtVal, setDistrictVal] = useState('');
  const [cityVal, setCityVal] = useState('');
  const [areaVal, setAreaVal] = useState('');
  const [gpsCoords, setGpsCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [gpsError, setGpsError] = useState<string | null>(null);

  const [loading, setLoading] = useState(false);
  const [donors, setDonors] = useState<PublicDonor[]>([]);
  const [searchMeta, setSearchMeta] = useState<SearchMeta | null>(null);
  const [hasSearched, setHasSearched] = useState(false);

  // Privacy-protected contact modal
  const [contactTarget, setContactTarget] = useState<PublicDonor | null>(null);
  const [reqName, setReqName] = useState('');
  const [reqPhone, setReqPhone] = useState('');
  const [reqMessage, setReqMessage] = useState('');
  const [contactSubmitting, setContactSubmitting] = useState(false);
  const [contactFeedback, setContactFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const knownLocationNames = useMemo(() => {
    const names = new Set<string>();
    for (const loc of locations) {
      names.add(loc.area);
      names.add(loc.city);
      names.add(loc.district);
      names.add(loc.state);
    }
    return Array.from(names);
  }, [locations]);

  const executeSearch = async (overrides?: {
    bloodGroup?: BloodGroup | '';
    state?: string;
    district?: string;
    city?: string;
    area?: string;
    lat?: number | null;
    lng?: number | null;
  }) => {
    setLoading(true);
    try {
      const bg = overrides?.bloodGroup !== undefined ? overrides.bloodGroup : bloodGroup;
      const st = overrides?.state !== undefined ? overrides.state : stateVal;
      const dist = overrides?.district !== undefined ? overrides.district : districtVal;
      const ct = overrides?.city !== undefined ? overrides.city : cityVal;
      const ar = overrides?.area !== undefined ? overrides.area : areaVal;
      const lat = overrides?.lat !== undefined ? overrides.lat : gpsCoords?.lat ?? null;
      const lng = overrides?.lng !== undefined ? overrides.lng : gpsCoords?.lng ?? null;

      const qs = new URLSearchParams();
      if (bg) qs.set('bloodGroup', bg);
      if (st) qs.set('state', st);
      if (dist) qs.set('district', dist);
      if (ct) qs.set('city', ct);
      if (ar) qs.set('area', ar);
      if (lat !== null && lng !== null) {
        qs.set('lat', String(lat));
        qs.set('lng', String(lng));
      }
      qs.set('includeCompatible', String(includeCompatible));

      const res = await fetch(`/api/donors/search?${qs.toString()}`);
      const data = await res.json();
      setDonors(Array.isArray(data.donors) ? data.donors : []);
      setSearchMeta(data.searchMeta ?? null);
      setHasSearched(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void executeSearch();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const applyNaturalQuery = (rawText: string) => {
    const parsed = parseVoiceSearchQuery(rawText, knownLocationNames);
    const nextBg = parsed.bloodGroup || bloodGroup;
    let nextState = stateVal;
    let nextDistrict = districtVal;
    let nextCity = cityVal;
    let nextArea = areaVal;

    if (parsed.locationText) {
      const matchedLoc = locations.find(
        (l) =>
          l.area.toLowerCase() === parsed.locationText.toLowerCase() ||
          l.city.toLowerCase() === parsed.locationText.toLowerCase() ||
          l.area.toLowerCase().includes(parsed.locationText.toLowerCase())
      );
      if (matchedLoc) {
        nextState = matchedLoc.state;
        nextDistrict = matchedLoc.district;
        nextCity = matchedLoc.city;
        nextArea =
          matchedLoc.city.toLowerCase() === parsed.locationText.toLowerCase()
            ? ''
            : matchedLoc.area;
      } else {
        nextArea = parsed.locationText;
      }
    }

    setBloodGroup(nextBg);
    setStateVal(nextState);
    setDistrictVal(nextDistrict);
    setCityVal(nextCity);
    setAreaVal(nextArea);

    void executeSearch({
      bloodGroup: nextBg,
      state: nextState,
      district: nextDistrict,
      city: nextCity,
      area: nextArea,
    });
  };

  const handleStartVoice = () => {
    setVoiceMessage(null);
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!SpeechRec) {
      setVoiceMessage(t('voiceNotSupported'));
      return;
    }

    const recognition = new SpeechRec();
    recognition.lang = lang === 'kn' ? 'kn-IN' : 'en-IN';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    setListening(true);
    recognition.onresult = (event) => {
      const transcript = event.results[0]?.[0]?.transcript ?? '';
      setVoiceText(transcript);
      setListening(false);
      if (transcript.trim()) {
        applyNaturalQuery(transcript);
      }
    };
    recognition.onerror = () => {
      setListening(false);
      setVoiceMessage(t('voiceNotSupported'));
    };
    recognition.onend = () => {
      setListening(false);
    };

    try {
      recognition.start();
    } catch {
      setListening(false);
      setVoiceMessage(t('voiceNotSupported'));
    }
  };

  const handleUseGps = () => {
    setGpsError(null);
    if (!navigator.geolocation) {
      setGpsError('Geolocation is not supported by your browser.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = {
          lat: Number(pos.coords.latitude.toFixed(5)),
          lng: Number(pos.coords.longitude.toFixed(5)),
        };
        setGpsCoords(coords);
        void executeSearch({ lat: coords.lat, lng: coords.lng });
      },
      () => {
        setGpsError('Unable to read GPS location. Please select your city and area manually.');
      }
    );
  };

  const handleContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contactTarget) return;
    setContactSubmitting(true);
    setContactFeedback(null);

    try {
      const res = await fetch(`/api/donors/${contactTarget.id}/contact`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          requesterName: reqName,
          requesterPhone: reqPhone,
          message: reqMessage,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setContactFeedback({ type: 'err', text: data.error || 'Could not send request.' });
      } else {
        setContactFeedback({ type: 'ok', text: data.message });
        setReqName('');
        setReqPhone('');
        setReqMessage('');
      }
    } catch {
      setContactFeedback({ type: 'err', text: 'Network error. Please try again.' });
    } finally {
      setContactSubmitting(false);
    }
  };

  const radiusNoticeText = () => {
    if (!searchMeta) return null;
    if (searchMeta.radiusUsedKm === 5) return t('radiusSearched5');
    if (searchMeta.radiusUsedKm === 10) return t('radiusSearched10');
    if (searchMeta.radiusUsedKm === 20) return t('radiusSearched20');
    if (searchMeta.matchScope === 'city' || searchMeta.matchScope === 'district' || searchMeta.matchScope === 'state') {
      return t('radiusRegional');
    }
    return null;
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-neutral-900">{t('findTitle')}</h1>
        <p className="mt-2 text-sm sm:text-base text-neutral-600 max-w-2xl">{t('findSubtitle')}</p>
      </div>

      {/* Voice Search Bar */}
      <section className="bg-white border border-neutral-200 rounded-xl p-5 sm:p-6">
        <label htmlFor="voice-query-input" className="block text-sm font-semibold text-neutral-900 mb-2">
          {t('voiceSearchTitle')}
        </label>
        <div className="flex flex-col sm:flex-row gap-3">
          <input
            id="voice-query-input"
            type="text"
            value={voiceText}
            onChange={(e) => setVoiceText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                applyNaturalQuery(voiceText);
              }
            }}
            placeholder={t('voiceSearchPlaceholder')}
            className="flex-1 min-h-[46px] px-4 py-2.5 bg-neutral-50 border border-neutral-300 rounded-lg text-sm text-neutral-900 focus:outline-none focus:bg-white focus:border-red-600 focus:ring-2 focus:ring-red-600/20"
          />

          <button
            type="button"
            onClick={handleStartVoice}
            className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold min-h-[46px] whitespace-nowrap shrink-0 transition-colors ${
              listening
                ? 'bg-red-700 text-white'
                : 'bg-neutral-900 hover:bg-neutral-800 text-white'
            }`}
          >
            {listening ? (
              <>
                <MicOff className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{t('voiceListening')}</span>
              </>
            ) : (
              <>
                <Mic className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{t('voiceStart')}</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => applyNaturalQuery(voiceText)}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold bg-red-600 hover:bg-red-700 text-white min-h-[46px] whitespace-nowrap shrink-0 transition-colors"
          >
            <Search className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{t('voiceApply')}</span>
          </button>
        </div>

        {voiceMessage && (
          <p className="mt-2.5 text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
            {voiceMessage}
          </p>
        )}
      </section>

      {/* Structured Filters */}
      <section className="bg-white border border-neutral-200 rounded-xl p-5 sm:p-6 space-y-5">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
          <div className="md:col-span-4">
            <label htmlFor="search-blood-group" className="block text-sm font-medium text-neutral-700 mb-1.5">
              {t('bloodGroupLabel')}
            </label>
            <select
              id="search-blood-group"
              value={bloodGroup}
              onChange={(e) => setBloodGroup(e.target.value as BloodGroup | '')}
              className="w-full min-h-[44px] px-3 py-2 bg-white border border-neutral-300 rounded-lg text-sm text-neutral-900 focus:outline-none focus:border-red-600 focus:ring-2 focus:ring-red-600/20"
            >
              <option value="">{t('allGroups')}</option>
              {BLOOD_GROUPS.map((bg) => (
                <option key={bg} value={bg}>
                  {bg}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-5 flex items-center min-h-[44px]">
            <label className="inline-flex items-center gap-2.5 cursor-pointer text-sm text-neutral-700 select-none">
              <input
                type="checkbox"
                checked={includeCompatible}
                onChange={(e) => setIncludeCompatible(e.target.checked)}
                className="w-4 h-4 accent-red-600 rounded"
              />
              <span>{t('includeCompatibleLabel')}</span>
            </label>
          </div>

          <div className="md:col-span-3 flex justify-start md:justify-end">
            <button
              type="button"
              onClick={handleUseGps}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-neutral-100 hover:bg-neutral-200 border border-neutral-300 rounded-lg text-sm font-medium text-neutral-800 min-h-[44px] whitespace-nowrap"
            >
              <Compass className="w-4 h-4 text-red-600 shrink-0" aria-hidden="true" />
              <span>{gpsCoords ? t('locationCaptured') : t('useLocationBtn')}</span>
            </button>
          </div>
        </div>

        <LocationFields
          locations={locations}
          stateValue={stateVal}
          districtValue={districtVal}
          cityValue={cityVal}
          areaValue={areaVal}
          allowAny
          idPrefix="search"
          onChange={(next) => {
            setGpsCoords(null);
            setStateVal(next.state);
            setDistrictVal(next.district);
            setCityVal(next.city);
            setAreaVal(next.area);
          }}
        />

        {gpsError && <p className="text-sm text-red-700">{gpsError}</p>}

        <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-neutral-100">
          {searchMeta && radiusNoticeText() && (
            <p className="text-sm text-neutral-700">
              <span className="font-semibold text-neutral-900">{t('radiusBannerPrefix')}</span>{' '}
              <span>{radiusNoticeText()}</span>
            </p>
          )}

          <button
            type="button"
            onClick={() => executeSearch()}
            disabled={loading}
            className="ml-auto inline-flex items-center justify-center gap-2 px-6 py-3 bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white text-sm font-semibold rounded-lg min-h-[44px] whitespace-nowrap"
          >
            <Search className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{loading ? t('searchingLabel') : t('searchDonorsBtn')}</span>
          </button>
        </div>
      </section>

      {/* Results */}
      <section className="space-y-4">
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-48 bg-white border border-neutral-200 rounded-xl p-5 animate-pulse" />
            ))}
          </div>
        ) : hasSearched && donors.length === 0 ? (
          <div className="bg-white border border-neutral-200 rounded-xl p-8 text-center">
            <p className="text-base font-semibold text-neutral-900">{t('noDonorsFound')}</p>
            <p className="text-sm text-neutral-600 mt-1.5 max-w-xl mx-auto">{t('noDonorsHint')}</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {donors.map((donor) => (
              <article
                key={donor.id}
                className="bg-white border border-neutral-200 rounded-xl p-5 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h2 className="text-lg font-bold text-neutral-900">{donor.fullName}</h2>
                      <p className="mt-1 text-xs text-neutral-600 flex items-center gap-1.5">
                        <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
                        <span>
                          {t('verifiedLabel')} · {t('availableLabel')}
                        </span>
                      </p>
                    </div>
                    <div className="px-3 py-1.5 bg-red-50 border border-red-200 rounded-lg font-mono font-bold text-red-700 text-base shrink-0">
                      {donor.bloodGroup}
                    </div>
                  </div>

                  <div className="mt-4 space-y-1.5 text-sm text-neutral-600">
                    <p className="flex items-center gap-2">
                      <MapPin className="w-4 h-4 text-neutral-400 shrink-0" aria-hidden="true" />
                      <span>
                        {donor.area}, {donor.city}, {donor.state}
                      </span>
                    </p>
                    <p className="text-xs font-mono text-neutral-500">
                      {donor.matchType === 'exact' ? t('exactMatchLabel') : t('compatibleMatchLabel')}
                      {donor.distanceKm !== null ? ` · ${donor.distanceKm} ${t('distanceAway')}` : ''}
                    </p>
                    <p className="flex items-center gap-2 text-xs text-neutral-500 font-mono">
                      <Lock className="w-3.5 h-3.5 text-neutral-400 shrink-0" aria-hidden="true" />
                      <span>{donor.maskedMobile}</span>
                    </p>
                  </div>
                </div>

                <div className="mt-5 pt-4 border-t border-neutral-100">
                  <button
                    type="button"
                    onClick={() => {
                      setContactTarget(donor);
                      setContactFeedback(null);
                    }}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-neutral-900 hover:bg-neutral-800 text-white text-sm font-semibold rounded-lg min-h-[44px]"
                  >
                    <Send className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{t('contactDonorBtn')}</span>
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Privacy-Protected Contact Modal */}
      {contactTarget && (
        <div
          className="fixed inset-0 z-50 bg-neutral-900/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="contact-modal-title"
        >
          <div className="bg-white border border-neutral-200 rounded-xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 id="contact-modal-title" className="text-lg font-bold text-neutral-900">
                  {t('contactModalTitle')}
                </h2>
                <p className="text-sm text-neutral-600 mt-1">{t('contactModalDesc')}</p>
              </div>
              <button
                type="button"
                onClick={() => setContactTarget(null)}
                className="p-2 rounded-lg text-neutral-500 hover:bg-neutral-100"
                aria-label="Close modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3 bg-neutral-50 border border-neutral-200 rounded-lg text-sm">
              <span className="font-semibold text-neutral-900">{contactTarget.fullName}</span>
              <span className="text-neutral-500"> · </span>
              <span className="font-mono font-bold text-red-700">{contactTarget.bloodGroup}</span>
              <span className="text-neutral-500"> · </span>
              <span className="text-neutral-600">{contactTarget.area}</span>
            </div>

            {contactFeedback?.type === 'ok' ? (
              <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-lg space-y-3">
                <div className="flex items-center gap-2 text-emerald-800 font-semibold text-sm">
                  <CheckCircle2 className="w-5 h-5 shrink-0" />
                  <span>{contactFeedback.text}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setContactTarget(null)}
                  className="w-full py-2.5 bg-neutral-900 text-white text-sm font-semibold rounded-lg min-h-[44px]"
                >
                  Done
                </button>
              </div>
            ) : (
              <form onSubmit={handleContactSubmit} className="space-y-4">
                <div>
                  <label htmlFor="modal-req-name" className="block text-sm font-medium text-neutral-700 mb-1">
                    {t('yourNameLabel')} <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="modal-req-name"
                    type="text"
                    required
                    value={reqName}
                    onChange={(e) => setReqName(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 border border-neutral-300 rounded-lg text-sm"
                  />
                </div>

                <div>
                  <label htmlFor="modal-req-phone" className="block text-sm font-medium text-neutral-700 mb-1">
                    {t('yourPhoneLabel')} <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="modal-req-phone"
                    type="tel"
                    required
                    value={reqPhone}
                    onChange={(e) => setReqPhone(e.target.value)}
                    placeholder="10-digit mobile number"
                    className="w-full min-h-[44px] px-3 py-2 border border-neutral-300 rounded-lg text-sm"
                  />
                </div>

                <div>
                  <label htmlFor="modal-req-msg" className="block text-sm font-medium text-neutral-700 mb-1">
                    {t('yourMessageLabel')}
                  </label>
                  <textarea
                    id="modal-req-msg"
                    rows={3}
                    value={reqMessage}
                    onChange={(e) => setReqMessage(e.target.value)}
                    placeholder="Hospital name, patient blood need, and urgency"
                    className="w-full px-3 py-2 border border-neutral-300 rounded-lg text-sm"
                  />
                </div>

                {contactFeedback?.type === 'err' && (
                  <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                    {contactFeedback.text}
                  </p>
                )}

                <div className="flex items-center justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setContactTarget(null)}
                    className="px-4 py-2.5 text-sm font-medium text-neutral-700 hover:bg-neutral-100 rounded-lg min-h-[44px]"
                  >
                    {t('cancelBtn')}
                  </button>
                  <button
                    type="submit"
                    disabled={contactSubmitting}
                    className="px-5 py-2.5 text-sm font-semibold text-white bg-red-600 hover:bg-red-700 disabled:opacity-60 rounded-lg min-h-[44px]"
                  >
                    {contactSubmitting ? 'Sending...' : t('sendContactBtn')}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
