import { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppProvider } from './context/AppContext.tsx';
import { Header } from './components/layout/Header.tsx';
import { Footer } from './components/layout/Footer.tsx';
import { OfflineBanner } from './components/pwa/OfflineBanner.tsx';
import { HomePage } from './pages/HomePage.tsx';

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
                <Route path="/ar" element={<HomePage forcedLang="ar" />} />
                <Route path="/en" element={<HomePage forcedLang="en" />} />
                <Route path="/sections/:sectionId" element={<SectionPage />} />
                <Route path="/ar/sections/:sectionId" element={<SectionPage forcedLang="ar" />} />
                <Route path="/en/sections/:sectionId" element={<SectionPage forcedLang="en" />} />
                <Route path="/tools/:sectionId/:slug" element={<ToolPage />} />
                <Route path="/search" element={<SearchPage />} />
                <Route path="/ar/search" element={<SearchPage forcedLang="ar" />} />
                <Route path="/en/search" element={<SearchPage forcedLang="en" />} />
                <Route path="/ai-governance" element={<AiGovernancePage />} />
                <Route path="/ar/ai-governance" element={<AiGovernancePage forcedLang="ar" />} />
                <Route path="/en/ai-governance" element={<AiGovernancePage forcedLang="en" />} />
                <Route path="/ar/:slug" element={<ToolPage forcedLang="ar" />} />
                <Route path="/en/:slug" element={<ToolPage forcedLang="en" />} />
                <Route path="/:slug" element={<ToolPage />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Suspense>
          </main>
          <Footer />
          <OfflineBanner />
        </div>
      </BrowserRouter>
    </AppProvider>
  );
}
