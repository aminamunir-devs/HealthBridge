

export default function PatientDashboard({ user }) {
  return (
    <div className="max-w-4xl mx-auto p-6 space-y-6">
      {/* Welcome Banner */}
      <div className="bg-blue-600 text-white rounded-2xl p-6 shadow-md">
        <h1 className="text-2xl font-bold">Welcome back, {user?.name}! 👋</h1>
        <p className="text-blue-100 text-sm mt-1">Patient Portal • View your medical details and assigned doctor</p>
      </div>

      {/* Profile Overview Card */}
      <div className="bg-white rounded-xl shadow-xs border border-gray-100 p-6">
        <h2 className="text-lg font-bold text-gray-800 mb-4 border-b border-gray-100 pb-2">Personal Information</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
          <div>
            <span className="text-gray-500 block text-xs uppercase font-semibold">Full Name</span>
            <span className="font-medium text-gray-800">{user?.name}</span>
          </div>
          <div>
            <span className="text-gray-500 block text-xs uppercase font-semibold">Email Address</span>
            <span className="font-medium text-gray-800">{user?.email}</span>
          </div>
          <div>
            <span className="text-gray-500 block text-xs uppercase font-semibold">Account Role</span>
            <span className="inline-block mt-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-green-100 text-green-700">
              {user?.role}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}