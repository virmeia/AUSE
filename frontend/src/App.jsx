import { useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';

// Public Pages
import LandingPage from './pages/public/LandingPage';
import LegalAgreement from './pages/public/LegalAgreement';
import DataPrivacy from './pages/public/DataPrivacy';
import Login from './pages/auth/Login';
import Register from './pages/auth/Register';

// Customer Pages
import CustomerDashboard from './pages/customer/CustomerDashboard';
import NewRequest from './pages/customer/NewRequest';
import RequestDetails from './pages/customer/RequestDetails';
import Profile from './pages/customer/Profile';
import Appliances from './pages/customer/Appliances';

// Technician Pages
import TechnicianDashboard from './pages/technician/TechnicianDashboard';
import TechnicianSchedule from './pages/technician/TechnicianSchedule';
import TechnicianHistory from './pages/technician/TechnicianHistory';

// Admin Pages
import AdminDashboard from './pages/admin/AdminDashboard';
import ExportReports from './pages/admin/ExportReports';
import ManageRequests from './pages/admin/ManageRequests';
import ManageCustomers from './pages/admin/ManageCustomers';
import ManageTechnicians from './pages/admin/ManageTechnicians';
import Payments from './pages/admin/Payments';
import ManageInquiries from './pages/admin/ManageInquiries';
import ActivityLogs from './pages/admin/ActivityLogs';
import DeveloperContract from './pages/admin/DeveloperContract';

const ScrollToTop = () => {
  const { pathname, hash } = useLocation();

  useEffect(() => {
    if (hash) {
      const id = hash.replace('#', '');
      const timer = setTimeout(() => {
        const el = document.getElementById(id);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth' });
        }
      }, 50);
      return () => clearTimeout(timer);
    }

    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [pathname, hash]);

  return null;
};

function App() {
  return (
    <AuthProvider>
      <Router>
        <ScrollToTop />
        <Toaster
          position="top-right"
          toastOptions={{
            duration: 3000,
            style: {
              fontFamily: 'inherit',
              fontSize: '12px',
              fontWeight: '700',
              color: '#0f172a',
              background: '#ffffff',
              border: '1px solid #e2e8f0',
              borderRadius: '16px',
              padding: '12px 16px',
              boxShadow: '0 10px 25px -5px rgba(15, 23, 42, 0.12)',
            },
            success: {
              iconTheme: {
                primary: '#16a34a',
                secondary: '#ffffff',
              },
            },
            error: {
              iconTheme: {
                primary: '#e11d48',
                secondary: '#ffffff',
              },
            },
          }}
        />
        <Routes>
          {/* Public Routes */}
          <Route path="/" element={<LandingPage />} />
          <Route path="/legal" element={<LegalAgreement />} />
          <Route path="/privacy" element={<DataPrivacy />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />

          {/* Customer Protected Routes */}
          <Route element={<ProtectedRoute allowedRoles={['customer']} />}>
            <Route path="/customer/dashboard" element={<CustomerDashboard />} />
            <Route path="/customer/new-request" element={<NewRequest />} />
            <Route path="/customer/requests/:id" element={<RequestDetails />} />
            <Route path="/customer/profile" element={<Profile />} />
            <Route path="/customer/appliances" element={<Appliances />} />
          </Route>

          {/* Technician Protected Routes */}
          <Route element={<ProtectedRoute allowedRoles={['technician']} />}>
            <Route path="/technician/dashboard" element={<TechnicianDashboard />} />
            <Route path="/technician/schedule" element={<TechnicianSchedule />} />
            <Route path="/technician/history" element={<TechnicianHistory />} />
            <Route path="/technician/jobs" element={<Navigate to="/technician/dashboard" replace />} />
          </Route>

          {/* Admin Protected Routes */}
          <Route element={<ProtectedRoute allowedRoles={['admin']} />}>
            <Route path="/admin/dashboard" element={<AdminDashboard />} />
            <Route path="/admin/requests" element={<ManageRequests />} />
            <Route path="/admin/payments" element={<Payments />} />
            <Route path="/admin/inquiries" element={<ManageInquiries />} />
            <Route path="/admin/technicians" element={<ManageTechnicians />} />
            <Route path="/admin/customers" element={<ManageCustomers />} />
            <Route path="/admin/reports" element={<ExportReports />} />
            <Route path="/admin/activity-logs" element={<ActivityLogs />} />
            <Route path="/admin/developer-contract" element={<DeveloperContract />} />
          </Route>

          {/* Fallback */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Router>
    </AuthProvider>
  );
}

export default App;