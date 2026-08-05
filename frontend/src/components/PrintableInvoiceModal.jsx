export default function PrintableInvoiceModal({ invoice, onClose }) {
  if (!invoice) return null;

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadPDF = async () => {
    try {
      const token = localStorage.getItem("token");
      const response = await fetch(`/api/invoices/${invoice._id}/download`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!response.ok) throw new Error("Failed to download PDF");

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `Invoice-${invoice.invoiceNumber || invoice._id.substring(0, 8)}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error("Download Error:", error);
      alert("Error downloading server-generated PDF. Using browser print instead.");
      window.print();
    }
  };

  const formattedDate = invoice.createdAt
    ? new Date(invoice.createdAt).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })
    : new Date().toLocaleDateString();

  const subtotal = Number(invoice.subtotal || invoice.amount || 0);
  const tax = Number(invoice.taxAmount || invoice.tax || 0);
  const discount = Number(invoice.discountAmount || invoice.discount || 0);
  const grandTotal = Number(invoice.grandTotal || invoice.amount || subtotal + tax - discount);

  const lineItems = invoice.items && invoice.items.length > 0
    ? invoice.items
    : [{ description: "General Medical Consultation", unitPrice: subtotal, quantity: 1, amount: subtotal }];

  // Safe Doctor Name Helper
  const getDoctorName = () => {
    if (!invoice.doctor && !invoice.doctorName) return "Unassigned";
    if (typeof invoice.doctorName === "string" && invoice.doctorName) return invoice.doctorName;
    if (typeof invoice.doctor === "string" && invoice.doctor) return invoice.doctor;
    if (typeof invoice.doctor === "object" && invoice.doctor !== null) {
      return (
        invoice.doctor.name ||
        invoice.doctor.fullName ||
        invoice.doctor.user?.name ||
        invoice.doctor.user?.fullName ||
        "Unassigned"
      );
    }
    return "Unassigned";
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50 overflow-y-auto">
      <div className="bg-white rounded-xl shadow-2xl max-w-2xl w-full p-8 space-y-6 print:p-0 print:shadow-none">
        
        {/* Actions */}
        <div className="flex justify-between items-center border-b pb-4 print:hidden">
          <h2 className="text-xl font-bold text-gray-800">Official Invoice & Receipt</h2>
          <div className="space-x-2">
            <button
              onClick={handleDownloadPDF}
              className="px-3 py-2 bg-green-600 hover:bg-green-700 text-white font-medium text-sm rounded-lg shadow"
            >
              📥 Download PDF
            </button>
            <button
              onClick={handlePrint}
              className="px-3 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium text-sm rounded-lg shadow"
            >
              🖨️ Print
            </button>
            <button onClick={onClose} className="px-3 py-2 bg-gray-100 text-gray-700 font-medium text-sm rounded-lg">
              Close
            </button>
          </div>
        </div>

        {/* Invoice Header */}
        <div className="space-y-6">
          <div className="flex justify-between items-start border-b border-gray-200 pb-6">
            <div>
              <h1 className="text-2xl font-bold text-blue-600">HealthBridge Hospital</h1>
              <p className="text-xs text-gray-500 mt-1">123 Health Sciences Blvd, Medical District</p>
              <p className="text-xs text-gray-500">Contact: billing@healthbridge.com | +1 (800) 555-0199</p>
            </div>
            <div className="text-right">
              <span className={`inline-block px-3 py-1 rounded-full text-xs font-bold uppercase ${
                invoice.status === "paid" ? "bg-green-100 text-green-800" : "bg-yellow-100 text-yellow-800"
              }`}>
                {invoice.status?.toUpperCase() || "PENDING"}
              </span>
              <p className="text-sm font-semibold text-gray-700 mt-2">
                Invoice #: <span className="font-mono text-blue-600">{invoice.invoiceNumber || `INV-${invoice._id?.slice(-6).toUpperCase()}`}</span>
              </p>
              <p className="text-xs text-gray-500">Issued: {formattedDate}</p>
            </div>
          </div>

          {/* Details */}
          <div className="grid grid-cols-2 gap-6 bg-gray-50 p-4 rounded-lg text-sm border border-gray-100">
            <div>
              <p className="text-xs font-bold text-gray-400 uppercase">Patient Information</p>
              <p className="font-semibold text-gray-800 mt-1">{invoice.patient?.name || "Patient"}</p>
              <p className="text-xs text-gray-600">{invoice.patient?.email || "N/A"}</p>
            </div>
            <div>
              <p className="text-xs font-bold text-gray-400 uppercase">Attending Doctor</p>
              <p className="font-semibold text-gray-800 mt-1">Dr. {getDoctorName()}</p>
              <p className="text-xs text-gray-600">{invoice.doctor?.specialization || "General Practitioner"}</p>
            </div>
          </div>

          {/* Line Items Table */}
          <div>
            <table className="w-full text-left text-sm border-collapse">
              <thead>
                <tr className="bg-gray-100 text-gray-600 font-semibold text-xs uppercase border-b">
                  <th className="p-3">Item Description</th>
                  <th className="p-3 text-center">Qty</th>
                  <th className="p-3 text-right">Unit Price</th>
                  <th className="p-3 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {lineItems.map((item, idx) => (
                  <tr key={idx}>
                    <td className="p-3 text-gray-800">{item.description}</td>
                    <td className="p-3 text-center text-gray-600">{item.quantity || 1}</td>
                    <td className="p-3 text-right text-gray-600">${Number(item.unitPrice || item.amount || 0).toFixed(2)}</td>
                    <td className="p-3 text-right font-medium text-gray-800">${Number(item.amount || 0).toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Calculation Summary */}
          <div className="grid grid-cols-2 gap-6 pt-4 border-t border-gray-200">
            <div className="space-y-1 text-xs text-gray-600 bg-blue-50 p-3 rounded-lg border border-blue-100">
              <p className="font-bold text-blue-900 text-sm mb-1">Payment Method</p>
              <p><span className="font-medium">Method:</span> {invoice.paymentMethod || "Pending Payment"}</p>
              {invoice.stripeReceiptUrl && (
                <a href={invoice.stripeReceiptUrl} target="_blank" rel="noreferrer" className="text-blue-600 underline text-xs">
                  View Stripe Digital Receipt
                </a>
              )}
            </div>

            <div className="space-y-2 text-right text-sm">
              <div className="flex justify-between text-gray-600">
                <span>Subtotal:</span>
                <span>${subtotal.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-gray-600">
                <span>Tax / VAT:</span>
                <span>${tax.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-gray-600">
                <span>Discount:</span>
                <span>-${discount.toFixed(2)}</span>
              </div>
              <div className="flex justify-between font-bold text-lg text-gray-900 pt-2 border-t">
                <span>Grand Total:</span>
                <span className="text-blue-600">${grandTotal.toFixed(2)}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}