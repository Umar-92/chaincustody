import { Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext.jsx';
import { ToastProvider } from './context/ToastContext.jsx';
import CommandHeader from './components/CommandHeader.jsx';
import DashboardPage from './pages/DashboardPage.jsx';
import CaseDetailPage from './pages/CaseDetailPage.jsx';
import EvidenceTimelinePage from './pages/EvidenceTimelinePage.jsx';
import SystemHealthPage from './pages/SystemHealthPage.jsx';

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <div className="min-vh-100 d-flex flex-column">
          <CommandHeader />
          <main className="flex-grow-1">
            <Routes>
              <Route path="/" element={<DashboardPage />} />
              <Route path="/cases/:caseNumber" element={<CaseDetailPage />} />
              <Route path="/evidence/:id" element={<EvidenceTimelinePage />} />
              <Route path="/health" element={<SystemHealthPage />} />
            </Routes>
          </main>
        </div>
      </AuthProvider>
    </ToastProvider>
  );
}
