import { useState, useEffect } from 'react';
import AddDoctorModal from '../components/AddDoctorModal';
import EditDoctorModal from '../components/EditDoctorModal'; // 1. Import Edit Modal

export default function DoctorPage({ user }) {
  const [doctors, setDoctors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  
  // Modals state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingDoctor, setEditingDoctor] = useState(null); // 2. Selected doctor state for edit

  const [searchTerm, setSearchTerm] = useState('');
  const [selectedDept, setSelectedDept] = useState('');

  const fetchDoctors = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');

      const response = await fetch('/api/doctors', {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      const data = await response.json();

      if (Array.isArray(data)) {
        setDoctors(data);
        setError('');
      } else if (data.success && data.data) {
        setDoctors(data.data);
        setError('');
      } else {
        setError(data.message || 'Failed to load doctors');
      }
    } catch (err) {
      console.error(err);
      setError('Server connection error. Please try again.');
    } finally {
      setLoading(false);
    }
  };
useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchDoctors();
  }, []);

  const handleDeleteDoctor = async (id) => {
    if (!window.confirm('Are you sure you want to delete this doctor?')) return;

    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`/api/doctors/${id}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      if (response.ok) {
        fetchDoctors();
      } else {
        const data = await response.json();
        alert(data.message || 'Failed to delete doctor');
      }
    } catch (err) {
      console.error(err);
      alert('Error deleting doctor');
    }
  };

  const filteredDoctors = doctors.filter((doc) => {
    const matchesSearch =
      doc.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      doc.specialization?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      doc.department?.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesDept = selectedDept
      ? doc.department?.toLowerCase() === selectedDept.toLowerCase()
      : true;

    return matchesSearch && matchesDept;
  });

  const departments = [...new Set(doctors.map((d) => d.department).filter(Boolean))];

  if (loading) {
    return (
      <div className="flex justify-center items-center min-h-[400px]">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-gray-200 pb-5">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 tracking-tight">
            Doctor Directory
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            Showing {filteredDoctors.length} of {doctors.length} registered doctors
          </p>
        </div>

        {user?.role === 'Admin' && (
          <button
            onClick={() => setIsModalOpen(true)}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium transition-colors cursor-pointer shadow-sm"
          >
            + Add New Doctor
          </button>
        )}
      </div>

      {/* Search and Filters */}
      <div className="flex flex-col sm:flex-row gap-4 bg-white p-4 rounded-xl border border-gray-200 shadow-sm">
        <div className="flex-1">
          <input
            type="text"
            placeholder="Search by name, specialization, or department..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full px-4 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        {departments.length > 0 && (
          <select
            value={selectedDept}
            onChange={(e) => setSelectedDept(e.target.value)}
            className="px-4 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
          >
            <option value="">All Departments</option>
            {departments.map((dept) => (
              <option key={dept} value={dept}>
                {dept}
              </option>
            ))}
          </select>
        )}
      </div>

      {error && (
        <div className="bg-red-50 border-l-4 border-red-500 p-4 rounded-md">
          <p className="text-red-700 text-sm font-medium">{error}</p>
        </div>
      )}

      {/* Doctors Grid */}
      {filteredDoctors.length === 0 ? (
        <div className="text-center py-12 bg-white rounded-xl border border-gray-200 shadow-sm">
          <p className="text-gray-500 text-sm">No doctors match your filter criteria.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredDoctors.map((doc) => (
            <div
              key={doc._id}
              className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between space-y-4"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center font-bold text-lg flex-shrink-0">
                      {doc.name ? doc.name.charAt(0).toUpperCase() : 'D'}
                    </div>
                    <div className="overflow-hidden">
                      <h2 className="text-base font-semibold text-gray-900 truncate">
                        {doc.name}
                      </h2>
                      <p className="text-xs font-medium text-blue-600 truncate">
                        {doc.specialization || 'General Physician'}
                      </p>
                      {doc.department && (
                        <p className="text-xs text-gray-400 truncate">
                          Dept: {doc.department}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* 3. Action Buttons (Edit & Delete) for Admin */}
                  {user?.role === 'Admin' && (
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => setEditingDoctor(doc)}
                        className="text-blue-600 hover:text-blue-800 text-xs font-semibold px-2 py-1 bg-blue-50 rounded border border-blue-200 transition-colors"
                        title="Edit Doctor"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => handleDeleteDoctor(doc._id)}
                        className="text-red-500 hover:text-red-700 text-xs font-semibold px-2 py-1 bg-red-50 rounded border border-red-200 transition-colors"
                        title="Delete Doctor"
                      >
                        Delete
                      </button>
                    </div>
                  )}
                </div>

                <div className="mt-4 space-y-1.5 text-xs text-gray-600 border-t border-gray-100 pt-3">
                  <p className="truncate">
                    <strong className="text-gray-700">Email:</strong> {doc.email}
                  </p>
                  {doc.contact && (
                    <p>
                      <strong className="text-gray-700">Contact:</strong> {doc.contact}
                    </p>
                  )}
                  {doc.availability && (
                    <div className="mt-2 bg-gray-50 p-2 rounded border border-gray-100">
                      <span className="font-semibold text-gray-700 block mb-0.5">
                        🗓️ Availability:
                      </span>
                      <span className="text-gray-600">
                        {Array.isArray(doc.availability)
                          ? doc.availability.join(', ')
                          : doc.availability}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-gray-100 pt-3">
                <span className="inline-block px-2.5 py-0.5 text-xs font-semibold bg-green-50 text-green-700 rounded-full">
                  Doctor
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add Doctor Modal */}
      <AddDoctorModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onDoctorAdded={fetchDoctors}
      />

      {/* 4. Render Edit Doctor Modal */}
      <EditDoctorModal
        isOpen={Boolean(editingDoctor)}
        doctor={editingDoctor}
        onClose={() => setEditingDoctor(null)}
        onDoctorUpdated={fetchDoctors}
      />
    </div>
  );
}