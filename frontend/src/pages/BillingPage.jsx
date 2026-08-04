import React, { useState, useEffect, useRef } from "react";

const BillingPage = () => {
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

  const printRef = useRef();
  const token = localStorage.getItem("token");

  // Fetch Invoices
  const fetchInvoices = async () => {
    try {
      setLoading(true);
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
  };

  useEffect(() => {
    fetchInvoices();
  }, []);

  // Handle Confirm Payment
  const handleConfirmPayment = async () => {
    if (!selectedInvoiceId) return;
    try {
      const response = await fetch(`/api/invoices/${selectedInvoiceId}/pay`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ paymentMethod }),
      });

      const data = await response.json();
      if (data.success) {
        setIsPayModalOpen(false);
        setSelectedInvoiceId(null);
        fetchInvoices();
      } else {
        alert(data.message || "Failed to mark invoice as paid");
      }
    } catch (error) {
      console.error("Payment error:", error);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  // Safe Filtered Invoices Logic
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
    .reduce((sum, i) => sum + (i.amount || 0), 0);

  return (
    <div style={{ padding: "24px", maxWidth: "1200px", margin: "0 auto" }}>
      <div className="no-print" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "20px" }}>
        <h2>Billing & Invoices</h2>
      </div>

      {/* Metrics Header */}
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

      {/* Search & Filter Bar */}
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

      {/* Invoices Table */}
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
                  <td style={cellStyle}>${(inv.amount || 0).toFixed(2)}</td>
                  <td style={cellStyle}>
                    <span style={inv.status === "paid" ? paidBadge : pendingBadge}>
                      {inv.status?.toUpperCase() || "PENDING"}
                    </span>
                  </td>
                  <td style={{ ...cellStyle, display: "flex", gap: "8px" }}>
                    {inv.status !== "paid" && (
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

      {/* PROCESS PAYMENT MODAL */}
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

      {/* PRINTABLE INVOICE RECEIPT MODAL */}
      {selectedInvoiceForPrint && (
        <div style={modalOverlayStyle}>
          <div style={{ ...modalContentStyle, maxWidth: "600px", padding: "32px" }} ref={printRef}>
            <div style={{ display: "flex", justifyContent: "space-between", borderBottom: "2px solid #2563eb", paddingBottom: "16px", marginBottom: "20px" }}>
              <div>
                <h2 style={{ margin: 0, color: "#2563eb" }}>HealthBridge Hospital</h2>
                <small style={{ color: "#6b7280" }}>Official Medical Receipt</small>
              </div>
              <div style={{ textAlign: "right" }}>
                <h4 style={{ margin: 0 }}>INVOICE #{selectedInvoiceForPrint._id?.substring(0, 8).toUpperCase()}</h4>
                <small style={{ color: "#6b7280" }}>Date: {new Date().toLocaleDateString()}</small>
              </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px", marginBottom: "24px" }}>
              <div>
                <p style={{ margin: 0, fontWeight: "bold", fontSize: "12px", color: "#6b7280" }}>PATIENT DETAILS</p>
                <p style={{ margin: "4px 0", fontWeight: "bold" }}>{typeof selectedInvoiceForPrint.patient === "object" ? selectedInvoiceForPrint.patient?.name : selectedInvoiceForPrint.patient || "N/A"}</p>
                <p style={{ margin: 0, fontSize: "14px", color: "#4b5563" }}>{selectedInvoiceForPrint.patient?.email || ""}</p>
              </div>
              <div>
                <p style={{ margin: 0, fontWeight: "bold", fontSize: "12px", color: "#6b7280" }}>ATTENDING DOCTOR</p>
                <p style={{ margin: "4px 0", fontWeight: "bold" }}>{typeof selectedInvoiceForPrint.doctor === "object" ? selectedInvoiceForPrint.doctor?.name : selectedInvoiceForPrint.doctor || "N/A"}</p>
                <p style={{ margin: 0, fontSize: "14px", color: "#4b5563" }}>{selectedInvoiceForPrint.doctor?.specialization || "General Medicine"}</p>
              </div>
            </div>

            <table style={{ width: "100%", borderCollapse: "collapse", marginBottom: "24px" }}>
              <thead>
                <tr style={{ backgroundColor: "#f3f4f6" }}>
                  <th style={{ padding: "8px", textAlign: "left", fontSize: "12px" }}>DESCRIPTION</th>
                  <th style={{ padding: "8px", textAlign: "right", fontSize: "12px" }}>AMOUNT</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td style={{ padding: "12px 8px", borderBottom: "1px solid #e5e7eb" }}>
                    Medical Consultation & Procedure
                  </td>
                  <td style={{ padding: "12px 8px", textAlign: "right", borderBottom: "1px solid #e5e7eb" }}>
                    ${(selectedInvoiceForPrint.amount || 0).toFixed(2)}
                  </td>
                </tr>
              </tbody>
            </table>

            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "24px" }}>
              <div>
                <span style={selectedInvoiceForPrint.status === "paid" ? paidBadge : pendingBadge}>
                  STATUS: {selectedInvoiceForPrint.status?.toUpperCase()}
                </span>
                {selectedInvoiceForPrint.paymentMethod && (
                  <p style={{ margin: "4px 0 0 0", fontSize: "12px", color: "#4b5563" }}>
                    Paid via: {selectedInvoiceForPrint.paymentMethod}
                  </p>
                )}
              </div>
              <div style={{ textAlign: "right" }}>
                <span style={{ fontSize: "14px", color: "#6b7280" }}>Total Due: </span>
                <span style={{ fontSize: "20px", fontWeight: "bold", color: "#111827" }}>
                  ${(selectedInvoiceForPrint.amount || 0).toFixed(2)}
                </span>
              </div>
            </div>

            <div className="no-print" style={{ display: "flex", justifyContent: "flex-end", gap: "12px", borderTop: "1px solid #e5e7eb", paddingTop: "16px" }}>
              <button onClick={() => setSelectedInvoiceForPrint(null)} style={cancelButtonStyle}>
                Close
              </button>
              <button onClick={handlePrint} style={{ ...confirmButtonStyle, background: "#16a34a" }}>
                🖨️ Print / Save PDF
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// Inline CSS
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