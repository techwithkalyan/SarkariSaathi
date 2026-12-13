import React, { Suspense, useEffect } from 'react';
import {
  BrowserRouter,
  Link,
  Navigate,
  NavLink,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { UserCircle } from 'lucide-react';
import { MotionConfig } from 'framer-motion';

import './styles/globals.css';
import { storage } from './services/storage';

import Home from './pages/Home';
import LanguageSwitcher from './components/shared/LanguageSwitcher';

// Home ships with the first paint; every other page is fetched when visited,
// which keeps the landing bundle from carrying the forms, zod and results code.
const Check = React.lazy(() => import('./pages/Check'));
const Results = React.lazy(() => import('./pages/Results'));
const Checklist = React.lazy(() => import('./pages/Checklist'));
const Profile = React.lazy(() => import('./pages/Profile'));

const navLinkClass = ({ isActive }) =>
  `h-9 px-2.5 sm:px-3 rounded-xl border items-center gap-1.5 text-sm font-semibold transition-colors ${
    isActive ? 'bg-ink text-white border-ink' : 'bg-white text-ink border-line hover:bg-surface'
  }`;

/**
 * Every route is a real URL, so a page change starts at the top again and hands
 * focus to the main landmark — otherwise keyboard and screen-reader users stay
 * parked on the header link they just used.
 */
const RouteChange = () => {
  const { pathname } = useLocation();
  const isFirstRender = React.useRef(true);

  useEffect(() => {
    window.scrollTo(0, 0);

    // On a normal arrival the document keeps its own focus, so the first Tab
    // reaches the skip link. Only real navigations move focus to the landmark.
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }

    const main = document.getElementById('main');
    if (main) main.focus({ preventScroll: true });
  }, [pathname]);

  return null;
};

const PageFallback = () => {
  const { t } = useTranslation();
  return (
    <div className="container max-w-3xl py-16" role="status" aria-live="polite">
      <p className="text-sm text-slate-500 mb-0">{t('common.loading')}</p>
    </div>
  );
};

const HomeRoute = () => {
  const navigate = useNavigate();
  return <Home onStart={() => navigate('/check')} />;
};

const Shell = () => {
  const { t, i18n } = useTranslation();
  const { pathname } = useLocation();

  // /results is a fixed-height app view with its own scroller, so the page
  // footer and smooth scrolling stay out of the way there.
  const isResults = pathname === '/results';

  useEffect(() => {
    document.documentElement.lang = i18n.language || 'en';
  }, [i18n.language]);

  useEffect(() => {
    storage.clearOldChatHistory();
  }, []);

  return (
    <div
      className={`bg-canvas flex flex-col text-ink font-body overflow-x-hidden selection:bg-ink selection:text-white ${
        isResults ? 'h-[100dvh]' : 'min-h-screen'
      }`}
    >
      {/* First tab stop: jump past the header without touching the mouse */}
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-3 focus:z-[60] focus:rounded-xl focus:bg-ink focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
      >
        {t('common.skipToContent')}
      </a>

      {/* Sticky header — one hairline at every width */}
      <header className="sticky top-0 z-50 bg-white/95 backdrop-blur border-b border-line">
        <div className="container flex items-center justify-between h-14 sm:h-16 gap-3">
          <Link
            to="/"
            className="flex items-center gap-2.5 text-left tap-target"
            aria-label={`SarkariSaathi — ${t('common.home')}`}
          >
            <img src="/favicon.svg" alt="" className="w-7 h-7 sm:w-8 sm:h-8 shrink-0" />
            <span className="flex flex-col">
              <span className="font-display text-lg sm:text-xl font-bold leading-none tracking-tight">
                SarkariSaathi
              </span>
              <span className="text-xs uppercase tracking-wider text-slate-500 leading-tight mt-1">
                Civic Welfare
              </span>
            </span>
          </Link>

          <nav className="flex items-center gap-2" aria-label={t('common.mainNav')}>
            <NavLink
              to="/check"
              className={(state) => `hidden sm:flex ${navLinkClass(state)}`}
            >
              {t('common.findSchemes')}
            </NavLink>

            <NavLink
              to="/profile"
              className={(state) => `flex ${navLinkClass(state)}`}
              aria-label={t('common.profile')}
              title={t('common.profile')}
            >
              <UserCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">{t('common.profile')}</span>
            </NavLink>

            <LanguageSwitcher />
          </nav>
        </div>
      </header>

      <main id="main" tabIndex={-1} className="flex-1 w-full relative flex flex-col min-h-0 focus:outline-none">
        <Suspense fallback={<PageFallback />}>
          <Routes>
            <Route path="/" element={<HomeRoute />} />
            <Route path="/check" element={<Check />} />
            <Route path="/results" element={<Results />} />
            <Route path="/checklist" element={<Checklist />} />
            <Route path="/profile" element={<Profile />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </main>

      {!isResults && (
        <footer className="bg-ink text-white py-8 mt-auto safe-area-bottom">
          <div className="container flex flex-col sm:flex-row justify-between items-center gap-3 text-center sm:text-left">
            <div>
              <p className="font-display font-bold text-base mb-1">SarkariSaathi</p>
              <p className="text-slate-400 text-sm mb-0">
                {t('footer.tagline')}
              </p>
            </div>
            <p className="font-mono text-xs text-slate-400 uppercase tracking-wider">
              &copy; {new Date().getFullYear()} SarkariSaathi
            </p>
          </div>
        </footer>
      )}
    </div>
  );
};

function App() {
  return (
    <MotionConfig reducedMotion="user">
      <BrowserRouter>
        <RouteChange />
        <Shell />
      </BrowserRouter>
    </MotionConfig>
  );
}

export default App;
