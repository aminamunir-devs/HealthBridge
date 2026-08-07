import { useState, useEffect, useCallback } from "react";
import PatientList from "../components/PatientList";
import PatientFormModal from "../components/PatientFormModal";
import DeleteModal from "../components/DeleteModal";
import Pagination from "../components/Pagination";
import useDebounce from "../hooks/useDebounce";
import Alert from '../components/Alert';

export default function PatientPage({ user }) {
  const [patients, setPatients] = useState([]);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({
    total: 0,
    page: 1,
    limit: 10,
    totalPages: 1,
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [showFormModal, setShowFormModal] = useState(false);
  const [deleteId, setDeleteId] = useState(null);

  const initialFormState = {
    _id: "",
    name: "",
    email: "",
    password: "",
    age: "",
    gender: "Male",
    contact: "",
    medicalHistory: "",
    assignedDoctor: "",
  };

  const [formData, setFormData] = useState(initialFormState);

  // `search` updates on every key press so the input stays responsive.
  // `debouncedSearch` only changes once typing stops, and that is what we
  // actually send to the server.
  const debouncedSearch = useDebounce(search);

  const handleSearchChange = (value) => {
    setSearch(value);
    setPage(1);
  };

  const fetchPatients = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const token = localStorage.getItem("token");

      // Build query string with search, page, and limit
      const queryParams = new URLSearchParams();
      if (debouncedSearch) queryParams.append("search", debouncedSearch);
      queryParams.append("page", page);
      queryParams.append("limit", 10);

      const response = await fetch(`/api/patients?${queryParams.toString()}`, {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) throw new Error("Failed to fetch patients");

      const result = await response.json();

      if (result.success) {
        setPatients(result.data || []);
        if (result.pagination) {
          setPagination(result.pagination);
        }
      } else if (Array.isArray(result)) {
        // Fallback for array response
        setPatients(result);
      } else {
        setError(result.message || "Failed to load patients");
      }
    } catch (err) {
      console.error("Failed to load patients:", err);
      setError("Unable to connect to server. Please try again.");
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, page]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchPatients();
  }, [fetchPatients]);

  const refreshPatients = () => {
    fetchPatients();
  };

  const handleOpenAdd = () => {
    setFormData(initialFormState);
    setShowFormModal(true);
  };

  const handleOpenEdit = (patient) => {
    setFormData({
      _id: patient._id,
      name: patient.name || "",
      email: patient.email || "",
      password: "",
      age: patient.age || "",
      gender: patient.gender || "Male",
      contact: patient.contact || "",
      medicalHistory: patient.medicalHistory || "",
      assignedDoctor:
        typeof patient.assignedDoctor === "object"
          ? patient.assignedDoctor?._id
          : patient.assignedDoctor || "",
    });

    setShowFormModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    const token = localStorage.getItem("token");
    const isEdit = Boolean(formData._id);

    // The patient module owns patient creation now — /api/patients builds the
    // User login and the Patient profile together.
    const url = isEdit ? `/api/patients/${formData._id}` : "/api/patients";
    const method = isEdit ? "PUT" : "POST";

    const payload = { ...formData };
    delete payload._id;

    // Passwords are only set at registration, never blanked out on edit.
    if (isEdit) delete payload.password;

    try {
      const res = await fetch(url, {
        method,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      const result = await res.json();

      if (res.ok || result.success) {
        setShowFormModal(false);
        refreshPatients();
      } else {
        alert(result.message || "Operation failed");
      }
    } catch (err) {
      console.error("Save error:", err);
      alert("Error saving patient information.");
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteId) return;

    const token = localStorage.getItem("token");

    try {
      const res = await fetch(`/api/patients/${deleteId}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const result = await res.json();

      if (res.ok || result.success) {
        setDeleteId(null);
        refreshPatients();
      } else {
        alert(result.message || "Failed to delete patient");
      }
    } catch (err) {
      console.error("Delete error:", err);
      alert("Error deleting patient record.");
    }
  };

  const canAddPatient = user?.role?.toLowerCase() === "admin";

  return (
    <div className="min-h-screen bg-gray-50/50 py-6 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto space-y-6">
        
        {/* Header Banner */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-gray-200 pb-5">
          <div>
            <h1 className="text-2xl font-bold text-gray-900 tracking-tight">
              Patient Management
            </h1>
            <p className="text-sm text-gray-500 mt-1">
              Manage patient profiles, assigned doctors, and medical history.
            </p>
          </div>
        </div>

        {/* Error Alert */}
        {error && <Alert type="error">{error}</Alert>}

        {/* Main List Component Wrapper */}
        <div className="bg-white rounded-xl border border-gray-200 shadow-xs overflow-hidden">
          <PatientList
            patients={patients}
            search={search}
            setSearch={handleSearchChange}
            onEdit={handleOpenEdit}
            onDelete={(id) => setDeleteId(id)}
            onAddNew={canAddPatient ? handleOpenAdd : null}
            user={user}
            loading={loading}
          />
        </div>

        {/* Pagination Controls */}
        <Pagination
          pagination={pagination}
          onPageChange={(newPage) => setPage(newPage)}
        />

        {/* Form Modal (Add / Edit) */}
        <PatientFormModal
          show={showFormModal}
          onClose={() => setShowFormModal(false)}
          formData={formData}
          setFormData={setFormData}
          onSubmit={handleSubmit}
        />

        {/* Delete Confirmation Modal */}
        <DeleteModal
          isOpen={Boolean(deleteId)}
          onClose={() => setDeleteId(null)}
          onConfirm={handleDeleteConfirm}
        />
      </div>
    </div>
  );
}