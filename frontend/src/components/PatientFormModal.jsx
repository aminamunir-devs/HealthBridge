import { useEffect, useState } from 'react';

export default function PatientFormModal({ show, onClose, formData, setFormData, onSubmit }) {
  const [doctors, setDoctors] = useState([]);

  // Fetch doctors list when modal opens
  useEffect(() => {
    if (!show) return;

    const fetchDoctors = async () => {
      try {
        const token = localStorage.getItem("token");
        const res = await fetch("/api/auth/doctors", {
          headers: { Authorization: `Bearer ${token}` },
        });
        const result = await res.json();

        if (result.success && result.data.length > 0) {
          setDoctors(result.data);
        } else {
          const currentUser = JSON.parse(localStorage.getItem("user") || "{}");
          if (currentUser._id) {
            setDoctors([
              { _id: currentUser._id, name: currentUser.name || currentUser.email },
            ]);
            setFormData((prev) => ({ ...prev, assignedDoctor: currentUser._id }));
          }
        }
      } catch (err) {
        console.error("Failed to load doctors:", err);
        const currentUser = JSON.parse(localStorage.getItem("user") || "{}");
        if (currentUser._id) {
          setDoctors([
            { _id: currentUser._id, name: currentUser.name || currentUser.email },
          ]);
          setFormData((prev) => ({ ...prev, assignedDoctor: currentUser._id }));
        }
      }
    };

    fetchDoctors();
  }, [show, setFormData]);

  if (!show) return null;

  const isEdit = Boolean(formData._id);

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg overflow-hidden border border-gray-100 max-h-[90vh] overflow-y-auto">
        
        {/* Header */}
        <div className="flex justify-between items-center px-6 py-4 border-b border-gray-100">
          <h3 className="text-lg font-bold text-gray-900">
            {isEdit ? 'Edit Patient' : 'Register New Patient'}
          </h3>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 font-bold text-xl cursor-pointer">
            &times;
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={onSubmit} className="p-6 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-gray-600 uppercase mb-1">Full Name *</label>
            <input
              type="text"
              required
              placeholder="e.g. John Doe"
              value={formData.name || ''}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none"
            />
          </div>

          {/* Email & Password inputs for patient credentials */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-gray-600 uppercase mb-1">Email Address *</label>
              <input
                type="email"
                required
                placeholder="patient@example.com"
                value={formData.email || ''}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none"
              />
            </div>

            {!isEdit && (
              <div>
                <label className="block text-xs font-semibold text-gray-600 uppercase mb-1">Password *</label>
                <input
                  type="password"
                  required
                  placeholder="Min 8 characters"
                  value={formData.password || ''}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                />
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-gray-600 uppercase mb-1">Age *</label>
              <input
                type="number"
                required
                placeholder="30"
                value={formData.age || ''}
                onChange={(e) => setFormData({ ...formData, age: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-600 uppercase mb-1">Gender *</label>
              <select
                value={formData.gender || 'Male'}
                onChange={(e) => setFormData({ ...formData, gender: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none bg-white"
              >
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-600 uppercase mb-1">Contact Number *</label>
            <input
              type="text"
              required
              placeholder="+1 555-0192"
              value={formData.contact || ''}
              onChange={(e) => setFormData({ ...formData, contact: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-600 uppercase mb-1">Medical History</label>
            <textarea
              rows="2"
              placeholder="Allergies, chronic conditions..."
              value={formData.medicalHistory || ''}
              onChange={(e) => setFormData({ ...formData, medicalHistory: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none"
            />
          </div>

          {/* Doctor Selection */}
          <div>
            <label className="block text-xs font-semibold text-gray-600 uppercase mb-1">Assigned Doctor *</label>
            <select
              required
              value={formData.assignedDoctor || ''}
              onChange={(e) => setFormData({ ...formData, assignedDoctor: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none bg-white"
            >
              <option value="">-- Select a Doctor --</option>
              {doctors.map((doc) => (
                <option key={doc._id} value={doc._id}>
                  {doc.name} ({doc.email})
                </option>
              ))}
            </select>
          </div>

          {/* Action Buttons */}
          <div className="flex justify-end gap-3 pt-4 border-t border-gray-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg text-sm font-medium transition cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium transition cursor-pointer shadow-xs"
            >
              {isEdit ? 'Save Changes' : 'Register Patient'}
            </button>
          </div>
        </form>

      </div>
    </div>
  );
}