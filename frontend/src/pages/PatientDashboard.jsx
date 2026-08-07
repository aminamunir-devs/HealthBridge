import { useState, useEffect } from "react";
import Spinner from "../components/Spinner";
import Alert from "../components/Alert";

const formatDate = (value) =>
  value ? new Date(value).toLocaleDateString() : "-";

export default function PatientDashboard({ user }) {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const fetchRecords = async () => {
      try {
        const token = localStorage.getItem("token");
        // No patientId in the query — the server works out who you are from
        // the token and returns only your records.
        const res = await fetch("/api/medical-records", {
          headers: { Authorization: `Bearer ${token}` },
        });

        if (!res.ok) throw new Error("Could not load your medical records");

        const data = await res.json();
        setRecords(data.data || []);
        setError("");
      } catch (err) {
        console.error("Medical records fetch error:", err);
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    fetchRecords();
  }, []);

  return (
    <div className="max-w-4xl mx-auto p-6 space-y-6">
      {/* Welcome Banner */}
      <div className="bg-blue-600 text-white rounded-2xl p-6 shadow-md">
        <h1 className="text-2xl font-bold">Welcome back, {user?.name}! 👋</h1>
        <p className="text-blue-100 text-sm mt-1">
          Patient Portal • View your medical details and visit history
        </p>
      </div>

      {/* Profile Overview Card */}
      <div className="bg-white rounded-xl shadow-xs border border-gray-100 p-6">
        <h2 className="text-lg font-bold text-gray-800 mb-4 border-b border-gray-100 pb-2">
          Personal Information
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
          <div>
            <span className="text-gray-500 block text-xs uppercase font-semibold">
              Full Name
            </span>
            <span className="font-medium text-gray-800">{user?.name}</span>
          </div>
          <div>
            <span className="text-gray-500 block text-xs uppercase font-semibold">
              Email Address
            </span>
            <span className="font-medium text-gray-800">{user?.email}</span>
          </div>
          <div>
            <span className="text-gray-500 block text-xs uppercase font-semibold">
              Account Role
            </span>
            <span className="inline-block mt-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-green-100 text-green-700">
              {user?.role}
            </span>
          </div>
        </div>
      </div>

      {/* Medical History — read only */}
      <div className="bg-white rounded-xl shadow-xs border border-gray-100 p-6">
        <div className="flex items-center justify-between border-b border-gray-100 pb-2 mb-4">
          <h2 className="text-lg font-bold text-gray-800">My Medical Records</h2>
          <span className="text-xs text-gray-400">Read only</span>
        </div>

        {loading ? (
          <Spinner label="Loading records..." size="sm" />
        ) : error ? (
          <Alert type="error">{error}</Alert>
        ) : records.length === 0 ? (
          <div className="py-10 text-center">
            <p className="text-sm font-medium text-gray-700">No records yet</p>
            <p className="text-xs text-gray-400 mt-1">
              Your doctor will add notes here after your visit.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {records.map((rec) => (
              <div
                key={rec._id}
                className="border border-gray-200 rounded-lg p-4 bg-gray-50/60 space-y-2"
              >
                <div className="flex justify-between items-center border-b border-gray-200 pb-2 text-xs text-gray-500">
                  <span>
                    <strong>Doctor:</strong> Dr. {rec.doctor?.name || "N/A"}
                    {rec.doctor?.specialization && (
                      <span className="text-gray-400">
                        {" "}
                        · {rec.doctor.specialization}
                      </span>
                    )}
                  </span>
                  <span>
                    <strong>Date:</strong>{" "}
                    {formatDate(rec.recordDate || rec.createdAt)}
                  </span>
                </div>

                <div>
                  <span className="text-xs font-bold text-gray-500 uppercase">
                    Diagnosis
                  </span>
                  <p className="text-sm font-semibold text-gray-900">
                    {rec.diagnosis}
                  </p>
                </div>

                {rec.prescribedMedicines?.length > 0 && (
                  <div>
                    <span className="text-xs font-bold text-gray-500 uppercase">
                      Prescription
                    </span>
                    <ul className="list-disc list-inside text-xs text-gray-700 mt-1 space-y-0.5">
                      {rec.prescribedMedicines.map((med, i) => (
                        <li key={i}>
                          <strong>{med.name}</strong>
                          {med.dosage && ` - ${med.dosage}`}
                          {med.duration && ` (${med.duration})`}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {rec.notes && (
                  <div>
                    <span className="text-xs font-bold text-gray-500 uppercase">
                      Notes
                    </span>
                    <p className="text-xs text-gray-600 italic">{rec.notes}</p>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
