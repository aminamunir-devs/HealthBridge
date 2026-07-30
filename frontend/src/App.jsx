import  { useState } from 'react';
import Header from './components/Header';
import Footer from './components/Footer';
import Login from './pages/Login';
import AdminLogin from './pages/AdminLogin';
import PatientPage from './pages/PatientPage';
import PatientDashboard from './pages/PatientDashboard';
import AdminDashboard from './pages/AdminDashboard';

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

  const [showAdminLogin, setShowAdminLogin] = useState(false);

  const handleLoginSuccess = (userData) => {
    setUser(userData);
    setShowAdminLogin(false);
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setUser(null);
    setShowAdminLogin(false);
  };

  // 1. Unauthenticated Views
  // 1. Unauthenticated Views
  if (!user) {
    if (showAdminLogin) {
      return (
        <div className="min-h-screen bg-gray-50 flex flex-col justify-between">
          <AdminLogin onLoginSuccess={handleLoginSuccess} />
          <div className="text-center bg-gray-50 pb-8">
            <button
              onClick={() => setShowAdminLogin(false)}
              className="text-gray-500 hover:text-blue-600 text-xs font-medium underline cursor-pointer"
            >
              ← Back to Doctor / Patient Login
            </button>
          </div>
        </div>
      );
    }

    return (
      <Login
        onLoginSuccess={handleLoginSuccess}
        onGoToAdmin={() => setShowAdminLogin(true)}
      />
    );
  }

  // 2. Authenticated Views
  return (
    <div className="min-h-screen flex flex-col bg-gray-50 text-gray-800">
      <Header user={user} onLogout={handleLogout} />

      <main className="flex-grow">
        {user.role === 'Admin' && <AdminDashboard />}
        {user.role === 'Doctor' && <PatientPage />}
        {user.role === 'Patient' && <PatientDashboard user={user} />}
      </main>

      <Footer />
    </div>
  );
}