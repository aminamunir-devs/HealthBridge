

export default function PatientList({
  patients,
  search,
  setSearch,
  onEdit,
  onDelete,
  onAddNew,
}) {
  return (
    <div className="bg-white rounded-2xl shadow-xs border border-gray-100 overflow-hidden">
      
      {/* Top Header & Search Section */}
      <div className="p-6 border-b border-gray-100 flex flex-col sm:flex-row justify-between items-center gap-4">
        <div>
          <h2 className="text-xl font-bold text-gray-900">Patient Directory</h2>
          <p className="text-xs text-gray-500 mt-0.5">Manage and view registered hospital patients</p>
        </div>

        <div className="flex items-center gap-3 w-full sm:w-auto">
          {/* Search Input */}
          <input
            type="text"
            placeholder="Search patients by name..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="px-3.5 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none w-full sm:w-64"
          />

          {/* Add New Button */}
          <button
            onClick={onAddNew}
            className="bg-blue-600 hover:bg-blue-700 text-white font-medium text-sm px-4 py-2 rounded-lg transition shadow-xs cursor-pointer whitespace-nowrap"
          >
            + Add New Patient
          </button>
        </div>
      </div>

      {/* Patients Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm text-gray-600">
          <thead className="bg-gray-50 text-xs font-semibold uppercase text-gray-500 border-b border-gray-100">
            <tr>
              <th className="px-6 py-3">Patient Name</th>
              <th className="px-6 py-3">Age</th>
              <th className="px-6 py-3">Gender</th>
              <th className="px-6 py-3">Contact</th>
              <th className="px-6 py-3">Medical History</th>
              {/* 🌟 ADDED ACTIONS COLUMN HEADER */}
              <th className="px-6 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {patients.length > 0 ? (
              patients.map((patient) => (
                <tr key={patient._id} className="hover:bg-gray-50/50 transition">
                  <td className="px-6 py-4 font-semibold text-gray-900">{patient.name}</td>
                  <td className="px-6 py-4">{patient.age}</td>
                  <td className="px-6 py-4">
                    <span
                      className={`inline-block px-2.5 py-0.5 text-xs rounded-full font-medium ${
                        patient.gender === 'Female'
                          ? 'bg-pink-50 text-pink-600'
                          : 'bg-blue-50 text-blue-600'
                      }`}
                    >
                      {patient.gender}
                    </span>
                  </td>
                  <td className="px-6 py-4">{patient.contact}</td>
                  <td className="px-6 py-4 text-gray-400 italic">
                    {patient.medicalHistory || 'None recorded'}
                  </td>
                  
                  {/* 🌟 ADDED EDIT & DELETE BUTTONS */}
                  <td className="px-6 py-4 text-right space-x-2">
                    <button
                      onClick={() => onEdit(patient)}
                      className="text-xs bg-blue-50 hover:bg-blue-100 text-blue-600 font-semibold px-3 py-1.5 rounded-lg border border-blue-200 transition cursor-pointer"
                    >
                      Edit
                    </button>
                    <button
                      onClick={() => onDelete(patient._id)}
                      className="text-xs bg-red-50 hover:bg-red-100 text-red-600 font-semibold px-3 py-1.5 rounded-lg border border-red-200 transition cursor-pointer"
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan="6" className="px-6 py-8 text-center text-gray-400">
                  No patient records found.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

    </div>
  );
}