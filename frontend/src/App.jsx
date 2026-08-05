import { useState } from 'react';
import Header from './components/Header';
import Footer from './components/Footer';
import Login from './pages/Login';
import AdminLogin from './pages/AdminLogin';
import PatientPage from './pages/PatientPage';
import PatientDashboard from './pages/PatientDashboard';
import DoctorPage from './pages/DoctorPage';
import AppointmentsPage from './pages/AppointmentsPage';
import BillingPage from "./pages/BillingPage";

export default function App() {
  const [user, setUser] = useState(() => {
    try {
      const savedUser = localStorage.getItem('user');
      if (savedUser && savedUser !== 'undefined') {
        return JSON.parse(savedUser);
      }
      return null;
    } catch {
      localStorage.removeItem('user');
      return null;
    }
  });

  // State to handle tab/page navigation
  const [activeTab, setActiveTab] = useState('dashboard');

  // Check if current URL is '/admin'
  const isAdminRoute = window.location.pathname === '/admin';

  const handleLoginSuccess = (userData) => {
    setUser(userData);
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setUser(null);
    window.location.pathname = '/'; // Reset path on logout
  };

  // 1. Unauthenticated Views
  if (!user) {
    // Admin login ONLY if accessed directly via http://localhost:5173/admin
    if (isAdminRoute) {
      return (
        <div className="min-h-screen bg-gray-50 flex flex-col justify-between">
          <AdminLogin onLoginSuccess={handleLoginSuccess} />
        </div>
      );
    }

    // Standard Login for Doctors & Patients (No Admin link!)
    return <Login onLoginSuccess={handleLoginSuccess} />;
  }

  // Helper to render active view based on tab and user role
  const renderContent = () => {
    if (activeTab === 'appointments') {
      return <AppointmentsPage user={user} />;
    }

    if (activeTab === 'patients') {
      return <PatientPage user={user} />;
    }

    if (activeTab === 'doctors') {
      return <DoctorPage user={user} />;
    }

    if (activeTab === 'billing') {
      return <BillingPage user={user} />;
    }

    // Default views by role
    if (user.role === 'Admin') return <DoctorPage user={user} />;
    if (user.role === 'Doctor') return <PatientPage user={user} />;
    return <PatientDashboard user={user} />;
  };

  // 2. Authenticated Views
  return (
    <div className="min-h-screen flex flex-col bg-gray-50 text-gray-800">
      <Header
        user={user}
        onLogout={handleLogout}
        activeTab={activeTab}
        setActiveTab={setActiveTab}
      />

      <main className="flex-grow">{renderContent()}</main>

      <Footer />
    </div>
  );
}