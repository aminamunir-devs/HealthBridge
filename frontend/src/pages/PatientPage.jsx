import { useState, useEffect } from "react";
import PatientList from "../components/PatientList";
import PatientFormModal from "../components/PatientFormModal";
import DeleteModal from "../components/DeleteModal";

export default function PatientPage() {
  const [patients, setPatients] = useState([]);
  const [search, setSearch] = useState("");

  const [showFormModal, setShowFormModal] = useState(false);
  const [deleteId, setDeleteId] = useState(null);

  const initialFormState = {
    _id: "",
    name: "",
    age: "",
    gender: "Male",
    contact: "",
    medicalHistory: "",
    assignedDoctor: "",
  };

  const [formData, setFormData] = useState(initialFormState);

  // Define fetch inside useEffect directly to satisfy strict ESLint rules
  useEffect(() => {
    let isMounted = true;

    const fetchPatients = async () => {
      try {
        const token = localStorage.getItem("token");
        const url = search
          ? `/api/patients?search=${encodeURIComponent(search)}`
          : "/api/patients";

        const response = await fetch(url, {
          method: "GET",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
        });

        const result = await response.json();

        if (isMounted && result.success) {
          setPatients(result.data);
        }
      } catch (err) {
        console.error("Failed to load patients:", err);
      }
    };

    fetchPatients();

    return () => {
      isMounted = false;
    };
  }, [search]);

  // Helper function to trigger refresh after Add/Edit/Delete
  const refreshPatients = async () => {
    try {
      const token = localStorage.getItem("token");
      const url = search
        ? `/api/patients?search=${encodeURIComponent(search)}`
        : "/api/patients";

      const response = await fetch(url, {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
      });

      const result = await response.json();

      if (result.success) {
        setPatients(result.data);
      }
    } catch (err) {
      console.error("Failed to load patients:", err);
    }
  };

  const handleOpenAdd = () => {
    setFormData(initialFormState);
    setShowFormModal(true);
  };

  const handleOpenEdit = (patient) => {
    setFormData({
      _id: patient._id,
      name: patient.name,
      age: patient.age,
      gender: patient.gender,
      contact: patient.contact,
      medicalHistory: patient.medicalHistory || "",
      assignedDoctor:
        typeof patient.assignedDoctor === "object"
          ? patient.assignedDoctor._id
          : patient.assignedDoctor || "",
    });

    setShowFormModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    const token = localStorage.getItem("token");
    const isEdit = Boolean(formData._id);

    const url = isEdit
      ? `/api/patients/${formData._id}`
      : "/api/patients";

    const method = isEdit ? "PUT" : "POST";

    const payload = { ...formData };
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

      if (result.success) {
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

      if (result.success) {
        setDeleteId(null);
        refreshPatients();
      } else {
        alert(result.message || "Failed to delete patient");
      }
    } catch (err) {
      console.error("Delete error:", err);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 p-4 sm:p-8">
      <div className="max-w-6xl mx-auto">
        <PatientList
          patients={patients}
          search={search}
          setSearch={setSearch}
          onEdit={handleOpenEdit}
          onDelete={(id) => setDeleteId(id)}
          onAddNew={handleOpenAdd}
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