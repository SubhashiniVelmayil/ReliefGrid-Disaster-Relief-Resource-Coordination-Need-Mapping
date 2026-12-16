import React from 'react';
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
} from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { AuthProvider, useAuth, getDashboardPathForRole } from './contexts/AuthContext';
import { OfflineSyncProvider } from './contexts/OfflineSyncContext';
import { ReliefDataProvider } from './contexts/ReliefDataContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LandingPage } from './pages/LandingPage';
import {
  CompleteProfilePage,
  ForgotPasswordPage,
  LoginPage,
  RegisterPage,
} from './pages/AuthPages';
import { AdminDashboard } from './pages/AdminDashboard';
import { VolunteerDashboard } from './pages/VolunteerDashboard';
import { NgoDashboard } from './pages/NgoDashboard';
import { PublicDashboard } from './pages/PublicDashboard';
import { EmergencyReportPage } from './pages/EmergencyReportPage';
import { MapPage } from './pages/MapPage';
import { ResourceInventoryPage } from './pages/ResourceInventoryPage';
import { AllocationPage } from './pages/AllocationPage';
import { VolunteerTasksPage } from './pages/VolunteerTasksPage';
import { DeliveriesPage } from './pages/DeliveriesPage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import {
  NotificationsPage,
  ProfilePage,
  SettingsPage,
} from './pages/UtilityPages';
import { UserRole } from './types/domain';

const FullPageLoader: React.FC = () => (
  <div className="min-h-screen bg-[#08111F] flex items-center justify-center">
    <div className="flex items-center gap-3 text-sm font-semibold text-slate-100">
      <Loader2 className="w-5 h-5 animate-spin text-red-500" />
      Verifying session...
    </div>
  </div>
);

const RequireAuth: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { authReady, firebaseUser, profile, needsProfileCompletion } = useAuth();

  if (!authReady) return <FullPageLoader />;
  if (!firebaseUser) return <Navigate to="/login" replace />;
  if (needsProfileCompletion || !profile) return <Navigate to="/complete-profile" replace />;
  return <>{children}</>;
};

const RequireRole: React.FC<{
  allowedRoles: UserRole[];
  children: React.ReactNode;
}> = ({ allowedRoles, children }) => {
  const { authReady, firebaseUser, profile, needsProfileCompletion } = useAuth();

  if (!authReady) return <FullPageLoader />;
  if (!firebaseUser) return <Navigate to="/login" replace />;
  if (needsProfileCompletion || !profile) return <Navigate to="/complete-profile" replace />;
  if (!allowedRoles.includes(profile.role)) {
    return <Navigate to={getDashboardPathForRole(profile.role)} replace />;
  }
  return <>{children}</>;
};

const GuestOnly: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { authReady, firebaseUser, profile } = useAuth();
  if (!authReady) return <FullPageLoader />;
  if (firebaseUser && profile) {
    return <Navigate to={getDashboardPathForRole(profile.role)} replace />;
  }
  return <>{children}</>;
};

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <OfflineSyncProvider>
          <ReliefDataProvider>
            <BrowserRouter>
              <Routes>
                <Route path="/" element={<LandingPage />} />
                <Route
                  path="/login"
                  element={
                    <GuestOnly>
                      <LoginPage />
                    </GuestOnly>
                  }
                />
                <Route
                  path="/register"
                  element={
                    <GuestOnly>
                      <RegisterPage />
                    </GuestOnly>
                  }
                />
                <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                <Route path="/complete-profile" element={<CompleteProfilePage />} />

                {/* Role-Based Dashboards */}
                <Route
                  path="/admin"
                  element={
                    <RequireRole allowedRoles={[UserRole.ADMIN]}>
                      <AdminDashboard />
                    </RequireRole>
                  }
                />
                <Route
                  path="/volunteer"
                  element={
                    <RequireRole allowedRoles={[UserRole.VOLUNTEER]}>
                      <VolunteerDashboard />
                    </RequireRole>
                  }
                />
                <Route
                  path="/ngo"
                  element={
                    <RequireRole allowedRoles={[UserRole.NGO]}>
                      <NgoDashboard />
                    </RequireRole>
                  }
                />
                <Route
                  path="/public"
                  element={
                    <RequireRole allowedRoles={[UserRole.PUBLIC]}>
                      <PublicDashboard />
                    </RequireRole>
                  }
                />

                {/* Core Modules */}
                <Route
                  path="/report"
                  element={
                    <RequireAuth>
                      <EmergencyReportPage />
                    </RequireAuth>
                  }
                />
                <Route
                  path="/reports"
                  element={
                    <RequireAuth>
                      <PublicDashboard />
                    </RequireAuth>
                  }
                />
                <Route
                  path="/map"
                  element={
                    <RequireAuth>
                      <MapPage />
                    </RequireAuth>
                  }
                />
                <Route
                  path="/inventory"
                  element={
                    <RequireRole allowedRoles={[UserRole.ADMIN, UserRole.NGO, UserRole.VOLUNTEER]}>
                      <ResourceInventoryPage />
                    </RequireRole>
                  }
                />
                <Route
                  path="/allocations"
                  element={
                    <RequireRole allowedRoles={[UserRole.ADMIN, UserRole.NGO]}>
                      <AllocationPage />
                    </RequireRole>
                  }
                />
                <Route
                  path="/tasks"
                  element={
                    <RequireRole allowedRoles={[UserRole.ADMIN, UserRole.VOLUNTEER]}>
                      <VolunteerTasksPage />
                    </RequireRole>
                  }
                />
                <Route
                  path="/deliveries"
                  element={
                    <RequireRole allowedRoles={[UserRole.ADMIN, UserRole.VOLUNTEER, UserRole.NGO]}>
                      <DeliveriesPage />
                    </RequireRole>
                  }
                />
                <Route
                  path="/analytics"
                  element={
                    <RequireRole allowedRoles={[UserRole.ADMIN]}>
                      <AnalyticsPage />
                    </RequireRole>
                  }
                />
                <Route
                  path="/notifications"
                  element={
                    <RequireAuth>
                      <NotificationsPage />
                    </RequireAuth>
                  }
                />
                <Route
                  path="/profile"
                  element={
                    <RequireAuth>
                      <ProfilePage />
                    </RequireAuth>
                  }
                />
                <Route
                  path="/settings"
                  element={
                    <RequireAuth>
                      <SettingsPage />
                    </RequireAuth>
                  }
                />

                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </BrowserRouter>
          </ReliefDataProvider>
        </OfflineSyncProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}
