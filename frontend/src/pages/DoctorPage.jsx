import { useState, useEffect, useCallback } from 'react';
import AddDoctorModal from '../components/AddDoctorModal';
import EditDoctorModal from '../components/EditDoctorModal';
import Pagination from '../components/Pagination';

export default function DoctorPage({ user }) {
  const [doctors, setDoctors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingDoctor, setEditingDoctor] = useState(null);

  
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedDept, setSelectedDept] = useState('');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({
    total: 0,
    page: 1,
    limit: 10,
    totalPages: 1,
  });

  
  const handleSearchChange = (e) => {
    setSearchTerm(e.target.value);
    setPage(1);
  };


  const handleDeptChange = (e) => {
    setSelectedDept(e.target.value);
    setPage(1);
  };

  const fetchDoctors = useCallback(async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem('token');

      
      const queryParams = new URLSearchParams();
      if (searchTerm) queryParams.append('search', searchTerm);
      queryParams.append('page', page);
      queryParams.append('limit', 10);

      const response = await fetch(`/api/doctors?${queryParams.toString()}`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await response.json();

      if (data.success) {
        setDoctors(data.data || []);
        if (data.pagination) {
          setPagination(data.pagination);
        }
        setError('');
      } else if (Array.isArray(data)) {
        
        setDoctors(data);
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
  }, [searchTerm, page]);

  useEffect(() => {
    fetchDoctors();
  }, [fetchDoctors]);

  const handleDeleteDoctor = async (id) => {
    if (!window.confirm('Are you sure you want to delete this doctor?')) return;

    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`/api/doctors/${id}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${token}`,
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
    if (!selectedDept) return true;
    return doc.department?.toLowerCase() === selectedDept.toLowerCase();
  });

  const departments = [...new Set(doctors.map((d) => d.department).filter(Boolean))];
  const isAdmin = user?.role?.toLowerCase() === 'admin';

  return (
    <div className="max-w-6xl mx-auto p-6 space-y-6">
      
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-gray-200 pb-5">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 tracking-tight">
            Doctor Directory
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            Manage registered doctors and view schedules
          </p>
        </div>

        {isAdmin && (
          <button
            onClick={() => setIsModalOpen(true)}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium transition-colors cursor-pointer shadow-xs"
          >
            + Add New Doctor
          </button>
        )}
      </div>

      
      <div className="flex flex-col sm:flex-row gap-4 bg-white p-4 rounded-xl border border-gray-200 shadow-xs">
        <div className="flex-1">
          <input
            type="text"
            placeholder="Search by name, ID, or specialization..."
            value={searchTerm}
            onChange={handleSearchChange}
            className="w-full px-4 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        {departments.length > 0 && (
          <select
            value={selectedDept}
            onChange={handleDeptChange}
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

      {loading ? (
        <div className="flex justify-center items-center py-16 bg-white rounded-xl border border-gray-200 shadow-xs">
          <div className="flex items-center gap-3 text-blue-600 font-medium text-sm">
            <div className="w-6 h-6 border-2 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
            Loading doctors...
          </div>
        </div>
      ) : filteredDoctors.length === 0 ? (
        <div className="text-center py-12 bg-white rounded-xl border border-gray-200 shadow-xs">
          <p className="text-gray-500 text-sm">No doctors match your filter criteria.</p>
        </div>
      ) : (
  
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredDoctors.map((doc) => (
            <div
              key={doc._id}
              className="bg-white border border-gray-200 rounded-xl p-5 shadow-xs hover:shadow-md transition-shadow flex flex-col justify-between space-y-4"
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

                  {isAdmin && (
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => setEditingDoctor(doc)}
                        className="text-blue-600 hover:text-blue-800 text-xs font-semibold px-2 py-1 bg-blue-50 rounded border border-blue-200 transition-colors cursor-pointer"
                        title="Edit Doctor"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => handleDeleteDoctor(doc._id)}
                        className="text-red-500 hover:text-red-700 text-xs font-semibold px-2 py-1 bg-red-50 rounded border border-red-200 transition-colors cursor-pointer"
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

      {/* Pagination Controls */}
      <Pagination
        pagination={pagination}
        onPageChange={(newPage) => setPage(newPage)}
      />

      {/* Modals */}
      <AddDoctorModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onDoctorAdded={fetchDoctors}
      />

      <EditDoctorModal
        isOpen={Boolean(editingDoctor)}
        doctor={editingDoctor}
        onClose={() => setEditingDoctor(null)}
        onDoctorUpdated={fetchDoctors}
      />
    </div>
  );
}