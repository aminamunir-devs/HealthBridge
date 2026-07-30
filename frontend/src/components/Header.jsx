

export default function Header() {
  const user =
    JSON.parse(localStorage.getItem("user")) || {
      name: "Dr. Alex",
      role: "Doctor",
    };

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    window.location.reload();
  };

  return (
    <header className="bg-white border-b border-gray-200 sticky top-0 z-40">
      <div className="max-w-6xl mx-auto px-4 sm:px-8 h-16 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 bg-blue-600 rounded-lg flex items-center justify-center text-white font-bold text-lg shadow-sm">
            H+
          </div>

          <div>
            <span className="text-lg font-bold text-gray-900 tracking-tight">
              HealthBridge
            </span>

            <span className="hidden sm:inline-block text-xs bg-blue-50 text-blue-700 font-semibold px-2 py-0.5 rounded-full ml-2">
              EHR Portal
            </span>
          </div>
        </div>

        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-gray-600">
          <a href="#" className="hover:text-blue-600 transition">
            Dashboard
          </a>

          <a
            href="#"
            className="text-blue-600 font-semibold border-b-2 border-blue-600 pb-0.5"
          >
            Patients
          </a>

          <a href="#" className="hover:text-blue-600 transition">
            Appointments
          </a>
        </nav>

        <div className="flex items-center gap-4">
          <div className="text-right hidden sm:block">
            <p className="text-sm font-semibold text-gray-800 leading-none">
              {user.name}
            </p>

            <p className="text-xs text-gray-400 mt-1">{user.role}</p>
          </div>

          <button
            onClick={handleLogout}
            className="text-xs font-semibold text-gray-600 hover:text-red-600 bg-gray-100 hover:bg-red-50 px-3 py-1.5 rounded-md transition cursor-pointer"
          >
            Logout
          </button>
        </div>
      </div>
    </header>
  );
}