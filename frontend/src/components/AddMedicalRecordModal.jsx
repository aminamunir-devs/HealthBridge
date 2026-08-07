import { useState } from 'react';

export default function AddMedicalRecordModal({ isOpen, onClose, appointment, onRecordAdded }) {
  const [diagnosis, setDiagnosis] = useState('');
  const [notes, setNotes] = useState('');
  const [medicines, setMedicines] = useState([{ name: '', dosage: '', duration: '' }]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  if (!isOpen || !appointment) return null;

  const handleMedicineChange = (index, field, value) => {
    const updated = [...medicines];
    updated[index][field] = value;
    setMedicines(updated);
  };

  const addMedicineRow = () => {
    setMedicines([...medicines, { name: '', dosage: '', duration: '' }]);
  };

  const removeMedicineRow = (index) => {
    setMedicines(medicines.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    // Blank rows are ignored, but a medicine with a name must have all three
    // fields or the server rejects the whole record.
    const filledMedicines = medicines.filter((m) => m.name.trim() !== '');
    const incomplete = filledMedicines.find(
      (m) => !m.dosage.trim() || !m.duration.trim()
    );

    if (incomplete) {
      setError(`Please add a dosage and duration for "${incomplete.name}".`);
      return;
    }

    setLoading(true);

    try {
      const token = localStorage.getItem('token');
      const payload = {
        appointmentId: appointment._id,
        patientId: appointment.patient?._id || appointment.patient,
        doctorId: appointment.doctor?._id || appointment.doctor,
        diagnosis,
        notes,
        prescribedMedicines: filledMedicines,
      };

      const response = await fetch('/api/medical-records', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      const data = await response.json();

      if (response.ok) {
        onRecordAdded();
        onClose();
      } else {
        setError(data.message || 'Failed to create medical record.');
      }
    } catch (err) {
      console.error(err);
      setError('Server error creating medical record.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-xl max-w-xl w-full p-6 max-h-[90vh] overflow-y-auto">
        <div className="flex justify-between items-center pb-3 border-b mb-4">
          <div>
            <h2 className="text-xl font-bold text-gray-900">Add Medical Record</h2>
            <p className="text-xs text-gray-500">
              Patient: {appointment.patient?.name} | Date: {appointment.date}
            </p>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 font-bold">
            ✕
          </button>
        </div>

        {error && (
          <div className="mb-4 p-3 bg-rose-50 border-l-4 border-rose-500 text-rose-700 text-xs rounded">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">Diagnosis *</label>
            <input
              type="text"
              required
              value={diagnosis}
              onChange={(e) => setDiagnosis(e.target.value)}
              placeholder="e.g. Acute Bronchitis, Hypertension"
              className="w-full px-3 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div>
            <div className="flex justify-between items-center mb-1">
              <label className="block text-xs font-semibold text-gray-700">Prescribed Medicines</label>
              <button
                type="button"
                onClick={addMedicineRow}
                className="text-xs text-blue-600 hover:underline font-semibold"
              >
                + Add Medicine
              </button>
            </div>

            {medicines.map((med, index) => (
              <div key={index} className="flex gap-2 mb-2 items-center">
                <input
                  type="text"
                  placeholder="Medicine Name"
                  value={med.name}
                  onChange={(e) => handleMedicineChange(index, 'name', e.target.value)}
                  className="w-1/3 px-2 py-1.5 border rounded text-xs focus:ring-1 focus:ring-blue-500"
                />
                <input
                  type="text"
                  placeholder="Dosage (e.g. 500mg)"
                  value={med.dosage}
                  onChange={(e) => handleMedicineChange(index, 'dosage', e.target.value)}
                  className="w-1/3 px-2 py-1.5 border rounded text-xs focus:ring-1 focus:ring-blue-500"
                />
                <input
                  type="text"
                  placeholder="Duration (e.g. 5 days)"
                  value={med.duration}
                  onChange={(e) => handleMedicineChange(index, 'duration', e.target.value)}
                  className="w-1/4 px-2 py-1.5 border rounded text-xs focus:ring-1 focus:ring-blue-500"
                />
                {medicines.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeMedicineRow(index)}
                    className="text-rose-500 hover:text-rose-700 text-xs font-bold px-1"
                  >
                    ✕
                  </button>
                )}
              </div>
            ))}
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">Clinical Notes</label>
            <textarea
              rows="3"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Additional observations, follow-up instructions..."
              className="w-full px-3 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
            ></textarea>
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border rounded-lg text-sm font-medium text-gray-600 hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 disabled:opacity-50"
            >
              {loading ? 'Saving...' : 'Save Record'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}