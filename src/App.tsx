import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppProvider } from './context/AppContext.tsx';
import { Header } from './components/layout/Header.tsx';
import { Footer } from './components/layout/Footer.tsx';
import { HomePage } from './pages/HomePage.tsx';
import { SectionPage } from './pages/SectionPage.tsx';
import { ToolPage } from './pages/ToolPage.tsx';
import { SearchPage } from './pages/SearchPage.tsx';
import { AiGovernancePage } from './pages/AiGovernancePage.tsx';

export default function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <div className="flex min-h-screen flex-col bg-[var(--bg-page)] text-[var(--text-primary)]">
          <Header />
          <main className="flex-1">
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
          </main>
          <Footer />
        </div>
      </BrowserRouter>
    </AppProvider>
  );
}
