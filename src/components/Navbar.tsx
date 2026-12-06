import { useState } from 'react';
import { Menu, X } from 'lucide-react';
import type { AppPage } from '../types';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';

interface NavbarProps {
  currentPage: AppPage;
  onNavigate: (page: AppPage) => void;
}

export function Navbar({ currentPage, onNavigate }: NavbarProps) {
  const { t } = useLanguage();
  const { user, adminToken } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems: { id: AppPage; label: string }[] = [
    { id: 'home', label: t('navHome') },
    { id: 'find', label: t('navFind') },
    { id: 'register', label: t('navRegister') },
    { id: 'emergency', label: t('navEmergency') },
    { id: 'track', label: t('navTrack') },
  ];

  const handleNav = (page: AppPage) => {
    onNavigate(page);
    setMobileOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const isSignedIn = Boolean(user || adminToken);

  return (
    <header className="bg-white border-b border-neutral-200 sticky top-0 z-40">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => handleNav('home')}
          className="flex items-center gap-2.5 text-left text-lg font-bold tracking-tight text-neutral-900 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-red-600 rounded"
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            className="w-6 h-6 text-red-600 shrink-0"
            fill="currentColor"
          >
            <path d="M12 2.25c-.45 0-.86.24-1.08.63C9.1 6.08 5.25 11.12 5.25 14.85a6.75 6.75 0 1 0 13.5 0c0-3.73-3.85-8.77-5.67-11.97a1.24 1.24 0 0 0-1.08-.63Zm1 11.1h2.25a.75.75 0 0 1 0 1.5H13v2.25a.75.75 0 0 1-1.5 0v-2.25H9.25a.75.75 0 0 1 0-1.5H11.5V11.1a.75.75 0 0 1 1.5 0v2.25Z" />
          </svg>
          <span className="font-display">{t('brandTitle')}</span>
        </button>

        {/* Zone 2: 5 concise single-line text nav links */}
        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-neutral-600" aria-label="Main navigation">
          {navItems.map((item) => {
            const active = currentPage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`py-1.5 transition-colors whitespace-nowrap shrink-0 border-b-2 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-red-600 ${
                  active
                    ? 'text-red-700 border-red-600 font-semibold'
                    : 'text-neutral-600 border-transparent hover:text-neutral-900 hover:border-neutral-300'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => handleNav('portal')}
            className="hidden md:inline-flex items-center justify-center px-4 py-2 text-sm font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg transition-colors whitespace-nowrap shrink-0 min-h-[40px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600"
          >
            {isSignedIn ? t('navMyPortal') : t('navPortal')}
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="md:hidden inline-flex items-center justify-center w-11 h-11 rounded-lg border border-neutral-200 text-neutral-700 hover:bg-neutral-50 focus-visible:outline-2 focus-visible:outline-red-600"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="md:hidden bg-white border-t border-neutral-200 px-4 py-3 space-y-1">
          {navItems.map((item) => {
            const active = currentPage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`w-full text-left px-3 py-2.5 rounded-lg text-base font-medium min-h-[44px] ${
                  active ? 'bg-red-50 text-red-700 font-semibold' : 'text-neutral-700 hover:bg-neutral-50'
                }`}
              >
                {item.label}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => handleNav('portal')}
            className="w-full text-center mt-2 px-4 py-2.5 rounded-lg text-base font-semibold text-white bg-red-600 hover:bg-red-700 min-h-[44px]"
          >
            {isSignedIn ? t('navMyPortal') : t('navPortal')}
          </button>
        </div>
      )}
    </header>
  );
}
