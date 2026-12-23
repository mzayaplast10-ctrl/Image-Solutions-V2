import { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppProvider } from './context/AppContext.tsx';
import { Header } from './components/layout/Header.tsx';
import { Footer } from './components/layout/Footer.tsx';
import { OfflineBanner } from './components/pwa/OfflineBanner.tsx';
import { QuickSearchModal } from './components/search/QuickSearchModal.tsx';
import { HomePage } from './pages/HomePage.tsx';
import { SUPPORTED_LANG_CODES } from './i18n/languages.ts';

const SectionPage = lazy(() =>
  import('./pages/SectionPage.tsx').then((m) => ({ default: m.SectionPage }))
);
const ToolPage = lazy(() =>
  import('./pages/ToolPage.tsx').then((m) => ({ default: m.ToolPage }))
);
const SearchPage = lazy(() =>
  import('./pages/SearchPage.tsx').then((m) => ({ default: m.SearchPage }))
);
const AiGovernancePage = lazy(() =>
  import('./pages/AiGovernancePage.tsx').then((m) => ({ default: m.AiGovernancePage }))
);
const PrivacyPolicyPage = lazy(() =>
  import('./pages/PrivacyPolicyPage.tsx').then((m) => ({ default: m.PrivacyPolicyPage }))
);
const TermsPage = lazy(() =>
  import('./pages/TermsPage.tsx').then((m) => ({ default: m.TermsPage }))
);
const AboutContactPage = lazy(() =>
  import('./pages/AboutContactPage.tsx').then((m) => ({ default: m.AboutContactPage }))
);

function RouteLoadingFallback() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="mx-auto flex min-h-[45vh] max-w-[1280px] items-center justify-center px-4 py-16 md:px-8"
    >
      <div className="h-8 w-8 animate-spin rounded-full border-2 border-[var(--border-subtle)] border-t-[var(--btn-primary)]" />
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <div className="flex min-h-screen flex-col bg-[var(--bg-page)] text-[var(--text-primary)]">
          <Header />
          <main className="flex-1">
            <Suspense fallback={<RouteLoadingFallback />}>
              <Routes>
                <Route path="/" element={<HomePage />} />
                {SUPPORTED_LANG_CODES.map((code) => (
                  <Route key={`home-${code}`} path={`/${code}`} element={<HomePage forcedLang={code} />} />
                ))}
                <Route path="/sections/:sectionId" element={<SectionPage />} />
                {SUPPORTED_LANG_CODES.map((code) => (
                  <Route
                    key={`sec-${code}`}
                    path={`/${code}/sections/:sectionId`}
                    element={<SectionPage forcedLang={code} />}
                  />
                ))}
                <Route path="/tools/:sectionId/:slug" element={<ToolPage />} />
                <Route path="/search" element={<SearchPage />} />
                {SUPPORTED_LANG_CODES.map((code) => (
                  <Route
                    key={`search-${code}`}
                    path={`/${code}/search`}
                    element={<SearchPage forcedLang={code} />}
                  />
                ))}
                <Route path="/ai-governance" element={<AiGovernancePage />} />
                {SUPPORTED_LANG_CODES.map((code) => (
                  <Route
                    key={`gov-${code}`}
                    path={`/${code}/ai-governance`}
                    element={<AiGovernancePage forcedLang={code} />}
                  />
                ))}
                <Route path="/privacy-policy" element={<PrivacyPolicyPage />} />
                {SUPPORTED_LANG_CODES.map((code) => (
                  <Route
                    key={`privacy-${code}`}
                    path={`/${code}/privacy-policy`}
                    element={<PrivacyPolicyPage forcedLang={code} />}
                  />
                ))}
                <Route path="/terms-of-use" element={<TermsPage />} />
                {SUPPORTED_LANG_CODES.map((code) => (
                  <Route
                    key={`terms-${code}`}
                    path={`/${code}/terms-of-use`}
                    element={<TermsPage forcedLang={code} />}
                  />
                ))}
                <Route path="/about-contact" element={<AboutContactPage />} />
                {SUPPORTED_LANG_CODES.map((code) => (
                  <Route
                    key={`about-${code}`}
                    path={`/${code}/about-contact`}
                    element={<AboutContactPage forcedLang={code} />}
                  />
                ))}
                {SUPPORTED_LANG_CODES.map((code) => (
                  <Route
                    key={`tool-${code}`}
                    path={`/${code}/:slug`}
                    element={<ToolPage forcedLang={code} />}
                  />
                ))}
                <Route path="/:slug" element={<ToolPage />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Suspense>
          </main>
          <Footer />
          <OfflineBanner />
          <QuickSearchModal />
        </div>
      </BrowserRouter>
    </AppProvider>
  );
}
