import { useState, useEffect } from 'react';
import Header from './components/Header';
import Footer from './components/Footer';
import Login from './pages/Login';
import AdminLogin from './pages/AdminLogin';
import PatientPage from './pages/PatientPage';
import PatientDashboard from './pages/PatientDashboard';
import DoctorPage from './pages/DoctorPage';
import AppointmentsPage from './pages/AppointmentsPage';
import BillingPage from "./pages/BillingPage";
import AdminDashboard from "./pages/AdminDashboard";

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

  const getTabFromPath = () => {
    const path = window.location.pathname.replace('/', '').toLowerCase();
    return path || 'dashboard';
  };

  const [activeTab, setActiveTab] = useState(getTabFromPath);
  const isAdminRoute = window.location.pathname === '/admin';

  useEffect(() => {
    const handlePopState = () => {
      setActiveTab(getTabFromPath());
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const handleTabChange = (tab) => {
    setActiveTab(tab);
    const newPath = tab === 'dashboard' ? '/' : `/${tab}`;
    if (window.location.pathname !== newPath) {
      window.history.pushState({}, '', newPath);
    }
  };

  const handleLoginSuccess = (userData) => {
    setUser(userData);
    const role = userData?.role?.toLowerCase();
    
    if (role === 'admin') {
      handleTabChange('admin');
    } else if (role === 'doctor') {
      handleTabChange('appointments');
    } else {
      handleTabChange('dashboard');
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    localStorage.removeItem('role');
    setUser(null);
    window.location.pathname = '/';
  };

  if (!user) {
    if (isAdminRoute) {
      return (
        <div className="min-h-screen bg-gray-50 flex flex-col justify-between">
          <AdminLogin onLoginSuccess={handleLoginSuccess} />
        </div>
      );
    }
    return <Login onLoginSuccess={handleLoginSuccess} />;
  }

  const renderContent = () => {
    const userRole = (user?.role || '').toLowerCase();

    // 1. Explicit Tab Routes
    if (activeTab === 'appointments' || activeTab === 'patient-appointments') {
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

    // 2. Default Dashboard routes based on User Role
    if (userRole === 'admin') {
      return <AdminDashboard user={user} />;
    }
    if (userRole === 'doctor') {
      return <AppointmentsPage user={user} />;
    }
    
    return <PatientDashboard user={user} />;
  };

  return (
    <div className="min-h-screen flex flex-col bg-gray-50 text-gray-800">
      <Header
        user={user}
        onLogout={handleLogout}
        activeTab={activeTab}
        setActiveTab={handleTabChange}
      />
      <main className="flex-grow">{renderContent()}</main>
      <Footer />
    </div>
  );
}