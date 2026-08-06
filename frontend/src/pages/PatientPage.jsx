import { useState, useEffect } from "react";
import PatientList from "../components/PatientList";
import PatientFormModal from "../components/PatientFormModal";
import DeleteModal from "../components/DeleteModal";
import Pagination from "../components/Pagination";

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

  const handleSearchChange = (value) => {
    setSearch(value);
    setPage(1);
  };

  const fetchPatients = async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem("token");
      
      // Build query string with search, page, and limit
      const queryParams = new URLSearchParams();
      if (search) queryParams.append("search", search);
      queryParams.append("page", page);
      queryParams.append("limit", 10);

      const response = await fetch(`/api/patients?${queryParams.toString()}`, {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
      });

      const result = await response.json();

      if (result.success) {
        setPatients(result.data || []);
        if (result.pagination) {
          setPagination(result.pagination);
        }
      } else if (Array.isArray(result)) {
        // Fallback for array response
        setPatients(result);
      }
    } catch (err) {
      console.error("Failed to load patients:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let isMounted = true;
    if (isMounted) {
      fetchPatients();
    }
    return () => {
      isMounted = false;
    };
  }, [search, page]);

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
      name: patient.name,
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

    const url = isEdit ? `/api/patients/${formData._id}` : "/api/auth/register";
    const method = isEdit ? "PUT" : "POST";

    const payload = isEdit
      ? { ...formData }
      : { ...formData, role: "Patient" };

    if (!isEdit) {
      delete payload._id;
    }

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
    }
  };


  const canAddPatient = user?.role === "Admin" || user?.role === "admin";

  return (
    <div className="min-h-screen bg-gray-50 p-4 sm:p-8">
      <div className="max-w-6xl mx-auto">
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


        <Pagination
          pagination={pagination}
          onPageChange={(newPage) => setPage(newPage)}
        />

        <PatientFormModal
          show={showFormModal}
          onClose={() => setShowFormModal(false)}
          formData={formData}
          setFormData={setFormData}
          onSubmit={handleSubmit}
        />

        <DeleteModal
          isOpen={Boolean(deleteId)}
          onClose={() => setDeleteId(null)}
          onConfirm={handleDeleteConfirm}
        />
      </div>
    </div>
  );
}