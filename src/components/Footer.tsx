import type { AppPage } from '../types';
import { useLanguage } from '../context/LanguageContext';

interface FooterProps {
  onNavigate: (page: AppPage) => void;
}

export function Footer({ onNavigate }: FooterProps) {
  const { t } = useLanguage();

  return (
    <footer className="bg-white border-t border-neutral-200 mt-12">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div>
            <p className="font-display font-bold text-neutral-900">{t('brandTitle')}</p>
            <p className="text-xs sm:text-sm text-neutral-600 mt-1 max-w-xl">
              {t('medicalDisclaimerBody')}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-5 text-sm font-medium text-neutral-600">
            <button type="button" onClick={() => onNavigate('find')} className="hover:text-red-700">
              {t('navFind')}
            </button>
            <button type="button" onClick={() => onNavigate('register')} className="hover:text-red-700">
              {t('navRegister')}
            </button>
            <button type="button" onClick={() => onNavigate('emergency')} className="hover:text-red-700">
              {t('navEmergency')}
            </button>
            <button type="button" onClick={() => onNavigate('portal')} className="hover:text-red-700">
              {t('adminTab')}
            </button>
          </div>
        </div>

        <div className="mt-6 pt-5 border-t border-neutral-100 text-xs text-neutral-500">
          {t('footerRights')}
        </div>
      </div>
    </footer>
  );
}
