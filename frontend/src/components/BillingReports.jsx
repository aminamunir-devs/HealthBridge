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
import Spinner from "./Spinner";
import Alert from "./Alert";

const money = (value) => `$${Number(value || 0).toFixed(2)}`;

/** A small titled panel used by all the breakdown tables. */
function Panel({ title, children }) {
  return (
    <div className="bg-white p-5 rounded-xl border border-gray-200">
      <h3 className="text-sm font-bold text-gray-800 mb-3">{title}</h3>
      {children}
    </div>
  );
}

/** Simple two-column table: label on the left, amount on the right. */
function BreakdownTable({ rows, labelKey, emptyText }) {
  if (!rows || rows.length === 0) {
    return <p className="text-xs text-gray-400 py-4 text-center">{emptyText}</p>;
  }

  return (
    <table className="w-full text-sm">
      <tbody className="divide-y divide-gray-100">
        {rows.map((row, index) => (
          <tr key={index}>
            <td className="py-2 text-gray-700 capitalize">
              {row[labelKey] || "Unknown"}
              {row.count !== undefined && (
                <span className="text-xs text-gray-400"> ({row.count})</span>
              )}
            </td>
            <td className="py-2 text-right font-semibold text-gray-900">
              {money(row.amount)}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export default function BillingReports() {
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const fetchReport = async () => {
      try {
        const token = localStorage.getItem("token");
        const res = await fetch("/api/reports/billing", {
          headers: { Authorization: `Bearer ${token}` },
        });

        if (!res.ok) throw new Error(`Failed to load reports (${res.status})`);

        const data = await res.json();
        if (!data.success) throw new Error(data.message || "Failed to load reports");

        setReport(data);
        setError("");
      } catch (err) {
        console.error("Report fetch error:", err);
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    fetchReport();
  }, []);

  if (loading) {
    return <Spinner label="Loading reports..." />;
  }

  if (error) {
    return <Alert type="error">{error}</Alert>;
  }

  const { summary, monthlyRevenue, dailyRevenue, revenueByDoctor, revenueByService, paymentMethods, statusBreakdown, year } =
    report;

  return (
    <div className="space-y-5">
      {/* Headline numbers */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-xl border border-gray-200">
          <p className="text-xs font-bold text-gray-500 uppercase">Total Revenue</p>
          <h2 className="text-2xl font-bold text-emerald-600 mt-1">
            {money(summary.totalRevenue)}
          </h2>
        </div>
        <div className="bg-white p-5 rounded-xl border border-gray-200">
          <p className="text-xs font-bold text-gray-500 uppercase">Total Billed</p>
          <h2 className="text-2xl font-bold text-gray-900 mt-1">
            {money(summary.totalBilled)}
          </h2>
        </div>
        <div className="bg-white p-5 rounded-xl border border-gray-200">
          <p className="text-xs font-bold text-gray-500 uppercase">Outstanding</p>
          <h2 className="text-2xl font-bold text-amber-600 mt-1">
            {money(summary.outstandingAmount)}
          </h2>
          <p className="text-xs text-gray-400 mt-0.5">
            {summary.outstandingCount} invoice(s)
          </p>
        </div>
        <div className="bg-white p-5 rounded-xl border border-gray-200">
          <p className="text-xs font-bold text-gray-500 uppercase">Invoices</p>
          <h2 className="text-2xl font-bold text-blue-600 mt-1">
            {summary.invoiceCount}
          </h2>
        </div>
      </div>

      {/* Monthly revenue chart */}
      <div className="bg-white p-6 rounded-xl border border-gray-200">
        <h3 className="text-sm font-bold text-gray-800 mb-4">
          Monthly Revenue ({year})
        </h3>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={monthlyRevenue}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="month" />
              <YAxis />
              <Tooltip formatter={(value) => money(value)} />
              <Bar dataKey="amount" fill="#10b981" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Breakdowns */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Panel title="Revenue by Doctor">
          <BreakdownTable
            rows={revenueByDoctor}
            labelKey="name"
            emptyText="No payments recorded yet."
          />
        </Panel>

        <Panel title="Revenue by Service">
          <BreakdownTable
            rows={revenueByService}
            labelKey="category"
            emptyText="No payments recorded yet."
          />
        </Panel>

        <Panel title="Payment Method Breakdown">
          <BreakdownTable
            rows={paymentMethods}
            labelKey="method"
            emptyText="No payments recorded yet."
          />
        </Panel>

        <Panel title="Paid vs Unpaid">
          <BreakdownTable
            rows={statusBreakdown}
            labelKey="status"
            emptyText="No invoices yet."
          />
        </Panel>
      </div>

      {/* Daily revenue, last 30 days */}
      <Panel title="Daily Revenue (last 30 days)">
        {dailyRevenue.length === 0 ? (
          <p className="text-xs text-gray-400 py-4 text-center">
            No payments in the last 30 days.
          </p>
        ) : (
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={dailyRevenue}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="date" tick={{ fontSize: 10 }} />
                <YAxis />
                <Tooltip formatter={(value) => money(value)} />
                <Bar dataKey="amount" fill="#3b82f6" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </Panel>
    </div>
  );
}
