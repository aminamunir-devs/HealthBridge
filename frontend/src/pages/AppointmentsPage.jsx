import { useState, useEffect, useCallback } from 'react';
import BookAppointmentModal from '../components/BookAppointmentModal';

export default function AppointmentsPage({ user }) {
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [filterStatus, setFilterStatus] = useState('');

  const fetchAppointments = useCallback(async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch('/api/appointments', {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!response.ok) throw new Error('Failed to fetch appointments');

      const data = await response.json();
      setAppointments(data.data || []);
      setError('');
    } catch (err) {
      console.error(err);
      setError('Failed to load appointments.');
    } finally {
      setLoading(false);
    }
  }, []);

useEffect(() => {
    let ignore = false;

    const loadAppointments = async () => {
      await fetchAppointments();
    };

    if (!ignore) {
      loadAppointments();
    }

    return () => {
      ignore = true;
    };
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

  const filteredAppointments = filterStatus
    ? appointments.filter((a) => a.status === filterStatus)
    : appointments;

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

  if (loading) {
    return (
      <div className="flex justify-center items-center min-h-[400px]">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  const canManageStatus = user?.role === 'Admin' || user?.role === 'Doctor';

  return (
    <div className="max-w-6xl mx-auto p-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-gray-200 pb-5">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Appointment Management</h1>
          <p className="text-sm text-gray-500 mt-1">
            Book, manage, and track patient schedules
          </p>
        </div>

        <button
          onClick={() => setIsModalOpen(true)}
          className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium transition-colors"
        >
          + Book Appointment
        </button>
      </div>

      <div className="flex justify-between items-center bg-white p-4 rounded-xl border border-gray-200 shadow-sm">
        <span className="text-sm font-semibold text-gray-700">Filter Status:</span>
        <select
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value)}
          className="px-3 py-1.5 text-sm border rounded-lg focus:ring-2 focus:ring-blue-500 bg-white"
        >
          <option value="">All Statuses</option>
          <option value="pending">Pending</option>
          <option value="confirmed">Confirmed</option>
          <option value="completed">Completed</option>
          <option value="cancelled">Cancelled</option>
        </select>
      </div>

      {error && (
        <div className="bg-red-50 border-l-4 border-red-500 p-4 rounded-md text-red-700 text-sm">
          {error}
        </div>
      )}

      {filteredAppointments.length === 0 ? (
        <div className="text-center py-12 bg-white rounded-xl border border-gray-200">
          <p className="text-gray-500 text-sm">No appointments found.</p>
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-gray-50 border-b text-xs font-semibold text-gray-600 uppercase tracking-wider">
                  <th className="p-4">Patient</th>
                  <th className="p-4">Doctor</th>
                  <th className="p-4">Date & Slot</th>
                  <th className="p-4">Reason</th>
                  <th className="p-4">Status</th>
                  {canManageStatus && <th className="p-4 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-sm">
                {filteredAppointments.map((app) => (
                  <tr key={app._id} className="hover:bg-gray-50/50">
                    <td className="p-4 font-semibold text-gray-900">
                      {app.patient?.name || 'N/A'}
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
                    {canManageStatus && (
                      <td className="p-4 text-right space-x-2">
                        {app.status === 'pending' && (
                          <button
                            onClick={() => handleStatusChange(app._id, 'confirmed')}
                            className="px-2.5 py-1 text-xs font-medium bg-green-50 text-green-700 border border-green-200 rounded hover:bg-green-100"
                          >
                            Approve
                          </button>
                        )}
                        {app.status !== 'completed' && app.status !== 'cancelled' && (
                          <>
                            <button
                              onClick={() => handleStatusChange(app._id, 'completed')}
                              className="px-2.5 py-1 text-xs font-medium bg-blue-50 text-blue-700 border border-blue-200 rounded hover:bg-blue-100"
                            >
                              Complete
                            </button>
                            <button
                              onClick={() => handleStatusChange(app._id, 'cancelled')}
                              className="px-2.5 py-1 text-xs font-medium bg-red-50 text-red-700 border border-red-200 rounded hover:bg-red-100"
                            >
                              Cancel
                            </button>
                          </>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <BookAppointmentModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onAppointmentBooked={fetchAppointments}
      />
    </div>
  );
}