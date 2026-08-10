import { useState, useEffect } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import Alert from "../components/Alert";

export default function AdminDashboard({ user }) {
  const [stats, setStats] = useState({
    totalPatients: 0,
    totalDoctors: 0,
    todaysAppointments: 0,
    totalRevenue: 0,
  });
  const [chartData, setChartData] = useState([]);
  const [year, setYear] = useState(new Date().getFullYear());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const userRole = (user?.role || localStorage.getItem("role") || "").toLowerCase();
  const isAdmin = userRole === "admin" || userRole === "administrator";

  useEffect(() => {
    if (!isAdmin) return;

    const fetchStats = async () => {
      try {
        const token = localStorage.getItem("token");
        const res = await fetch("/api/admin/dashboard-stats", {
          headers: { Authorization: `Bearer ${token}` },
        });

        // Without this the cards silently stay at 0 and look like real data
        if (!res.ok) throw new Error("Failed to load dashboard statistics");

        const data = await res.json();
        if (!data.success) throw new Error(data.message || "Failed to load statistics");

        setStats(data.stats);
        setChartData(data.monthlyAppointments || []);
        if (data.year) setYear(data.year);
        setError("");
      } catch (err) {
        console.error("Dashboard fetch error:", err);
        setError(err.message || "Could not load dashboard statistics");
      } finally {
        setLoading(false);
      }
    };

    fetchStats();
  }, [isAdmin]);

  if (!isAdmin) {
    return (
      <div className="p-8 text-center text-rose-600 font-bold">
        Access Denied: Admin Privileges Required.
      </div>
    );
  }

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-800">Admin Dashboard & Analytics</h1>
        <p className="text-sm text-gray-500">Key Statistics & System Overview</p>
      </div>

      {error && <Alert type="error">{error}</Alert>}

     
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-xs">
          <p className="text-xs font-bold text-gray-500 uppercase">Total Patients</p>
          <h2 className="text-2xl font-bold text-gray-900 mt-1">
            {loading ? <span className="inline-block h-7 w-20 animate-pulse rounded bg-gray-200 align-middle" /> : stats.totalPatients}
          </h2>
        </div>

        <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-xs">
          <p className="text-xs font-bold text-gray-500 uppercase">Total Doctors</p>
          <h2 className="text-2xl font-bold text-blue-600 mt-1">
            {loading ? <span className="inline-block h-7 w-20 animate-pulse rounded bg-gray-200 align-middle" /> : stats.totalDoctors}
          </h2>
        </div>

        <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-xs">
          <p className="text-xs font-bold text-gray-500 uppercase">Today's Appointments</p>
          <h2 className="text-2xl font-bold text-amber-600 mt-1">
            {loading ? <span className="inline-block h-7 w-20 animate-pulse rounded bg-gray-200 align-middle" /> : stats.todaysAppointments}
          </h2>
        </div>

        <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-xs">
          <p className="text-xs font-bold text-gray-500 uppercase">Total Revenue</p>
          <h2 className="text-2xl font-bold text-emerald-600 mt-1">
            {loading ? <span className="inline-block h-7 w-20 animate-pulse rounded bg-gray-200 align-middle" /> : `$${stats.totalRevenue?.toFixed(2)}`}
          </h2>
        </div>
      </div>

    
      <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-xs">
        <h3 className="text-lg font-bold text-gray-800 mb-4">
          Appointments per Month ({year})
        </h3>
        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="month" />
              <YAxis />
              <Tooltip />
              <Bar dataKey="appointments" fill="#3b82f6" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}