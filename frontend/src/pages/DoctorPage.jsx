import { useState, useEffect, useCallback } from 'react';
import AddDoctorModal from '../components/AddDoctorModal';
import EditDoctorModal from '../components/EditDoctorModal';
import Pagination from '../components/Pagination';
import useDebounce from '../hooks/useDebounce';
import Alert from '../components/Alert';

export default function DoctorPage({ user }) {
  const [doctors, setDoctors] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [specializations, setSpecializations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingDoctor, setEditingDoctor] = useState(null);

  const [searchTerm, setSearchTerm] = useState('');
  const [selectedDept, setSelectedDept] = useState('');
  const [selectedSpec, setSelectedSpec] = useState('');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({
    total: 0,
    page: 1,
    limit: 10,
    totalPages: 1,
  });

  const debouncedSearch = useDebounce(searchTerm);

  const handleSearchChange = (e) => {
    setSearchTerm(e.target.value);
    setPage(1);
  };

  const handleDeptChange = (e) => {
    setSelectedDept(e.target.value);
    setPage(1);
  };

  const handleSpecChange = (e) => {
    setSelectedSpec(e.target.value);
    setPage(1);
  };

  const fetchDoctors = useCallback(async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem('token');

      // Both search and department go to the server, so filtering applies to
      // the whole database instead of just the 10 rows on this page.
      const queryParams = new URLSearchParams();
      if (debouncedSearch) queryParams.append('search', debouncedSearch);
      if (selectedDept) queryParams.append('department', selectedDept);
      if (selectedSpec) queryParams.append('specialization', selectedSpec);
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
        if (data.departments) {
          setDepartments(data.departments);
        }
        if (data.specializations) {
          setSpecializations(data.specializations);
        }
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
  }, [debouncedSearch, selectedDept, selectedSpec, page]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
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

  // The server already applied search and department, so this page of rows
  // is exactly what should be displayed.
  const filteredDoctors = doctors;
  const isAdmin = user?.role?.toLowerCase() === 'admin';

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Header Section */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-gray-200 pb-5">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 tracking-tight">
            Doctor Directory
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            Manage registered doctors, specializations, and availability schedules.
          </p>
        </div>

        {isAdmin && (
          <button
            onClick={() => setIsModalOpen(true)}
            className="w-full sm:w-auto inline-flex justify-center items-center px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-semibold shadow-xs transition-colors cursor-pointer"
          >
            + Add New Doctor
          </button>
        )}
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row gap-3 bg-white p-4 rounded-xl border border-gray-200 shadow-xs">
        <div className="flex-1 relative">
          <input
            type="text"
            placeholder="Search by name, ID, or specialization..."
            value={searchTerm}
            onChange={handleSearchChange}
            className="w-full pl-9 pr-4 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 transition"
          />
          <svg
            className="w-4 h-4 text-gray-400 absolute left-3 top-3"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="2"
              d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
            />
          </svg>
        </div>

        {departments.length > 0 && (
          <div className="sm:w-60">
            <select
              value={selectedDept}
              onChange={handleDeptChange}
              className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white transition"
            >
              <option value="">All Departments</option>
              {departments.map((dept) => (
                <option key={dept} value={dept}>
                  {dept}
                </option>
              ))}
            </select>
          </div>
        )}

        {specializations.length > 0 && (
          <div className="sm:w-60">
            <select
              value={selectedSpec}
              onChange={handleSpecChange}
              className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white transition"
            >
              <option value="">All Specializations</option>
              {specializations.map((spec) => (
                <option key={spec} value={spec}>
                  {spec}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Error Alert */}
      {error && <Alert type="error">{error}</Alert>}

      {/* Main Content / Loading / Empty States */}
      {loading ? (
        <div className="flex justify-center items-center py-20 bg-white rounded-xl border border-gray-200 shadow-xs">
          <div className="flex items-center gap-3 text-blue-600 font-medium text-sm">
            <div className="w-6 h-6 border-2 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
            Loading doctors list...
          </div>
        </div>
      ) : filteredDoctors.length === 0 ? (
        <div className="text-center py-16 bg-white rounded-xl border border-gray-200">
          <svg
            className="mx-auto h-12 w-12 text-gray-300"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="1.5"
              d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
            />
          </svg>
          <p className="mt-2 text-sm text-gray-500 font-medium">
            No doctors match your filter criteria.
          </p>
        </div>
      ) : (
        /* Doctor Cards Grid */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredDoctors.map((doc) => (
            <div
              key={doc._id}
              className="bg-white border border-gray-200 rounded-xl p-5 shadow-xs hover:shadow-md transition-shadow flex flex-col justify-between space-y-4"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center font-bold text-lg flex-shrink-0">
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
                        className="text-blue-600 hover:text-blue-800 text-xs font-semibold px-2 py-1 bg-blue-50 rounded border border-blue-200 transition cursor-pointer"
                        title="Edit Doctor"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => handleDeleteDoctor(doc._id)}
                        className="text-rose-600 hover:text-rose-800 text-xs font-semibold px-2 py-1 bg-rose-50 rounded border border-rose-200 transition cursor-pointer"
                        title="Delete Doctor"
                      >
                        Delete
                      </button>
                    </div>
                  )}
                </div>

                <div className="mt-4 space-y-1.5 text-xs text-gray-600 border-t border-gray-100 pt-3">
                  <p className="truncate">
                    <strong className="text-gray-700">Email:</strong>{' '}
                    {doc.email || 'N/A'}
                  </p>
                  {(doc.contact || doc.phone) && (
                    <p>
                      <strong className="text-gray-700">Contact:</strong>{' '}
                      {doc.contact || doc.phone}
                    </p>
                  )}
                  {doc.availability && (
                    <div className="mt-2 bg-gray-50 p-2.5 rounded-lg border border-gray-100">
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
                <span className="inline-block px-2.5 py-0.5 text-xs font-semibold bg-emerald-50 text-emerald-700 rounded-full border border-emerald-200">
                  Active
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