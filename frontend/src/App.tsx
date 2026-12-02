import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider } from './context/AuthContext';
import { ErrorBoundary } from './components/layout/ErrorBoundary';
import { ProtectedRoute } from './routes/ProtectedRoute';
import { AppLayout } from './components/layout/AppLayout';
import { LoadingState } from './components/ui/LoadingState';

const LoginPage = lazy(() => import('./pages/auth/LoginPage').then((m) => ({ default: m.LoginPage })));
const RegisterPage = lazy(() => import('./pages/auth/RegisterPage').then((m) => ({ default: m.RegisterPage })));
const ForgotPasswordPage = lazy(() =>
  import('./pages/auth/ForgotPasswordPage').then((m) => ({ default: m.ForgotPasswordPage }))
);
const DashboardPage = lazy(() => import('./pages/DashboardPage').then((m) => ({ default: m.DashboardPage })));
const ProjectsPage = lazy(() => import('./pages/ProjectsPage').then((m) => ({ default: m.ProjectsPage })));
const ProjectDetailsPage = lazy(() =>
  import('./pages/ProjectDetailsPage').then((m) => ({ default: m.ProjectDetailsPage }))
);
const TasksPage = lazy(() => import('./pages/TasksPage').then((m) => ({ default: m.TasksPage })));
const TeamPage = lazy(() => import('./pages/TeamPage').then((m) => ({ default: m.TeamPage })));
const DefectsPage = lazy(() => import('./pages/DefectsPage').then((m) => ({ default: m.DefectsPage })));
const DefectDetailsPage = lazy(() =>
  import('./pages/DefectDetailsPage').then((m) => ({ default: m.DefectDetailsPage }))
);
const InspectionsPage = lazy(() =>
  import('./pages/InspectionsPage').then((m) => ({ default: m.InspectionsPage }))
);
const InspectionDetailsPage = lazy(() =>
  import('./pages/InspectionDetailsPage').then((m) => ({ default: m.InspectionDetailsPage }))
);
const NotificationsPage = lazy(() =>
  import('./pages/NotificationsPage').then((m) => ({ default: m.NotificationsPage }))
);
const ReportsPage = lazy(() => import('./pages/ReportsPage').then((m) => ({ default: m.ReportsPage })));
const OrganizationSettingsPage = lazy(() =>
  import('./pages/OrganizationSettingsPage').then((m) => ({ default: m.OrganizationSettingsPage }))
);
const UserManagementPage = lazy(() =>
  import('./pages/UserManagementPage').then((m) => ({ default: m.UserManagementPage }))
);
const ProfilePage = lazy(() => import('./pages/ProfilePage').then((m) => ({ default: m.ProfilePage })));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 15000,
    },
  },
});

const PageFallback = (
  <div className="p-6">
    <LoadingState label="Loading page..." rows={4} />
  </div>
);

export function App() {
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <BrowserRouter>
            <Suspense fallback={PageFallback}>
              <Routes>
                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />
                <Route path="/forgot-password" element={<ForgotPasswordPage />} />

                <Route
                  element={
                    <ProtectedRoute>
                      <AppLayout />
                    </ProtectedRoute>
                  }
                >
                  <Route path="/dashboard" element={<DashboardPage />} />
                  <Route path="/projects" element={<ProjectsPage />} />
                  <Route path="/projects/:id" element={<ProjectDetailsPage />} />
                  <Route path="/tasks" element={<TasksPage />} />
                  <Route
                    path="/team"
                    element={
                      <ProtectedRoute
                        allowedRoles={['COMPANY_ADMIN', 'PROJECT_MANAGER', 'ENGINEER', 'SUPERVISOR']}
                      >
                        <TeamPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route path="/defects" element={<DefectsPage />} />
                  <Route path="/defects/:id" element={<DefectDetailsPage />} />
                  <Route
                    path="/inspections"
                    element={
                      <ProtectedRoute
                        allowedRoles={['COMPANY_ADMIN', 'PROJECT_MANAGER', 'ENGINEER', 'SUPERVISOR']}
                      >
                        <InspectionsPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/inspections/:id"
                    element={
                      <ProtectedRoute
                        allowedRoles={['COMPANY_ADMIN', 'PROJECT_MANAGER', 'ENGINEER', 'SUPERVISOR']}
                      >
                        <InspectionDetailsPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route path="/notifications" element={<NotificationsPage />} />
                  <Route
                    path="/reports"
                    element={
                      <ProtectedRoute
                        allowedRoles={['COMPANY_ADMIN', 'PROJECT_MANAGER', 'ENGINEER', 'SUPERVISOR']}
                      >
                        <ReportsPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/settings/organization"
                    element={
                      <ProtectedRoute allowedRoles={['COMPANY_ADMIN']}>
                        <OrganizationSettingsPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/settings/users"
                    element={
                      <ProtectedRoute allowedRoles={['COMPANY_ADMIN']}>
                        <UserManagementPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route path="/settings/profile" element={<ProfilePage />} />
                </Route>

                <Route path="/" element={<Navigate to="/dashboard" replace />} />
                <Route path="*" element={<Navigate to="/dashboard" replace />} />
              </Routes>
            </Suspense>
          </BrowserRouter>
        </AuthProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}

export default App;
