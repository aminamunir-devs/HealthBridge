import { useState, useEffect, useCallback } from 'react';
import BookAppointmentModal from '../components/BookAppointmentModal';
import AddMedicalRecordModal from '../components/AddMedicalRecordModal';
import MedicalRecordsModal from '../components/MedicalRecordsModal';
import Pagination from '../components/Pagination';
import useDebounce from '../hooks/useDebounce';
import Alert from '../components/Alert';

export default function AppointmentsPage({ user }) {
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [isBookModalOpen, setIsBookModalOpen] = useState(false);

  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({
    total: 0,
    page: 1,
    limit: 10,
    totalPages: 1,
  });

  const [selectedAppointmentForRecord, setSelectedAppointmentForRecord] = useState(null);
  const [selectedPatientForHistory, setSelectedPatientForHistory] = useState(null);

  const debouncedSearch = useDebounce(searchTerm);

  const handleSearchChange = (e) => {
    setSearchTerm(e.target.value);
    setPage(1);
  };

  const handleStatusFilterChange = (e) => {
    setFilterStatus(e.target.value);
    setPage(1);
  };

  const fetchAppointments = useCallback(async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem('token');
      const queryParams = new URLSearchParams();

      if (debouncedSearch) queryParams.append('search', debouncedSearch);
      if (filterStatus) queryParams.append('status', filterStatus);

      queryParams.append('page', page);
      queryParams.append('limit', 10);

      const response = await fetch(`/api/appointments?${queryParams.toString()}`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!response.ok) throw new Error('Failed to fetch appointments');

      const data = await response.json();

      // A doctor only receives their own appointments from the server now,
      // so whatever comes back is exactly what we display.
      if (data.success) {
        setAppointments(data.data || []);
        if (data.pagination) setPagination(data.pagination);
        setError('');
      } else if (Array.isArray(data)) {
        setAppointments(data);
        setError('');
      } else {
        setError(data.message || 'Failed to load appointments');
      }
    } catch (err) {
      console.error(err);
      setError('Failed to load appointments.');
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, filterStatus, page]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchAppointments();
  }, [fetchAppointments]);

  const handleStatusChange = async (id, newStatus) => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`/api/appointments/${id}/status`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ status: newStatus }),
      });

      const data = await response.json();

      if (response.ok) {
        fetchAppointments();
      } else {
        // Show the server's reason (slot taken, not authorized) instead of a
        // generic message the user can do nothing with.
        alert(data.message || 'Failed to update appointment status.');
      }
    } catch (err) {
      console.error(err);
      alert('Error updating status.');
    }
  };

  const handleCancelOwn = (id) => {
    if (window.confirm('Cancel this appointment?')) {
      handleStatusChange(id, 'cancelled');
    }
  };

  const getStatusBadge = (status) => {
    switch (status?.toLowerCase()) {
      case 'confirmed':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      case 'cancelled':
        return 'bg-rose-50 text-rose-700 border-rose-200';
      case 'completed':
        return 'bg-blue-50 text-blue-700 border-blue-200';
      default:
        return 'bg-amber-50 text-amber-700 border-amber-200';
    }
  };

  const isDoctorOrAdmin =
    user?.role?.toLowerCase() === 'doctor' || user?.role?.toLowerCase() === 'admin';

  // A patient may call off their own visit but not confirm or complete it.
  // The server enforces the same rule; this just keeps the UI honest.
  const isPatient = user?.role?.toLowerCase() === 'patient';
  const canPatientCancel = (apt) =>
    isPatient && ['pending', 'confirmed'].includes(apt.status);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Header Section */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-gray-200 pb-5">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 tracking-tight">
            Appointment Management
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            Book, manage, and attach medical records to patient visits.
          </p>
        </div>

        <button
          onClick={() => setIsBookModalOpen(true)}
          className="w-full sm:w-auto inline-flex justify-center items-center px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-semibold shadow-xs transition-colors cursor-pointer"
        >
          <svg className="w-4 h-4 mr-1.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4" />
          </svg>
          Book Appointment
        </button>
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-col sm:flex-row gap-3 bg-white p-4 rounded-xl border border-gray-200 shadow-xs">
        <div className="flex-1 relative">
          <input
            type="text"
            placeholder="Search by patient or doctor name..."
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

        <div className="flex items-center gap-2 sm:w-52">
          <select
            value={filterStatus}
            onChange={handleStatusFilterChange}
            className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white transition"
          >
            <option value="">All Statuses</option>
            <option value="pending">Pending</option>
            <option value="confirmed">Confirmed</option>
            <option value="completed">Completed</option>
            <option value="cancelled">Cancelled</option>
          </select>
        </div>
      </div>

      {/* Error Alert */}
      {error && <Alert type="error">{error}</Alert>}

      {/* Main Content Area */}
      {loading ? (
        <div className="flex justify-center items-center py-20 bg-white rounded-xl border border-gray-200 shadow-xs">
          <div className="flex items-center gap-3 text-blue-600 font-medium text-sm">
            <div className="w-6 h-6 border-2 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
            Loading appointments...
          </div>
        </div>
      ) : appointments.length === 0 ? (
        <div className="text-center py-16 bg-white rounded-xl border border-gray-200">
          <svg className="mx-auto h-12 w-12 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
          </svg>
          <p className="mt-2 text-sm text-gray-500 font-medium">No appointments found.</p>
        </div>
      ) : (
        <>
          {/* Mobile Card Layout (< md) */}
          <div className="grid grid-cols-1 gap-4 md:hidden">
            {appointments.map((apt) => (
              <div key={apt._id} className="bg-white p-4 rounded-xl border border-gray-200 shadow-xs space-y-3">
                <div className="flex justify-between items-start">
                  <div>
                    <h3 className="font-semibold text-gray-900 text-base">
                      {apt.patient?.name || apt.patientName || 'N/A'}
                    </h3>
                    <p className="text-xs text-blue-600 font-medium mt-0.5">
                      Doctor: {apt.doctor?.name || apt.doctorName || 'Unassigned'}
                    </p>
                  </div>
                  <span className={`px-2.5 py-1 text-xs font-semibold rounded-full border ${getStatusBadge(apt.status)}`}>
                    {apt.status ? apt.status.toUpperCase() : 'PENDING'}
                  </span>
                </div>

                <div className="text-xs text-gray-600 space-y-1 border-t border-b border-gray-100 py-2">
                  <p><span className="font-medium text-gray-700">Date:</span> {apt.date ? new Date(apt.date).toLocaleDateString() : 'N/A'}</p>
                  <p><span className="font-medium text-gray-700">Time:</span> {apt.time || apt.timeSlot || 'N/A'}</p>
                  {apt.reason && <p><span className="font-medium text-gray-700">Reason:</span> {apt.reason}</p>}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  {isDoctorOrAdmin && (
                    <select
                      value={apt.status || 'pending'}
                      onChange={(e) => handleStatusChange(apt._id, e.target.value)}
                      className="text-xs border border-gray-300 rounded px-2 py-1 bg-white focus:ring-1 focus:ring-blue-500"
                    >
                      <option value="pending">Pending</option>
                      <option value="confirmed">Confirmed</option>
                      <option value="completed">Completed</option>
                      <option value="cancelled">Cancelled</option>
                    </select>
                  )}

                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => setSelectedPatientForHistory(apt.patient)}
                      className="text-xs font-semibold text-gray-700 hover:text-gray-900 bg-gray-100 px-2.5 py-1 rounded border border-gray-300"
                    >
                      History
                    </button>

                    {canPatientCancel(apt) && (
                      <button
                        onClick={() => handleCancelOwn(apt._id)}
                        className="text-xs font-semibold text-rose-600 bg-rose-50 px-2.5 py-1 rounded border border-rose-200 hover:bg-rose-100"
                      >
                        Cancel
                      </button>
                    )}

                    {isDoctorOrAdmin && (
                      <button
                        onClick={() => setSelectedAppointmentForRecord(apt)}
                        className="text-xs font-semibold text-blue-600 hover:text-blue-800 bg-blue-50 px-2.5 py-1 rounded border border-blue-200"
                      >
                        + Record
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Desktop Table View (>= md) */}
          <div className="hidden md:block bg-white rounded-xl border border-gray-200 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[700px]">
                <thead>
                  <tr className="bg-gray-50/80 border-b border-gray-200 text-xs font-semibold text-gray-500 uppercase tracking-wider">
                    <th className="px-5 py-3.5">Patient</th>
                    <th className="px-5 py-3.5">Doctor</th>
                    <th className="px-5 py-3.5">Date & Time</th>
                    <th className="px-5 py-3.5">Status</th>
                    <th className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 text-sm">
                  {appointments.map((apt) => (
                    <tr key={apt._id} className="hover:bg-gray-50/60 transition-colors">
                      <td className="px-5 py-4 font-semibold text-gray-900">
                        {apt.patient?.name || apt.patientName || 'N/A'}
                      </td>
                      <td className="px-5 py-4 text-gray-600 text-xs">
                        {apt.doctor?.name || apt.doctorName || 'Unassigned'}
                      </td>
                      <td className="px-5 py-4 text-xs text-gray-600">
                        <div className="font-medium text-gray-900">
                          {apt.date ? new Date(apt.date).toLocaleDateString() : 'N/A'}
                        </div>
                        <div className="text-gray-400">{apt.time || apt.timeSlot || ''}</div>
                      </td>
                      <td className="px-5 py-4">
                        <span className={`inline-block px-2.5 py-1 text-xs font-semibold rounded-full border ${getStatusBadge(apt.status)}`}>
                          {apt.status ? apt.status.toUpperCase() : 'PENDING'}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-right space-x-2">
                        {isDoctorOrAdmin && (
                          <select
                            value={apt.status || 'pending'}
                            onChange={(e) => handleStatusChange(apt._id, e.target.value)}
                            className="text-xs border border-gray-300 rounded px-2 py-1 bg-white focus:ring-1 focus:ring-blue-500 cursor-pointer"
                          >
                            <option value="pending">Pending</option>
                            <option value="confirmed">Confirmed</option>
                            <option value="completed">Completed</option>
                            <option value="cancelled">Cancelled</option>
                          </select>
                        )}

                        <button
                          onClick={() => setSelectedPatientForHistory(apt.patient)}
                          className="px-2.5 py-1 text-xs font-semibold bg-gray-100 text-gray-700 border border-gray-300 rounded hover:bg-gray-200 transition cursor-pointer"
                        >
                          History
                        </button>

                        {canPatientCancel(apt) && (
                          <button
                            onClick={() => handleCancelOwn(apt._id)}
                            className="px-2.5 py-1 text-xs font-semibold bg-rose-50 text-rose-600 border border-rose-200 rounded hover:bg-rose-100 transition cursor-pointer"
                          >
                            Cancel
                          </button>
                        )}

                        {isDoctorOrAdmin && (
                          <button
                            onClick={() => setSelectedAppointmentForRecord(apt)}
                            className="px-2.5 py-1 text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200 rounded hover:bg-blue-100 transition cursor-pointer"
                          >
                            + Record
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* Pagination Controls */}
      <Pagination
        pagination={pagination}
        onPageChange={(newPage) => setPage(newPage)}
      />

      {/* Modals */}
      {isBookModalOpen && (
        <BookAppointmentModal
          isOpen={isBookModalOpen}
          onClose={() => setIsBookModalOpen(false)}
          onAppointmentBooked={fetchAppointments}
          user={user}
        />
      )}

      {selectedAppointmentForRecord && (
        <AddMedicalRecordModal
          isOpen={Boolean(selectedAppointmentForRecord)}
          appointment={selectedAppointmentForRecord}
          onClose={() => setSelectedAppointmentForRecord(null)}
          onRecordAdded={() => {
            fetchAppointments();
            setSelectedAppointmentForRecord(null);
          }}
        />
      )}

      {selectedPatientForHistory && (
        <MedicalRecordsModal
          isOpen={Boolean(selectedPatientForHistory)}
          patientId={
            typeof selectedPatientForHistory === 'object'
              ? selectedPatientForHistory._id
              : selectedPatientForHistory
          }
          patientName={
            typeof selectedPatientForHistory === 'object'
              ? selectedPatientForHistory.name
              : 'Patient'
          }
          onClose={() => setSelectedPatientForHistory(null)}
        />
      )}
    </div>
  );
}