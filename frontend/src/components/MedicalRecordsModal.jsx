import { useState, useEffect } from 'react';
import Spinner from './Spinner';

export default function MedicalRecordsModal({ isOpen, onClose, patientId, patientName }) {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (isOpen && patientId) {
      const fetchRecords = async () => {
        setLoading(true);
        try {
          const token = localStorage.getItem('token');
          const res = await fetch(`/api/medical-records?patientId=${patientId}`, {
            headers: { Authorization: `Bearer ${token}` },
          });
          if (res.ok) {
            const data = await res.json();
            const recordList = Array.isArray(data) ? data : (data.data || []);
            setRecords(recordList);
          }
        } catch (err) {
          console.error('Error fetching medical records:', err);
        } finally {
          setLoading(false);
        }
      };
      fetchRecords();
    }
  }, [isOpen, patientId]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-xl max-w-2xl w-full p-6 max-h-[85vh] flex flex-col">
        <div className="flex justify-between items-center pb-4 border-b">
          <div>
            <h2 className="text-xl font-bold text-gray-900">Medical History</h2>
            <p className="text-xs text-gray-500">Patient: {patientName || 'Medical Records'}</p>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 font-bold">
            ✕
          </button>
        </div>

        <div className="overflow-y-auto flex-grow my-4 space-y-4">
          {loading ? (
            <Spinner label="Loading records..." size="sm" />
          ) : records.length === 0 ? (
            <p className="text-center py-8 text-gray-500 text-sm">No medical records found.</p>
          ) : (
            records.map((rec) => (
              <div key={rec._id} className="border border-gray-200 rounded-lg p-4 bg-gray-50 space-y-2">
                <div className="flex justify-between items-center border-b pb-2 text-xs text-gray-500">
                  <span><strong>Doctor:</strong> {rec.doctor?.name || 'N/A'}</span>
                  <span><strong>Date:</strong> {rec.createdAt ? new Date(rec.createdAt).toLocaleDateString() : 'N/A'}</span>
                </div>
                <div>
                  <span className="text-xs font-bold text-gray-700 uppercase">Diagnosis:</span>
                  <p className="text-sm font-semibold text-gray-900">{rec.diagnosis}</p>
                </div>
                {rec.prescribedMedicines?.length > 0 && (
                  <div>
                    <span className="text-xs font-bold text-gray-700 uppercase">Prescriptions:</span>
                    <ul className="list-disc list-inside text-xs text-gray-700 mt-1 space-y-0.5">
                      {rec.prescribedMedicines.map((med, i) => {
                        const isObj = typeof med === 'object' && med !== null;
                        const medName = isObj ? (med.name || med.medicineName || 'Medicine') : String(med);
                        const dosage = isObj && med.dosage ? `- ${med.dosage}` : '';
                        const duration = isObj && med.duration ? `(${med.duration})` : '';

                        return (
                          <li key={i}>
                            <strong>{medName}</strong> {dosage} {duration}
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                )}
                {(rec.clinicalNotes || rec.notes) && (
                  <div>
                    <span className="text-xs font-bold text-gray-700 uppercase">Notes:</span>
                    <p className="text-xs text-gray-600 italic">{rec.clinicalNotes || rec.notes}</p>
                  </div>
                )}
              </div>
            ))
          )}
        </div>

        <div className="flex justify-end pt-3 border-t">
          <button
            onClick={onClose}
            className="px-4 py-2 bg-gray-200 hover:bg-gray-300 rounded-lg text-sm font-medium text-gray-700"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}