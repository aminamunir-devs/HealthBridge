export default function PrintableInvoiceModal({ invoice, onClose }) {
  if (!invoice) return null;

  const handlePrint = () => {
    window.print();
  };

  const formattedDate = invoice.createdAt
    ? new Date(invoice.createdAt).toLocaleDateString("en-US", {
        year: "numeric",
        month: "long",
        day: "numeric",
      })
    : new Date().toLocaleDateString();

  const formattedPaymentDate = invoice.paymentDate
    ? new Date(invoice.paymentDate).toLocaleDateString("en-US", {
        year: "numeric",
        month: "long",
        day: "numeric",
      })
    : "N/A";


  const lineItems = invoice.items && invoice.items.length > 0
    ? invoice.items
    : [
        { description: "General Medical Consultation & Examination", amount: invoice.subtotal || invoice.amount || 100 },
      ];

  const subtotal = invoice.subtotal || invoice.amount || 100;
  const tax = invoice.tax || 0;
  const discount = invoice.discount || 0;
  const total = invoice.amount || subtotal + tax - discount;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50 overflow-y-auto">
      <div className="bg-white rounded-xl shadow-2xl max-w-2xl w-full p-8 space-y-6 print:p-0 print:shadow-none">
        
        
        <div className="flex justify-between items-center border-b pb-4 print:hidden">
          <h2 className="text-xl font-bold text-gray-800">Official Tax Invoice</h2>
          <div className="space-x-2">
            <button
              onClick={handlePrint}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium text-sm rounded-lg shadow transition-colors"
            >
              Print / Download PDF
            </button>
            <button
              onClick={onClose}
              className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 font-medium text-sm rounded-lg transition-colors"
            >
              Close
            </button>
          </div>
        </div>

      
        <div className="space-y-6">
          
          
          <div className="flex justify-between items-start border-b border-gray-200 pb-6">
            <div>
              <h1 className="text-2xl font-bold text-blue-600">HealthBridge Hospital</h1>
              <p className="text-xs text-gray-500 mt-1">123 Health Sciences Blvd, Medical District</p>
              <p className="text-xs text-gray-500">Contact: billing@healthbridge.com | +1 (800) 555-0199</p>
              <p className="text-xs text-gray-500">Tax ID: HB-9948201-X</p>
            </div>
            <div className="text-right">
              <span
                className={`inline-block px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wide mb-2 ${
                  invoice.status === "paid"
                    ? "bg-green-100 text-green-800 border border-green-300"
                    : "bg-yellow-100 text-yellow-800 border border-yellow-300"
                }`}
              >
                {invoice.status}
              </span>
              <p className="text-sm font-semibold text-gray-700">
                Invoice #: <span className="font-mono text-blue-600">HB-INV-{invoice._id?.slice(-6).toUpperCase()}</span>
              </p>
              <p className="text-xs text-gray-500">Issued: {formattedDate}</p>
            </div>
          </div>

        
          <div className="grid grid-cols-2 gap-6 bg-gray-50 p-4 rounded-lg text-sm border border-gray-100">
            <div>
              <p className="text-xs font-bold text-gray-400 uppercase">Billed To (Patient)</p>
              <p className="font-semibold text-gray-800 mt-1">{invoice.patient?.name || "Patient"}</p>
              <p className="text-xs text-gray-600">{invoice.patient?.email || "N/A"}</p>
              <p className="text-xs text-gray-600">Phone: {invoice.patient?.contact || "N/A"}</p>
            </div>
            <div>
              <p className="text-xs font-bold text-gray-400 uppercase">Attending Doctor</p>
              <p className="font-semibold text-gray-800 mt-1">Dr. {invoice.doctor?.name || "Practitioner"}</p>
              <p className="text-xs text-gray-600">Dept: {invoice.doctor?.department || "General Medicine"}</p>
              <p className="text-xs text-gray-600">Spec: {invoice.doctor?.specialization || "Clinical Consultation"}</p>
            </div>
          </div>

          
          <div>
            <table className="w-full text-left text-sm border-collapse">
              <thead>
                <tr className="bg-gray-100 text-gray-600 font-semibold text-xs uppercase border-b">
                  <th className="p-3">Service / Description</th>
                  <th className="p-3 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {lineItems.map((item, idx) => (
                  <tr key={idx}>
                    <td className="p-3 text-gray-800">{item.description}</td>
                    <td className="p-3 text-right font-medium text-gray-800">${item.amount.toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

         
          <div className="grid grid-cols-2 gap-6 pt-4 border-t border-gray-200">
           
            <div className="space-y-1 text-xs text-gray-600 bg-blue-50 p-3 rounded-lg border border-blue-100">
              <p className="font-bold text-blue-900 text-sm mb-1">Payment Details</p>
              <p><span className="font-medium">Payment Method:</span> {invoice.paymentMethod || "Unpaid"}</p>
              <p><span className="font-medium">Payment Date:</span> {formattedPaymentDate}</p>
              <p><span className="font-medium">Status:</span> {invoice.status === 'paid' ? 'Completed' : 'Pending Administrative Confirmation'}</p>
            </div>

            
            <div className="space-y-2 text-right text-sm">
              <div className="flex justify-between text-gray-600">
                <span>Subtotal:</span>
                <span>${subtotal.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-gray-600">
                <span>Tax / VAT (0%):</span>
                <span>${tax.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-gray-600">
                <span>Discount:</span>
                <span>-${discount.toFixed(2)}</span>
              </div>
              <div className="flex justify-between font-bold text-lg text-gray-900 pt-2 border-t">
                <span>Total Due:</span>
                <span className="text-blue-600">${total.toFixed(2)}</span>
              </div>
            </div>
          </div>

        
          <div className="text-center pt-6 border-t border-gray-100 text-xs text-gray-400">
            Thank you for choosing HealthBridge Medical Center. For payment queries, contact support@healthbridge.com.
          </div>
        </div>
      </div>
    </div>
  );
}