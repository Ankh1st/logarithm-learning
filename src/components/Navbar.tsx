import React, { useState } from 'react';
import { Menu, X } from 'lucide-react';
import { sanitizeUrl } from '../lib/firebase';
import { SiteSettings } from '../types/lms';

export type ActivePage =
  | 'home'
  | 'dashboard'
  | 'grades'
  | 'simulators'
  | 'challenges'
  | 'parent'
  | 'admin';

interface NavbarProps {
  activePage: ActivePage;
  onNavigate: (page: ActivePage) => void;
  siteSettings?: SiteSettings;
}

const NAV_ITEMS: { id: ActivePage; label: string }[] = [
  { id: 'home', label: 'Нүүр' },
  { id: 'dashboard', label: 'Самбар' },
  { id: 'grades', label: 'Ангиуд' },
  { id: 'parent', label: 'Эцэг эх' },
  { id: 'admin', label: 'Админ' },
];

export const Navbar: React.FC<NavbarProps> = ({
  activePage,
  onNavigate,
  siteSettings,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const safeLogo = sanitizeUrl(siteSettings?.schoolLogoUrl);

  const handleNav = (page: ActivePage) => {
    onNavigate(page);
    setMobileOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-element Brand wordmark (+ optional school logo) */}
        <button
          type="button"
          onClick={() => handleNav('home')}
          className="inline-flex items-center gap-2.5 font-display text-lg sm:text-xl font-extrabold tracking-tight bg-gradient-to-r from-[#7C3AED] via-[#2563EB] to-[#06B6D4] bg-clip-text text-transparent hover:opacity-85 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
        >
          {safeLogo && (
            <img
              src={safeLogo}
              alt={siteSettings?.schoolName || 'Лого'}
              referrerPolicy="no-referrer"
              className="w-7 h-7 rounded-lg object-contain border border-slate-200 bg-white"
            />
          )}
          <span>LOGARITHM LEARNING</span>
        </button>

        {/* Zone 2: 5 concise single-line text nav links */}
        <nav className="hidden md:flex items-center gap-6" aria-label="Үндсэн цэс">
          {NAV_ITEMS.map((item) => {
            const isActive = activePage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`relative py-1.5 text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  isActive
                    ? 'text-[#7C3AED]'
                    : 'text-slate-600 hover:text-[#172033]'
                }`}
              >
                {item.label}
                {isActive && (
                  <span className="absolute left-0 right-0 -bottom-0.5 h-0.5 bg-gradient-to-r from-[#7C3AED] to-[#06B6D4] rounded-full" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single primary CTA + mobile menu toggle */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => handleNav('challenges')}
            className="hidden sm:inline-flex items-center justify-center px-4 py-2 rounded-xl btn-gradient-challenge font-semibold text-xs sm:text-sm whitespace-nowrap shrink-0 cursor-pointer"
          >
            Challenge Төв
          </button>
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="md:hidden p-2 rounded-xl border border-slate-200 bg-white text-slate-700 hover:border-[#7C3AED]/40 hover:text-[#7C3AED] transition-colors cursor-pointer"
            aria-label={mobileOpen ? 'Цэс хаах' : 'Цэс нээх'}
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Responsive Mobile Drawer */}
      {mobileOpen && (
        <div className="md:hidden border-t border-slate-200 bg-white px-4 py-4 space-y-2 shadow-lg">
          {NAV_ITEMS.map((item) => {
            const isActive = activePage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`w-full text-left px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-violet-50 text-[#7C3AED] border border-violet-200'
                    : 'text-slate-700 hover:bg-slate-50'
                }`}
              >
                {item.label}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => handleNav('challenges')}
            className="w-full mt-2 px-4 py-2.5 rounded-xl btn-gradient-challenge font-semibold text-sm cursor-pointer"
          >
            Challenge Төв
          </button>
        </div>
      )}
    </header>
  );
};
