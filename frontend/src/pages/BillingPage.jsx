import { useState, useEffect, useCallback } from "react";
import PrintableInvoiceModal from "../components/PrintableInvoiceModal";
import StripePaymentModal from "../components/StripePaymentModal";

const BillingPage = ({ user }) => {
  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(true);

  // Search & Filters
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");

  // Payment Modals
  const [selectedInvoiceForOfflinePay, setSelectedInvoiceForOfflinePay] = useState(null);
  const [selectedInvoiceForStripe, setSelectedInvoiceForStripe] = useState(null);
  const [offlineMethod, setOfflineMethod] = useState("Cash");

  // Print/Download Modal
  const [selectedInvoiceForPrint, setSelectedInvoiceForPrint] = useState(null);

  const getToken = () => localStorage.getItem("token");
  
  // Safe role extraction for Admin, Doctor, Staff, Patient
  const rawRole = user?.role || localStorage.getItem("role") || "";
  const userRole = rawRole.toLowerCase();

  const isAdminOrStaff =
    userRole === "admin" ||
    userRole === "administrator" ||
    userRole.includes("staff") ||
    userRole === "doctor";

  const fetchInvoices = useCallback(async () => {
    try {
      setLoading(true);
      const token = getToken();
      const response = await fetch("/api/invoices", {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await response.json();

      if (Array.isArray(data)) {
        setInvoices(data);
      } else if (data.data && Array.isArray(data.data)) {
        setInvoices(data.data);
      } else if (data.invoices && Array.isArray(data.invoices)) {
        setInvoices(data.invoices);
      } else {
        setInvoices([]);
      }
    } catch (error) {
      console.error("Error fetching invoices:", error);
      setInvoices([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchInvoices();
  }, [fetchInvoices]);

  const handleOfflinePayment = async () => {
    if (!selectedInvoiceForOfflinePay) return;
    try {
      const token = getToken();
      const response = await fetch(
        `/api/invoices/${selectedInvoiceForOfflinePay._id}/offline-pay`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            paymentMethod: offlineMethod,
            amountPaid:
              selectedInvoiceForOfflinePay.grandTotal ||
              selectedInvoiceForOfflinePay.amount,
          }),
        }
      );

      const data = await response.json();
      if (response.ok) {
        setSelectedInvoiceForOfflinePay(null);
        fetchInvoices();
      } else {
        alert(data.message || "Failed to record payment");
      }
    } catch (error) {
      console.error("Offline payment error:", error);
    }
  };

  const filteredInvoices = invoices.filter((inv) => {
    const patientName =
      typeof inv.patient === "object" ? inv.patient?.name : inv.patient || "";
    const matchesPatient = patientName
      .toLowerCase()
      .includes(searchTerm.trim().toLowerCase());

    const invStatus = (inv.status || "").toLowerCase();
    const matchesStatus =
      statusFilter === "ALL" || invStatus === statusFilter.toLowerCase();

    return matchesPatient && matchesStatus;
  });

  const totalInvoices = invoices.length;
  const paidInvoices = invoices.filter(
    (i) => i.status?.toLowerCase() === "paid"
  ).length;
  const pendingInvoices = invoices.filter(
    (i) => i.status?.toLowerCase() !== "paid"
  ).length;
  const collectedRevenue = invoices
    .filter((i) => i.status?.toLowerCase() === "paid")
    .reduce((sum, i) => sum + Number(i.grandTotal || i.amount || 0), 0);

  return (
    <div style={{ padding: "24px", maxWidth: "1200px", margin: "0 auto" }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: "20px",
        }}
      >
        <h2>Billing & Medical Invoice Management</h2>
      </div>

      {/* Metrics Cards */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
          gap: "16px",
          marginBottom: "24px",
        }}
      >
        <div style={cardStyle}>
          <small className="text-gray-500 font-bold">TOTAL INVOICES</small>
          <h3>{totalInvoices}</h3>
        </div>
        <div style={cardStyle}>
          <small className="text-gray-500 font-bold">PAID INVOICES</small>
          <h3 style={{ color: "#16a34a" }}>{paidInvoices}</h3>
        </div>
        <div style={cardStyle}>
          <small className="text-gray-500 font-bold">PENDING INVOICES</small>
          <h3 style={{ color: "#d97706" }}>{pendingInvoices}</h3>
        </div>
        <div style={cardStyle}>
          <small className="text-gray-500 font-bold">COLLECTED REVENUE</small>
          <h3 style={{ color: "#2563eb" }}>${collectedRevenue.toFixed(2)}</h3>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div style={{ display: "flex", gap: "12px", marginBottom: "16px" }}>
        <input
          type="text"
          placeholder="🔍 Search by Patient Name..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          style={{ ...inputStyle, flex: 1 }}
        />
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          style={{ ...inputStyle, width: "160px" }}
        >
          <option value="ALL">All Statuses</option>
          <option value="PAID">Paid Only</option>
          <option value="PENDING">Pending Only</option>
          <option value="OVERDUE">Overdue</option>
        </select>
      </div>

      {/* Data Table */}
      <div style={tableContainerStyle}>
        <table
          style={{ width: "100%", borderCollapse: "collapse", textAlign: "left" }}
        >
          <thead>
            <tr
              style={{
                borderBottom: "1px solid #e5e7eb",
                backgroundColor: "#f9fafb",
              }}
            >
              <th style={cellStyle}>INVOICE #</th>
              <th style={cellStyle}>PATIENT</th>
              <th style={cellStyle}>DOCTOR</th>
              <th style={cellStyle}>METHOD</th>
              <th style={cellStyle}>AMOUNT</th>
              <th style={cellStyle}>STATUS</th>
              <th style={cellStyle}>ACTIONS</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan="7" style={{ padding: "24px", textAlign: "center" }}>
                  Loading Invoices...
                </td>
              </tr>
            ) : filteredInvoices.length === 0 ? (
              <tr>
                <td colSpan="7" style={{ padding: "24px", textAlign: "center" }}>
                  No invoices found.
                </td>
              </tr>
            ) : (
              filteredInvoices.map((inv) => {
                const isPaid = inv.status?.toLowerCase() === "paid";

                return (
                  <tr key={inv._id} style={{ borderBottom: "1px solid #f3f4f6" }}>
                    <td style={cellStyle}>
                      #{inv.invoiceNumber || inv._id?.substring(0, 8).toUpperCase()}
                    </td>

                    <td style={cellStyle}>
                      {typeof inv.patient === "object"
                        ? inv.patient?.name || "N/A"
                        : inv.patient || "N/A"}
                    </td>

                    {/* Doctor Display */}
                    <td style={cellStyle}>
                      {(() => {
                        try {
                          if (!inv.doctor && !inv.doctorId && !inv.doctorName) return "Unassigned";

                          if (typeof inv.doctorName === "string" && inv.doctorName) return inv.doctorName;
                          if (typeof inv.doctor === "string" && inv.doctor) return inv.doctor;

                          const docObj = inv.doctor || inv.doctorId;
                          if (typeof docObj === "object" && docObj !== null) {
                            return (
                              docObj.name ||
                              docObj.fullName ||
                              docObj.user?.name ||
                              docObj.user?.fullName ||
                              docObj.userId?.name ||
                              "Unassigned"
                            );
                          }
                          
                          return "Unassigned";
                        } catch (e) {
                          return "Unassigned";
                        }
                      })()}
                    </td>

                    <td style={cellStyle}>
                      {inv.paymentMethod &&
                      inv.paymentMethod.toLowerCase() !== "pending"
                        ? inv.paymentMethod
                        : "Unpaid"}
                    </td>

                    <td style={cellStyle}>
                      ${Number(inv.grandTotal || inv.amount || 0).toFixed(2)}
                    </td>

                    <td style={cellStyle}>
                      <span style={isPaid ? paidBadge : pendingBadge}>
                        {inv.status?.toUpperCase() || "PENDING"}
                      </span>
                    </td>

                    <td style={{ ...cellStyle, display: "flex", gap: "8px" }}>
                      {!isPaid && (
                        <button
                          onClick={() => setSelectedInvoiceForStripe(inv)}
                          style={stripeButtonStyle}
                        >
                          💳 Pay Online
                        </button>
                      )}

                      {!isPaid && isAdminOrStaff && (
                        <button
                          onClick={() => setSelectedInvoiceForOfflinePay(inv)}
                          style={payButtonStyle}
                        >
                          💵 Record Pay
                        </button>
                      )}

                      <button
                        onClick={() => setSelectedInvoiceForPrint(inv)}
                        style={printButtonStyle}
                      >
                        📄 View / PDF
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Modal: Admin / Doctor Manual Offline Pay */}
      {selectedInvoiceForOfflinePay && (
        <div style={modalOverlayStyle}>
          <div style={modalContentStyle}>
            <h3>Record Offline Payment</h3>
            <p className="text-sm text-gray-600 mb-4">
              Select method used at clinic counter:
            </p>

            <select
              value={offlineMethod}
              onChange={(e) => setOfflineMethod(e.target.value)}
              style={selectStyle}
            >
              <option value="Cash">💵 Cash</option>
              <option value="POS Machine">💳 POS Terminal (Card Machine)</option>
              <option value="Bank Transfer">🏦 Bank Wire Transfer</option>
              <option value="Cheque">📜 Cheque</option>
            </select>

            <div
              style={{
                display: "flex",
                justifyContent: "flex-end",
                gap: "10px",
                marginTop: "20px",
              }}
            >
              <button
                onClick={() => setSelectedInvoiceForOfflinePay(null)}
                style={cancelButtonStyle}
              >
                Cancel
              </button>
              <button
                onClick={handleOfflinePayment}
                style={confirmButtonStyle}
              >
                Save Record
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Stripe Card Gateway */}
      {selectedInvoiceForStripe && (
        <StripePaymentModal
          invoice={selectedInvoiceForStripe}
          onClose={() => setSelectedInvoiceForStripe(null)}
          onSuccess={() => {
            setSelectedInvoiceForStripe(null);
            fetchInvoices();
          }}
        />
      )}

      {/* Modal: Printable / PDF Download */}
      {selectedInvoiceForPrint && (
        <PrintableInvoiceModal
          invoice={selectedInvoiceForPrint}
          onClose={() => setSelectedInvoiceForPrint(null)}
        />
      )}
    </div>
  );
};

const cardStyle = { background: "#fff", padding: "16px", borderRadius: "8px", border: "1px solid #e5e7eb" };
const tableContainerStyle = { background: "#fff", borderRadius: "8px", border: "1px solid #e5e7eb", overflow: "hidden" };
const cellStyle = { padding: "12px 16px", fontSize: "14px" };
const inputStyle = { padding: "10px", borderRadius: "6px", border: "1px solid #d1d5db", fontSize: "14px", outline: "none" };
const paidBadge = { background: "#dcfce7", color: "#15803d", padding: "4px 8px", borderRadius: "12px", fontSize: "12px", fontWeight: "bold" };
const pendingBadge = { background: "#fef3c7", color: "#b45309", padding: "4px 8px", borderRadius: "12px", fontSize: "12px", fontWeight: "bold" };
const payButtonStyle = { background: "#22c55e", color: "#fff", border: "none", padding: "6px 12px", borderRadius: "6px", cursor: "pointer", fontWeight: "500" };
const stripeButtonStyle = { background: "#2563eb", color: "#fff", border: "none", padding: "6px 12px", borderRadius: "6px", cursor: "pointer", fontWeight: "500" };
const printButtonStyle = { background: "#6b7280", color: "#fff", border: "none", padding: "6px 12px", borderRadius: "6px", cursor: "pointer", fontWeight: "500" };
const modalOverlayStyle = { position: "fixed", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(0, 0, 0, 0.5)", display: "flex", justifyCenter: "center", alignItems: "center", zIndex: 1000 };
const modalContentStyle = { background: "#fff", padding: "24px", borderRadius: "12px", width: "100%", maxWidth: "400px" };
const selectStyle = { width: "100%", padding: "10px", borderRadius: "6px", border: "1px solid #d1d5db", fontSize: "14px", outline: "none" };
const cancelButtonStyle = { padding: "8px 16px", borderRadius: "6px", border: "1px solid #d1d5db", background: "#fff", cursor: "pointer" };
const confirmButtonStyle = { padding: "8px 16px", borderRadius: "6px", border: "none", background: "#2563eb", color: "#fff", cursor: "pointer", fontWeight: "bold" };

export default BillingPage;