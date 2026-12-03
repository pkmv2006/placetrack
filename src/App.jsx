import { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';
import { AuthProvider } from './context/AuthContext';
import { PlaceTrackProvider } from './context/PlaceTrackContext';
import ProtectedRoute from './components/auth/ProtectedRoute';
import AppLayout from './components/layout/AppLayout';
import Login from './pages/auth/Login';
import Signup from './pages/auth/Signup';
import ForgotPassword from './pages/auth/ForgotPassword';
import ResetPassword from './pages/auth/ResetPassword';

const Dashboard = lazy(() => import('./pages/Dashboard'));
const Applications = lazy(() => import('./pages/Applications'));
const Interviews = lazy(() => import('./pages/Interviews'));
const Calendar = lazy(() => import('./pages/Calendar'));
const Preparation = lazy(() => import('./pages/Preparation'));
const Analytics = lazy(() => import('./pages/Analytics'));
const Resumes = lazy(() => import('./pages/Resumes'));
const Settings = lazy(() => import('./pages/Settings'));

function PageFallback() {
  return (
    <div className="flex items-center justify-center min-h-[40vh] text-sm text-slate-500 dark:text-slate-400">
      Loading workspace...
    </div>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <PlaceTrackProvider>
            <BrowserRouter basename={import.meta.env.BASE_URL}>
              <Suspense fallback={<PageFallback />}>
                <Routes>
                  {/* Public Auth Routes */}
                  <Route path="/login" element={<Login />} />
                  <Route path="/signup" element={<Signup />} />
                  <Route path="/forgot-password" element={<ForgotPassword />} />
                  <Route path="/reset-password" element={<ResetPassword />} />

                  {/* Protected Application Routes */}
                  <Route element={<ProtectedRoute />}>
                    <Route element={<AppLayout />}>
                      <Route path="/" element={<Dashboard />} />
                      <Route path="/applications" element={<Applications />} />
                      <Route path="/interviews" element={<Interviews />} />
                      <Route path="/calendar" element={<Calendar />} />
                      <Route path="/preparation" element={<Preparation />} />
                      <Route path="/analytics" element={<Analytics />} />
                      <Route path="/resumes" element={<Resumes />} />
                      <Route path="/settings" element={<Settings />} />
                    </Route>
                  </Route>

                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </Suspense>
            </BrowserRouter>
          </PlaceTrackProvider>
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}
