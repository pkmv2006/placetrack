import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';
import { PlaceTrackProvider } from './context/PlaceTrackContext';
import AppLayout from './components/layout/AppLayout';
import Dashboard from './pages/Dashboard';
import Applications from './pages/Applications';
import Interviews from './pages/Interviews';
import Calendar from './pages/Calendar';
import Preparation from './pages/Preparation';
import Analytics from './pages/Analytics';
import Resumes from './pages/Resumes';
import Settings from './pages/Settings';

export default function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <PlaceTrackProvider>
          <BrowserRouter basename={import.meta.env.BASE_URL}>
            <Routes>
              <Route element={<AppLayout />}>
                <Route path="/" element={<Dashboard />} />
                <Route path="/applications" element={<Applications />} />
                <Route path="/interviews" element={<Interviews />} />
                <Route path="/calendar" element={<Calendar />} />
                <Route path="/preparation" element={<Preparation />} />
                <Route path="/analytics" element={<Analytics />} />
                <Route path="/resumes" element={<Resumes />} />
                <Route path="/settings" element={<Settings />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Route>
            </Routes>
          </BrowserRouter>
        </PlaceTrackProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}
