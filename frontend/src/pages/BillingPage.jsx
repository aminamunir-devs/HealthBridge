import { useState, useEffect, useCallback } from "react";
import Pagination from "../components/Pagination";
import PrintableInvoiceModal from "../components/PrintableInvoiceModal";
import RecordPaymentModal from "../components/RecordPaymentModal";
import BillingReports from "../components/BillingReports";
import useDebounce from "../hooks/useDebounce";
import Spinner from "../components/Spinner";
import Alert from "../components/Alert";

const money = (value) => `$${Number(value || 0).toFixed(2)}`;

// Colour per payment status
const STATUS_STYLES = {
  paid: "bg-green-100 text-green-700",
  partially_paid: "bg-blue-100 text-blue-700",
  pending: "bg-amber-100 text-amber-700",
  overdue: "bg-orange-100 text-orange-700",
  failed: "bg-rose-100 text-rose-700",
  refunded: "bg-purple-100 text-purple-700",
  cancelled: "bg-gray-100 text-gray-600",
};

const STATUS_OPTIONS = [
  "pending",
  "partially_paid",
  "paid",
  "overdue",
  "failed",
  "refunded",
  "cancelled",
];

export default function BillingPage({ user }) {
  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Stripe sends the user back to /billing?payment=success once they've paid.
  // Reading it here rather than in an effect avoids an extra render.
  const [notice] = useState(() => {
    const payment = new URLSearchParams(window.location.search).get("payment");
    if (payment === "success") {
      return "Payment successful. Your invoice will update in a moment.";
    }
    if (payment === "cancelled") {
      return "Payment cancelled. Nothing has been charged.";
    }
    return "";
  });

  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({
    total: 0,
    page: 1,
    limit: 10,
    totalPages: 1,
  });

  const [viewingInvoice, setViewingInvoice] = useState(null);
  const [payingInvoice, setPayingInvoice] = useState(null);
  const [showReports, setShowReports] = useState(false);

  const debouncedSearch = useDebounce(search);

  const role = (user?.role || "").toLowerCase();
  const isAdmin = role === "admin";
  const isPatient = role === "patient";

  const fetchInvoices = useCallback(async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem("token");
      if (!token) {
        setError("Please log in to view invoices.");
        return;
      }

      const params = new URLSearchParams();
      if (debouncedSearch) params.append("search", debouncedSearch);
      if (status) params.append("status", status);
      params.append("page", page);
      params.append("limit", 10);

      const res = await fetch(`/api/invoices?${params.toString()}`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!res.ok) throw new Error(`Failed to load invoices (${res.status})`);

      const data = await res.json();
      setInvoices(data.data || []);
      if (data.pagination) setPagination(data.pagination);
      setError("");
    } catch (err) {
      console.error("BillingPage fetch error:", err);
      setError(err.message || "Failed to load invoices.");
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, status, page]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchInvoices();
  }, [fetchInvoices]);

  // Take the ?payment=... flag out of the address bar so a refresh doesn't
  // show the same message again.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("payment")) {
      window.history.replaceState({}, "", "/billing");
    }
  }, []);

  const handlePayOnline = async (invoice) => {
    try {
      const token = localStorage.getItem("token");
      const res = await fetch(`/api/invoices/${invoice._id}/checkout`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });

      const data = await res.json();
      if (!res.ok || !data.url) {
        throw new Error(data.message || "Could not start checkout");
      }

      // Hand over to Stripe's hosted page — no card details touch our app.
      window.location.assign(data.url);
    } catch (err) {
      console.error("Checkout error:", err);
      alert(err.message || "Could not start payment.");
    }
  };

  const handleCancel = async (invoice) => {
    if (!window.confirm(`Cancel invoice ${invoice.invoiceNumber}?`)) return;

    try {
      const token = localStorage.getItem("token");
      const res = await fetch(`/api/invoices/${invoice._id}/cancel`, {
        method: "PUT",
        headers: { Authorization: `Bearer ${token}` },
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Could not cancel invoice");

      fetchInvoices();
    } catch (err) {
      alert(err.message);
    }
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-gray-200 pb-5">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Billing & Invoices</h1>
          <p className="text-sm text-gray-500 mt-1">
            {isPatient
              ? "View, download and pay your invoices."
              : "Manage invoices, record payments and track revenue."}
          </p>
        </div>

        {isAdmin && (
          <div className="flex bg-gray-100 p-1 rounded-lg">
            <button
              onClick={() => setShowReports(false)}
              className={`px-4 py-1.5 text-sm font-semibold rounded-md transition cursor-pointer ${
                !showReports ? "bg-white text-blue-600 shadow-sm" : "text-gray-500"
              }`}
            >
              Invoices
            </button>
            <button
              onClick={() => setShowReports(true)}
              className={`px-4 py-1.5 text-sm font-semibold rounded-md transition cursor-pointer ${
                showReports ? "bg-white text-blue-600 shadow-sm" : "text-gray-500"
              }`}
            >
              Reports
            </button>
          </div>
        )}
      </div>

      {showReports && isAdmin ? (
        <BillingReports />
      ) : (
        <>
      {notice && (
        <Alert type="info">{notice}</Alert>
      )}

      {error && (
        <Alert type="error">{error}</Alert>
      )}

      {/* Search and filter */}
      <div className="flex flex-col sm:flex-row gap-3 bg-white p-4 rounded-xl border border-gray-200">
        <input
          type="text"
          placeholder="Search by invoice number, patient or doctor..."
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          className="flex-1 px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
        />

        <select
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(1);
          }}
          className="sm:w-52 px-3 py-2 text-sm border border-gray-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="">All Statuses</option>
          {STATUS_OPTIONS.map((option) => (
            <option key={option} value={option}>
              {option.replace("_", " ")}
            </option>
          ))}
        </select>
      </div>

      {/* Invoice table */}
      {loading ? (
        <Spinner label="Loading invoices..." />
      ) : invoices.length === 0 ? (
        <div className="p-12 text-center bg-white rounded-xl border border-gray-200 text-gray-400">
          No invoices found.
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left min-w-[760px]">
              <thead>
                <tr className="bg-gray-50 text-gray-500 text-xs uppercase font-semibold border-b border-gray-200">
                  <th className="p-4">Invoice #</th>
                  {!isPatient && <th className="p-4">Patient</th>}
                  <th className="p-4">Date</th>
                  <th className="p-4 text-right">Total</th>
                  <th className="p-4 text-right">Balance</th>
                  <th className="p-4">Status</th>
                  <th className="p-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-sm">
                {invoices.map((inv) => (
                  <tr key={inv._id} className="hover:bg-gray-50">
                    <td className="p-4 font-mono font-medium text-gray-800">
                      {inv.invoiceNumber}
                    </td>
                    {!isPatient && (
                      <td className="p-4 text-gray-700">{inv.patient?.name || "-"}</td>
                    )}
                    <td className="p-4 text-gray-500">
                      {new Date(inv.invoiceDate || inv.createdAt).toLocaleDateString()}
                    </td>
                    <td className="p-4 text-right font-semibold text-gray-900">
                      {money(inv.grandTotal)}
                    </td>
                    <td className="p-4 text-right text-gray-700">
                      {money(inv.balanceDue)}
                    </td>
                    <td className="p-4">
                      <span
                        className={`px-2.5 py-1 rounded-full text-xs font-semibold whitespace-nowrap ${
                          STATUS_STYLES[inv.status] || STATUS_STYLES.pending
                        }`}
                      >
                        {String(inv.status).replace("_", " ")}
                      </span>
                    </td>
                    <td className="p-4 text-right space-x-1.5 whitespace-nowrap">
                      <button
                        onClick={() => setViewingInvoice(inv)}
                        className="px-2.5 py-1 text-xs font-semibold bg-gray-100 text-gray-700 border border-gray-300 rounded hover:bg-gray-200 cursor-pointer"
                      >
                        View
                      </button>

                      {inv.balanceDue > 0 &&
                        !["cancelled", "refunded"].includes(inv.status) && (
                          <button
                            onClick={() => handlePayOnline(inv)}
                            className="px-2.5 py-1 text-xs font-semibold bg-blue-600 text-white rounded hover:bg-blue-700 cursor-pointer"
                          >
                            Pay Online
                          </button>
                        )}

                      {isAdmin && inv.balanceDue > 0 && (
                        <button
                          onClick={() => setPayingInvoice(inv)}
                          className="px-2.5 py-1 text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 rounded hover:bg-emerald-100 cursor-pointer"
                        >
                          Record
                        </button>
                      )}

                      {isAdmin && inv.amountPaid === 0 && inv.status !== "cancelled" && (
                        <button
                          onClick={() => handleCancel(inv)}
                          className="px-2.5 py-1 text-xs font-semibold bg-rose-50 text-rose-600 border border-rose-200 rounded hover:bg-rose-100 cursor-pointer"
                        >
                          Cancel
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Pagination pagination={pagination} onPageChange={setPage} />
        </>
      )}

      {viewingInvoice && (
        <PrintableInvoiceModal
          invoice={viewingInvoice}
          onClose={() => setViewingInvoice(null)}
        />
      )}

      {payingInvoice && (
        <RecordPaymentModal
          invoice={payingInvoice}
          onClose={() => setPayingInvoice(null)}
          onRecorded={() => {
            setPayingInvoice(null);
            fetchInvoices();
          }}
        />
      )}
    </div>
  );
}
