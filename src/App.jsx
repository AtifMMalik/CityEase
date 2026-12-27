import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { SocketProvider } from './context/SocketContext';
import { ThemeProvider } from './context/ThemeContext';
import AuthModal from './shared/components/AuthModal';
import GreenCorridorOverlay from './shared/components/GreenCorridorOverlay';
import { LoadingState } from './shared/components/UI';

// Citizen PWA (eager for fast mobile first load)
import CitizenLayout from './citizen/CitizenLayout';
import HomePage from './citizen/HomePage';
import GrievancePage from './citizen/GrievancePage';
import SafeReportPage from './citizen/SafeReportPage';
import CleanSpotPage from './citizen/CleanSpotPage';
import ReportsPage from './citizen/ReportsPage';
import ReportDetailPage from './citizen/ReportDetailPage';
import AlertsPage from './citizen/AlertsPage';
import CorridorPage from './citizen/CorridorPage';
import DriverModePage from './citizen/DriverModePage';
import ProfilePage from './citizen/ProfilePage';

// Government Dashboard (lazy loaded per PRD section 7)
const AdminLayout = lazy(() => import('./admin/AdminLayout'));
const OverviewPage = lazy(() => import('./admin/OverviewPage'));
const ReportsAdminPage = lazy(() => import('./admin/ReportsAdminPage'));
const CorridorsAdminPage = lazy(() => import('./admin/CorridorsAdminPage'));
const HeatmapsAdminPage = lazy(() => import('./admin/HeatmapsAdminPage'));
const AlertsAdminPage = lazy(() => import('./admin/AlertsAdminPage'));
const DepartmentsAdminPage = lazy(() => import('./admin/DepartmentsAdminPage'));
const UsersAdminPage = lazy(() => import('./admin/UsersAdminPage'));
const ApiAccessAdminPage = lazy(() => import('./admin/ApiAccessAdminPage'));
const AuditLogAdminPage = lazy(() => import('./admin/AuditLogAdminPage'));

export default function App() {
  return (
    <ThemeProvider>
      <BrowserRouter>
        <AuthProvider>
          <SocketProvider>
            <GreenCorridorOverlay />
            <AuthModal />
            <Suspense fallback={<div className="min-h-[100svh] flex items-center justify-center bg-bg"><LoadingState label="Loading CityEase..." /></div>}>
              <Routes>
                {/* Citizen App */}
                <Route path="/" element={<CitizenLayout />}>
                  <Route index element={<HomePage />} />
                  <Route path="report/grievance" element={<GrievancePage />} />
                  <Route path="report/safereport" element={<SafeReportPage />} />
                  <Route path="report/cleanspot" element={<CleanSpotPage />} />
                  <Route path="reports" element={<ReportsPage />} />
                  <Route path="reports/:id" element={<ReportDetailPage />} />
                  <Route path="alerts" element={<AlertsPage />} />
                  <Route path="corridor" element={<CorridorPage />} />
                  <Route path="driver" element={<DriverModePage />} />
                  <Route path="profile" element={<ProfilePage />} />
                </Route>

                {/* Government Dashboard (lazy loaded) */}
                <Route path="/admin" element={<AdminLayout />}>
                  <Route index element={<OverviewPage />} />
                  <Route path="reports" element={<ReportsAdminPage />} />
                  <Route path="corridors" element={<CorridorsAdminPage />} />
                  <Route path="heatmaps" element={<HeatmapsAdminPage />} />
                  <Route path="alerts" element={<AlertsAdminPage />} />
                  <Route path="departments" element={<DepartmentsAdminPage />} />
                  <Route path="users" element={<UsersAdminPage />} />
                  <Route path="api-access" element={<ApiAccessAdminPage />} />
                  <Route path="audit-log" element={<AuditLogAdminPage />} />
                </Route>

                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Suspense>
          </SocketProvider>
        </AuthProvider>
      </BrowserRouter>
    </ThemeProvider>
  );
}
