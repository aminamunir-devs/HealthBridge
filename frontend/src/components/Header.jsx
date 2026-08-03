export default function Header({ user, onLogout, activeTab, setActiveTab }) {
  return (
    <header className="bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between shadow-sm">
      <div className="flex items-center gap-6">
        <h1 className="text-xl font-bold text-blue-600">HealthBridge</h1>
        
        <nav className="flex gap-4 text-sm font-medium">
          <button
            onClick={() => setActiveTab('dashboard')}
            className={`px-3 py-1.5 rounded-lg transition-colors ${
              activeTab === 'dashboard' ? 'bg-blue-50 text-blue-600' : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            Dashboard
          </button>
          
          <button
            onClick={() => setActiveTab('appointments')}
            className={`px-3 py-1.5 rounded-lg transition-colors ${
              activeTab === 'appointments' ? 'bg-blue-50 text-blue-600' : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            Appointments
          </button>

          {(user?.role === 'Admin' || user?.role === 'Doctor') && (
            <button
              onClick={() => setActiveTab('patients')}
              className={`px-3 py-1.5 rounded-lg transition-colors ${
                activeTab === 'patients' ? 'bg-blue-50 text-blue-600' : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              Patients
            </button>
          )}

          {user?.role === 'Admin' && (
            <button
              onClick={() => setActiveTab('doctors')}
              className={`px-3 py-1.5 rounded-lg transition-colors ${
                activeTab === 'doctors' ? 'bg-blue-50 text-blue-600' : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              Doctors
            </button>
          )}
        </nav>
      </div>

      <div className="flex items-center gap-4">
        <span className="text-sm font-semibold text-gray-700">
          {user?.name || user?.email} ({user?.role})
        </span>
        <button
          onClick={onLogout}
          className="px-3 py-1.5 text-sm bg-red-50 text-red-600 border border-red-200 rounded-lg hover:bg-red-100 transition-colors"
        >
          Logout
        </button>
      </div>
    </header>
  );
}