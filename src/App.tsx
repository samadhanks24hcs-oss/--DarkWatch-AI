import React from 'react';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppProvider, useApp } from './context/AppContext';
import { AppLayout } from './layouts/AppLayout';
import { ToastContainer } from './components/UIPrimitives';
import { AuthPage } from './pages/AuthPage';
import { DashboardPage } from './pages/DashboardPage';
import { ThreatsPage } from './pages/ThreatsPage';
import { OrganizationsPage } from './pages/OrganizationsPage';
import { CredentialsPage } from './pages/CredentialsPage';
import { FileAnalysisPage } from './pages/FileAnalysisPage';
import { AnalyzerPage } from './pages/AnalyzerPage';
import { FeedPage } from './pages/FeedPage';
import { VulnerabilitiesPage } from './pages/VulnerabilitiesPage';
import { AlertsPage } from './pages/AlertsPage';
import { InvestigationsPage } from './pages/InvestigationsPage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { SettingsPage } from './pages/SettingsPage';

const ProtectedShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, isAuthReady } = useApp();
  if (!isAuthReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#080D19] text-[#94A3B8] text-sm">
        Initializing DarkWatch AI...
      </div>
    );
  }
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  return <AppLayout>{children}</AppLayout>;
};

const PublicAuthRoute: React.FC<{ initialMode: 'login' | 'register' | 'forgot' }> = ({
  initialMode,
}) => {
  const { user, isAuthReady } = useApp();
  if (!isAuthReady) return null;
  if (user) return <Navigate to="/" replace />;
  return <AuthPage initialMode={initialMode} />;
};

export default function App() {
  return (
    <AppProvider>
      <HashRouter>
        <Routes>
          <Route path="/login" element={<PublicAuthRoute initialMode="login" />} />
          <Route path="/register" element={<PublicAuthRoute initialMode="register" />} />
          <Route path="/forgot-password" element={<PublicAuthRoute initialMode="forgot" />} />

          <Route
            path="/"
            element={
              <ProtectedShell>
                <DashboardPage />
              </ProtectedShell>
            }
          />
          <Route
            path="/threats"
            element={
              <ProtectedShell>
                <ThreatsPage />
              </ProtectedShell>
            }
          />
          <Route
            path="/organizations"
            element={
              <ProtectedShell>
                <OrganizationsPage />
              </ProtectedShell>
            }
          />
          <Route
            path="/credentials"
            element={
              <ProtectedShell>
                <CredentialsPage />
              </ProtectedShell>
            }
          />
          <Route
            path="/files"
            element={
              <ProtectedShell>
                <FileAnalysisPage />
              </ProtectedShell>
            }
          />
          <Route
            path="/analyzer"
            element={
              <ProtectedShell>
                <AnalyzerPage />
              </ProtectedShell>
            }
          />
          <Route
            path="/feed"
            element={
              <ProtectedShell>
                <FeedPage />
              </ProtectedShell>
            }
          />
          <Route
            path="/vulnerabilities"
            element={
              <ProtectedShell>
                <VulnerabilitiesPage />
              </ProtectedShell>
            }
          />
          <Route
            path="/alerts"
            element={
              <ProtectedShell>
                <AlertsPage />
              </ProtectedShell>
            }
          />
          <Route
            path="/investigations"
            element={
              <ProtectedShell>
                <InvestigationsPage />
              </ProtectedShell>
            }
          />
          <Route
            path="/analytics"
            element={
              <ProtectedShell>
                <AnalyticsPage />
              </ProtectedShell>
            }
          />
          <Route
            path="/settings"
            element={
              <ProtectedShell>
                <SettingsPage />
              </ProtectedShell>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        <ToastContainer />
      </HashRouter>
    </AppProvider>
  );
}
