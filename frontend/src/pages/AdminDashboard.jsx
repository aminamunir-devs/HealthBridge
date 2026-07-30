import  { useState } from 'react';
import PatientPage from './PatientPage';

export default function AdminDashboard() {
  const [activeTab, setActiveTab] = useState('patients'); // 'patients' or 'doctors'

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Admin Tab Navigation */}
      <div className="bg-white border-b border-gray-200 px-6 py-3 shadow-xs">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div className="flex space-x-2">
            <button
              onClick={() => setActiveTab('patients')}
              className={`px-4 py-2 rounded-lg text-sm font-semibold transition cursor-pointer ${
                activeTab === 'patients'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              👥 Manage Patients
            </button>

            <button
              onClick={() => setActiveTab('doctors')}
              className={`px-4 py-2 rounded-lg text-sm font-semibold transition cursor-pointer ${
                activeTab === 'doctors'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              🩺 Manage Doctors / Staff
            </button>
          </div>

          <span className="text-xs px-3 py-1 rounded-full bg-purple-100 text-purple-700 font-bold uppercase tracking-wider">
            Admin Full Access Mode
          </span>
        </div>
      </div>

      {/* Tab Content */}
      <div className="p-4">
        {activeTab === 'patients' ? (
          <PatientPage />
        ) : (
          <div className="max-w-6xl mx-auto bg-white p-8 rounded-xl shadow-xs border border-gray-100 mt-4 text-center">
            <h2 className="text-xl font-bold text-gray-800">Doctor Directory Management</h2>
            <p className="text-gray-500 text-sm mt-1">
              Here Admin can view all registered Doctors and System Staff.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}