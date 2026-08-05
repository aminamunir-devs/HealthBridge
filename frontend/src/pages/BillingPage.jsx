import { useState, useEffect, useCallback } from "react";
import PrintableInvoiceModal from "../components/PrintableInvoiceModal";

const BillingPage = ({ user }) => {
  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(true);

  // Search & Filter State
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");

  // Payment Modal State
  const [isPayModalOpen, setIsPayModalOpen] = useState(false);
  const [selectedInvoiceId, setSelectedInvoiceId] = useState(null);
  const [paymentMethod, setPaymentMethod] = useState("Credit Card");

  // Printable Invoice Modal State
  const [selectedInvoiceForPrint, setSelectedInvoiceForPrint] = useState(null);

  const getToken = () => localStorage.getItem("token");

  const userRole = (user?.role || localStorage.getItem("role") || "").toLowerCase();
  const isAdminOrDoctor = userRole === "admin" || userRole === "administrator" || userRole.includes("doctor");

  // Reusable refetch function (e.g., after payments)
  const fetchInvoices = useCallback(async (isRefresh = false) => {
    try {
      if (isRefresh) setLoading(true);
      const token = getToken();
      const response = await fetch("/api/invoices", {
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
      });
      const data = await response.json();
      if (data.success) {
        setInvoices(data.data || []);
      }
    } catch (error) {
      console.error("Error fetching invoices:", error);
    } finally {
      setLoading(false);
    }
  }, []);

  // Fetch on mount cleanly without triggering synchronous setState
  useEffect(() => {
    let isMounted = true;

    const loadInitialData = async () => {
      try {
        const token = getToken();
        const response = await fetch("/api/invoices", {
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
        });
        const data = await response.json();
        if (isMounted && data.success) {
          setInvoices(data.data || []);
        }
      } catch (error) {
        console.error("Error fetching invoices:", error);
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    loadInitialData();

    return () => {
      isMounted = false;
    };
  }, []);

  const handleConfirmPayment = async () => {
    if (!selectedInvoiceId) return;
    try {
      const token = getToken();
      const response = await fetch(`/api/invoices/${selectedInvoiceId}/pay`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ paymentMethod }),
      });

      const data = await response.json();
      if (response.ok && data.success) {
        setIsPayModalOpen(false);
        setSelectedInvoiceId(null);
        fetchInvoices(true);
      } else {
        alert(data.message || "Failed to mark invoice as paid");
      }
    } catch (error) {
      console.error("Payment error:", error);
    }
  };

  const filteredInvoices = invoices.filter((inv) => {
    const patientName =
      typeof inv.patient === "object" && inv.patient?.name
        ? inv.patient.name
        : typeof inv.patient === "string"
        ? inv.patient
        : "";

    const searchLower = searchTerm.trim().toLowerCase();
    const matchesPatient =
      searchLower === "" ? true : patientName.toLowerCase().includes(searchLower);

    const matchesStatus =
      statusFilter === "ALL" ||
      (inv.status && inv.status.toLowerCase() === statusFilter.toLowerCase());

    return matchesPatient && matchesStatus;
  });

  const totalInvoices = invoices.length;
  const paidInvoices = invoices.filter((i) => i.status === "paid").length;
  const pendingInvoices = invoices.filter((i) => i.status !== "paid").length;
  const collectedRevenue = invoices
    .filter((i) => i.status === "paid")
    .reduce((sum, i) => sum + Number(i.amount || 0), 0);

  return (
    <div style={{ padding: "24px", maxWidth: "1200px", margin: "0 auto" }}>
      <div className="no-print" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "20px" }}>
        <h2>Billing & Invoices</h2>
      </div>

      <div className="no-print" style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "16px", marginBottom: "24px" }}>
        <div style={cardStyle}>
          <small>TOTAL INVOICES</small>
          <h3>{totalInvoices}</h3>
        </div>
        <div style={cardStyle}>
          <small>PAID INVOICES</small>
          <h3 style={{ color: "#16a34a" }}>{paidInvoices}</h3>
        </div>
        <div style={cardStyle}>
          <small>PENDING INVOICES</small>
          <h3 style={{ color: "#d97706" }}>{pendingInvoices}</h3>
        </div>
        <div style={cardStyle}>
          <small>COLLECTED REVENUE</small>
          <h3 style={{ color: "#2563eb" }}>${collectedRevenue.toFixed(2)}</h3>
        </div>
      </div>

      <div className="no-print" style={{ display: "flex", gap: "12px", marginBottom: "16px" }}>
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
        </select>
      </div>

      <div className="no-print" style={tableContainerStyle}>
        <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left" }}>
          <thead>
            <tr style={{ borderBottom: "1px solid #e5e7eb", backgroundColor: "#f9fafb" }}>
              <th style={cellStyle}>INVOICE ID</th>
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
                <td colSpan="7" style={{ padding: "24px", textAlign: "center", color: "#6b7280" }}>
                  Loading invoices...
                </td>
              </tr>
            ) : filteredInvoices.length === 0 ? (
              <tr>
                <td colSpan="7" style={{ padding: "24px", textAlign: "center", color: "#6b7280" }}>
                  No invoices match your search criteria.
                </td>
              </tr>
            ) : (
              filteredInvoices.map((inv) => (
                <tr key={inv._id} style={{ borderBottom: "1px solid #f3f4f6" }}>
                  <td style={cellStyle}>#{inv._id?.substring(0, 8).toUpperCase()}</td>
                  <td style={cellStyle}>{typeof inv.patient === "object" ? inv.patient?.name : inv.patient || "N/A"}</td>
                  <td style={cellStyle}>{typeof inv.doctor === "object" ? inv.doctor?.name : inv.doctor || "N/A"}</td>
                  <td style={cellStyle}>{inv.paymentMethod || "Unpaid"}</td>
                  <td style={cellStyle}>${Number(inv.amount || 0).toFixed(2)}</td>
                  <td style={cellStyle}>
                    <span style={inv.status === "paid" ? paidBadge : pendingBadge}>
                      {inv.status?.toUpperCase() || "PENDING"}
                    </span>
                  </td>
                  <td style={{ ...cellStyle, display: "flex", gap: "8px" }}>
                    {inv.status !== "paid" && isAdminOrDoctor && (
                      <button
                        onClick={() => {
                          setSelectedInvoiceId(inv._id);
                          setIsPayModalOpen(true);
                        }}
                        style={payButtonStyle}
                      >
                        Mark Paid
                      </button>
                    )}
                    <button
                      onClick={() => setSelectedInvoiceForPrint(inv)}
                      style={printButtonStyle}
                    >
                      📄 View/Print
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {isPayModalOpen && (
        <div style={modalOverlayStyle}>
          <div style={modalContentStyle}>
            <h3 style={{ marginTop: 0, marginBottom: "16px" }}>Process Payment</h3>
            <p style={{ color: "#4b5563", fontSize: "14px", marginBottom: "20px" }}>
              Select payment method to complete invoice:
            </p>

            <select
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value)}
              style={selectStyle}
            >
              <option value="Credit Card">💳 Credit Card</option>
              <option value="Insurance">🛡️ Insurance</option>
              <option value="Cash">💵 Cash</option>
              <option value="Bank Transfer">🏦 Bank Transfer</option>
            </select>

            <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px", marginTop: "20px" }}>
              <button onClick={() => setIsPayModalOpen(false)} style={cancelButtonStyle}>
                Cancel
              </button>
              <button onClick={handleConfirmPayment} style={confirmButtonStyle}>
                Confirm Payment
              </button>
            </div>
          </div>
        </div>
      )}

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
const printButtonStyle = { background: "#6b7280", color: "#fff", border: "none", padding: "6px 12px", borderRadius: "6px", cursor: "pointer", fontWeight: "500" };
const modalOverlayStyle = { position: "fixed", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(0, 0, 0, 0.5)", display: "flex", justifyContent: "center", alignItems: "center", zIndex: 1000 };
const modalContentStyle = { background: "#fff", padding: "24px", borderRadius: "12px", width: "100%", maxWidth: "400px", boxShadow: "0 20px 25px -5px rgba(0,0,0,0.1)" };
const selectStyle = { width: "100%", padding: "10px", borderRadius: "6px", border: "1px solid #d1d5db", fontSize: "14px", outline: "none" };
const cancelButtonStyle = { padding: "8px 16px", borderRadius: "6px", border: "1px solid #d1d5db", background: "#fff", cursor: "pointer" };
const confirmButtonStyle = { padding: "8px 16px", borderRadius: "6px", border: "none", background: "#2563eb", color: "#fff", cursor: "pointer", fontWeight: "bold" };

export default BillingPage;