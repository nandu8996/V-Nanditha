import { Languages, ShieldCheck } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

export function LanguageBar() {
  const { lang, setLang, t } = useLanguage();

  return (
    <div className="bg-neutral-100 border-b border-neutral-200">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs sm:text-sm text-neutral-600">
          <ShieldCheck className="w-4 h-4 text-red-600 shrink-0" aria-hidden="true" />
          <span>{t('heroKicker')}</span>
        </div>

        <div className="flex items-center gap-2">
          <Languages className="w-4 h-4 text-neutral-500 shrink-0" aria-hidden="true" />
          <div
            className="inline-flex items-center p-0.5 bg-white border border-neutral-200 rounded-lg"
            role="group"
            aria-label="Language selection"
          >
            <button
              type="button"
              onClick={() => setLang('en')}
              className={`px-3 py-1 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 min-h-[32px] ${
                lang === 'en'
                  ? 'bg-red-600 text-white'
                  : 'text-neutral-700 hover:bg-neutral-50'
              }`}
            >
              {t('langEnglish')}
            </button>
            <button
              type="button"
              onClick={() => setLang('kn')}
              className={`px-3 py-1 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 min-h-[32px] ${
                lang === 'kn'
                  ? 'bg-red-600 text-white'
                  : 'text-neutral-700 hover:bg-neutral-50'
              }`}
            >
              {t('langKannada')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
