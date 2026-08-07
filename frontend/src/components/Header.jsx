import { useState } from "react";
import NotificationBell from "./NotificationBell.jsx";

export default function Header({ user, onLogout, activeTab, setActiveTab }) {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const role = (user?.role || "").toLowerCase();

  // Define tab navigation based on role
  const getDashboardPath = () => {
    if (role === "admin") return "admin";
    if (role === "doctor") return "dashboard";
    return "patient-dashboard";
  };

  const navLinks = [
    { name: "Dashboard", id: getDashboardPath() },
    ...(role !== "patient"
      ? [
          { name: "Appointments", id: "appointments" },
          { name: "Patients", id: "patients" },
          ...(role === "admin" ? [{ name: "Doctors", id: "doctors" }] : []),
          { name: "Billing", id: "billing" },
        ]
      : [
          { name: "Appointments", id: "patient-appointments" },
          { name: "My Invoices", id: "billing" },
        ]),
  ];

  const handleNavClick = (tabId) => {
    setActiveTab(tabId);
    setIsMobileMenuOpen(false);
  };

  return (
    <header className="bg-white border-b border-gray-200 sticky top-0 z-40">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between h-16 items-center">
          
          {/* Logo & Desktop Nav */}
          <div className="flex items-center space-x-8">
            <button
              onClick={() => handleNavClick(getDashboardPath())}
              className="text-2xl font-bold text-blue-600 tracking-tight cursor-pointer focus:outline-none"
            >
              HealthBridge
            </button>

            <nav className="hidden md:flex space-x-2">
              {navLinks.map((link) => (
                <button
                  key={link.id}
                  onClick={() => handleNavClick(link.id)}
                  className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                    activeTab === link.id
                      ? "bg-blue-50 text-blue-600"
                      : "text-gray-600 hover:text-gray-900 hover:bg-gray-50"
                  }`}
                >
                  {link.name}
                </button>
              ))}
            </nav>
          </div>

          {/* Right Action Icons & User Info */}
          <div className="flex items-center space-x-3">
            <NotificationBell />

            <div className="hidden sm:flex items-center space-x-2 border-l border-gray-200 pl-4">
              <span className="text-sm font-semibold text-gray-700">
                {user?.name || "User"}{" "}
                <span className="text-xs text-gray-400 capitalize">({user?.role})</span>
              </span>
            </div>

            <button
              onClick={onLogout}
              className="hidden sm:inline-flex items-center px-3 py-1.5 border border-rose-200 text-xs font-semibold text-rose-600 rounded-lg hover:bg-rose-50 transition cursor-pointer"
            >
              Logout
            </button>

            {/* Mobile Hamburger Button */}
            <button
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              className="md:hidden p-2 rounded-lg text-gray-600 hover:bg-gray-100 focus:outline-none"
              aria-label="Toggle menu"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                {isMobileMenuOpen ? (
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                ) : (
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6h16M4 12h16M4 18h16" />
                )}
              </svg>
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer Menu */}
      {isMobileMenuOpen && (
        <div className="md:hidden border-t border-gray-100 bg-white px-4 pt-2 pb-4 space-y-1 shadow-lg">
          {navLinks.map((link) => (
            <button
              key={link.id}
              onClick={() => handleNavClick(link.id)}
              className={`w-full text-left block px-3 py-2 rounded-md text-base font-medium ${
                activeTab === link.id
                  ? "bg-blue-50 text-blue-600"
                  : "text-gray-700 hover:bg-gray-50 hover:text-gray-900"
              }`}
            >
              {link.name}
            </button>
          ))}
          <div className="pt-3 border-t border-gray-100 flex items-center justify-between">
            <span className="text-sm font-semibold text-gray-700">
              {user?.name || "User"}{" "}
              <span className="text-xs text-gray-400 capitalize">({user?.role})</span>
            </span>
            <button
              onClick={onLogout}
              className="px-3 py-1.5 border border-rose-200 text-xs font-semibold text-rose-600 rounded-lg hover:bg-rose-50"
            >
              Logout
            </button>
          </div>
        </div>
      )}
    </header>
  );
}