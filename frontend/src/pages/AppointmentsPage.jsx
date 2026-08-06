import { useState, useEffect, useCallback } from 'react';
import BookAppointmentModal from '../components/BookAppointmentModal';
import AddMedicalRecordModal from '../components/AddMedicalRecordModal';
import MedicalRecordsModal from '../components/MedicalRecordsModal';
import Pagination from '../components/Pagination';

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
      if (searchTerm) queryParams.append('search', searchTerm);
      if (filterStatus) queryParams.append('status', filterStatus);
      queryParams.append('page', page);
      queryParams.append('limit', 10);

      const response = await fetch(`/api/appointments?${queryParams.toString()}`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!response.ok) throw new Error('Failed to fetch appointments');

      const data = await response.json();

      if (data.success) {
        setAppointments(data.data || []);
        if (data.pagination) {
          setPagination(data.pagination);
        }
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
  }, [searchTerm, filterStatus, page]);

  useEffect(() => {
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

      if (response.ok) {
        fetchAppointments();
      } else {
        alert('Failed to update appointment status.');
      }
    } catch (err) {
      console.error(err);
      alert('Error updating status.');
    }
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case 'confirmed':
        return 'bg-green-100 text-green-800 border-green-200';
      case 'cancelled':
        return 'bg-red-100 text-red-800 border-red-200';
      case 'completed':
        return 'bg-blue-100 text-blue-800 border-blue-200';
      default:
        return 'bg-yellow-100 text-yellow-800 border-yellow-200';
    }
  };

  const isDoctorOrAdmin =
    user?.role?.toLowerCase() === 'doctor' || user?.role?.toLowerCase() === 'admin';

  return (
    <div className="max-w-6xl mx-auto p-6 space-y-6">
      {/* Header Section */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-gray-200 pb-5">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Appointment Management</h1>
          <p className="text-sm text-gray-500 mt-1">
            Book, manage, and attach medical records to patient visits
          </p>
        </div>

        <button
          onClick={() => setIsBookModalOpen(true)}
          className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium transition-colors cursor-pointer"
        >
          + Book Appointment
        </button>
      </div>

      <div className="flex flex-col sm:flex-row gap-4 bg-white p-4 rounded-xl border border-gray-200 shadow-xs">
        <div className="flex-1">
          <input
            type="text"
            placeholder="Search by patient name or doctor name..."
            value={searchTerm}
            onChange={handleSearchChange}
            className="w-full px-4 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-gray-500 whitespace-nowrap">
            Status:
          </span>
          <select
            value={filterStatus}
            onChange={handleStatusFilterChange}
            className="px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
          >
            <option value="">All Statuses</option>
            <option value="pending">Pending</option>
            <option value="confirmed">Confirmed</option>
            <option value="completed">Completed</option>
            <option value="cancelled">Cancelled</option>
          </select>
        </div>
      </div>

      {error && (
        <div className="bg-red-50 border-l-4 border-red-500 p-4 rounded-md text-red-700 text-sm">
          {error}
        </div>
      )}

      
      {loading ? (
        <div className="flex justify-center items-center py-16 bg-white rounded-xl border border-gray-200 shadow-xs">
          <div className="flex items-center gap-3 text-blue-600 font-medium text-sm">
            <div className="w-6 h-6 border-2 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
            Loading appointments...
          </div>
        </div>
      ) : appointments.length === 0 ? (
        <div className="text-center py-12 bg-white rounded-xl border border-gray-200">
          <p className="text-gray-500 text-sm">No appointments found.</p>
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-gray-200 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-gray-50 border-b text-xs font-semibold text-gray-600 uppercase tracking-wider">
                  <th className="p-4">Patient</th>
                  <th className="p-4">Doctor</th>
                  <th className="p-4">Date & Slot</th>
                  <th className="p-4">Reason</th>
                  <th className="p-4">Status</th>
                  <th className="p-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-sm">
                {appointments.map((app) => (
                  <tr key={app._id} className="hover:bg-gray-50/50">
                    <td className="p-4 font-semibold text-gray-900">
                      <div>{app.patient?.name || 'N/A'}</div>
                      <button
                        onClick={() =>
                          setSelectedPatientForHistory({
                            id: app.patient?._id || app.patient,
                            name: app.patient?.name,
                          })
                        }
                        className="text-xs text-blue-600 hover:underline mt-0.5 block cursor-pointer"
                      >
                        View History
                      </button>
                    </td>
                    <td className="p-4 text-gray-700">
                      {app.doctor?.name || 'N/A'}
                      <span className="block text-xs text-gray-400">
                        {app.doctor?.specialization}
                      </span>
                    </td>
                    <td className="p-4 text-gray-700">
                      <div>{app.date}</div>
                      <div className="text-xs text-gray-500">{app.timeSlot}</div>
                    </td>
                    <td className="p-4 text-gray-600 text-xs">{app.reason}</td>
                    <td className="p-4">
                      <span
                        className={`inline-block px-2.5 py-1 text-xs font-semibold rounded-full border ${getStatusBadge(
                          app.status
                        )}`}
                      >
                        {app.status ? app.status.toUpperCase() : 'PENDING'}
                      </span>
                    </td>
                    <td className="p-4 text-right space-x-2">
                      {app.status === 'pending' && (
                        <button
                          onClick={() => handleStatusChange(app._id, 'confirmed')}
                          className="px-2.5 py-1 text-xs font-medium bg-green-50 text-green-700 border border-green-200 rounded hover:bg-green-100 cursor-pointer"
                        >
                          Approve
                        </button>
                      )}

                      {/* Doctor / Admin option to add visit medical record */}
                      {isDoctorOrAdmin && app.status !== 'cancelled' && (
                        <button
                          onClick={() => setSelectedAppointmentForRecord(app)}
                          className="px-2.5 py-1 text-xs font-medium bg-purple-50 text-purple-700 border border-purple-200 rounded hover:bg-purple-100 cursor-pointer"
                        >
                          + Record
                        </button>
                      )}

                      {app.status !== 'completed' && app.status !== 'cancelled' && (
                        <button
                          onClick={() => handleStatusChange(app._id, 'cancelled')}
                          className="px-2.5 py-1 text-xs font-medium bg-red-50 text-red-700 border border-red-200 rounded hover:bg-red-100 cursor-pointer"
                        >
                          Cancel
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Pagination Controls */}
      <Pagination
        pagination={pagination}
        onPageChange={(newPage) => setPage(newPage)}
      />

      {/* Book Appointment Modal */}
      <BookAppointmentModal
        isOpen={isBookModalOpen}
        onClose={() => setIsBookModalOpen(false)}
        onAppointmentBooked={fetchAppointments}
      />

      {/* Add Medical Record Modal */}
      <AddMedicalRecordModal
        isOpen={Boolean(selectedAppointmentForRecord)}
        onClose={() => setSelectedAppointmentForRecord(null)}
        appointment={selectedAppointmentForRecord}
        onRecordAdded={fetchAppointments}
      />

      {/* Patient Medical History Modal */}
      <MedicalRecordsModal
        isOpen={Boolean(selectedPatientForHistory)}
        onClose={() => setSelectedPatientForHistory(null)}
        patientId={selectedPatientForHistory?.id}
        patientName={selectedPatientForHistory?.name}
      />
    </div>
  );
}