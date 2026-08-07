import { useState, useEffect, useCallback } from 'react';

export default function BookAppointmentModal({
  isOpen,
  onClose,
  onAppointmentBooked,
  user,
}) {
  const [doctors, setDoctors] = useState([]);
  const [patients, setPatients] = useState([]);
  const [slots, setSlots] = useState([]);
  const [formData, setFormData] = useState({
    doctorId: '',
    patientId: '',
    date: '',
    timeSlot: '',
    reason: '',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Patients book for themselves, so they never see a patient dropdown.
  // (They also can't load the patient list — that endpoint is staff only.)
  const isPatient = (user?.role || '').toLowerCase() === 'patient';

  const authHeaders = () => ({
    Authorization: `Bearer ${localStorage.getItem('token')}`,
  });

  useEffect(() => {
    if (!isOpen) return;

    const fetchDropdownData = async () => {
      try {
        const requests = [fetch('/api/doctors?limit=100', { headers: authHeaders() })];
        if (!isPatient) {
          requests.push(fetch('/api/patients?limit=100', { headers: authHeaders() }));
        }

        const [docRes, patRes] = await Promise.all(requests);

        if (docRes.ok) {
          const docData = await docRes.json();
          setDoctors(docData.data || []);
        }

        if (patRes?.ok) {
          const patData = await patRes.json();
          setPatients(patData.data || []);
        }
      } catch (err) {
        console.error('Error fetching dropdown data:', err);
        setError('Could not load doctors. Please try again.');
      }
    };

    fetchDropdownData();
  }, [isOpen, isPatient]);

  // Ask the server which slots that doctor still has free on that date, so
  // taken ones can be greyed out before the user tries to book them.
  const fetchSlots = useCallback(async () => {
    if (!formData.doctorId || !formData.date) {
      setSlots([]);
      return;
    }

    try {
      const res = await fetch(
        `/api/appointments/slots?doctorId=${formData.doctorId}&date=${formData.date}`,
        { headers: authHeaders() }
      );

      if (!res.ok) throw new Error('Could not load slots');

      const data = await res.json();
      setSlots(data.slots || []);
    } catch (err) {
      console.error('Error loading slots:', err);
      setSlots([]);
    }
  }, [formData.doctorId, formData.date]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchSlots();
  }, [fetchSlots]);

  if (!isOpen) return null;

  const handleChange = (e) => {
    const { name, value } = e.target;

    setFormData((prev) => ({
      ...prev,
      [name]: value,
      // Changing doctor or date can make the chosen slot invalid.
      ...(name === 'doctorId' || name === 'date' ? { timeSlot: '' } : {}),
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const payload = { ...formData };
      if (isPatient) delete payload.patientId; // the server uses your token

      const response = await fetch('/api/appointments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        body: JSON.stringify(payload),
      });

      const data = await response.json();

      if (response.ok) {
        onAppointmentBooked();
        onClose();
        setFormData({ doctorId: '', patientId: '', date: '', timeSlot: '', reason: '' });
      } else {
        setError(data.message || 'Failed to book appointment.');
        fetchSlots(); // someone may have just taken the slot
      }
    } catch (err) {
      console.error(err);
      setError('Server error while booking appointment.');
    } finally {
      setLoading(false);
    }
  };

  const readyForSlots = formData.doctorId && formData.date;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-xl max-w-lg w-full p-6 max-h-[90vh] overflow-y-auto">
        <div className="flex justify-between items-center mb-4 border-b border-gray-100 pb-3">
          <h2 className="text-xl font-bold text-gray-900">Book New Appointment</h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 font-bold cursor-pointer"
          >
            ✕
          </button>
        </div>

        {error && (
          <div className="mb-4 p-3 bg-rose-50 border-l-4 border-rose-500 text-rose-700 text-xs rounded">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {!isPatient && (
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Select Patient
              </label>
              <select
                name="patientId"
                required
                value={formData.patientId}
                onChange={handleChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 bg-white"
              >
                <option value="">-- Choose Patient --</option>
                {patients.map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">
              Select Doctor
            </label>
            <select
              name="doctorId"
              required
              value={formData.doctorId}
              onChange={handleChange}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 bg-white"
            >
              <option value="">-- Choose Doctor --</option>
              {doctors.map((d) => (
                <option key={d._id} value={d._id}>
                  {d.name} ({d.specialization || d.department})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">Date</label>
            <input
              type="date"
              name="date"
              required
              min={new Date().toISOString().split('T')[0]}
              value={formData.date}
              onChange={handleChange}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {/* Slot picker — taken slots are visibly unavailable */}
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">
              Time Slot
            </label>

            {!readyForSlots ? (
              <p className="text-xs text-gray-400 py-3 px-3 bg-gray-50 rounded-lg border border-gray-200">
                Choose a doctor and date to see available times.
              </p>
            ) : slots.length === 0 ? (
              <p className="text-xs text-gray-400 py-3 px-3 bg-gray-50 rounded-lg border border-gray-200">
                Loading available times...
              </p>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {slots.map(({ slot, available }) => (
                  <button
                    type="button"
                    key={slot}
                    disabled={!available}
                    onClick={() => setFormData((prev) => ({ ...prev, timeSlot: slot }))}
                    className={`px-2 py-2 text-xs font-medium rounded-lg border transition ${
                      formData.timeSlot === slot
                        ? 'bg-blue-600 text-white border-blue-600'
                        : available
                        ? 'bg-white text-gray-700 border-gray-300 hover:border-blue-400 hover:bg-blue-50 cursor-pointer'
                        : 'bg-gray-100 text-gray-300 border-gray-200 line-through cursor-not-allowed'
                    }`}
                  >
                    {slot.split(' - ')[0]}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">
              Reason for Visit
            </label>
            <textarea
              name="reason"
              rows="2"
              value={formData.reason}
              onChange={handleChange}
              placeholder="e.g. Regular health checkup, Fever..."
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
            ></textarea>
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-gray-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-600 hover:bg-gray-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading || !formData.timeSlot}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              {loading ? 'Booking...' : 'Confirm Booking'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
