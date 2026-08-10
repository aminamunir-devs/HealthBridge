const money = (value) => `$${Number(value || 0).toFixed(2)}`;
const formatDate = (value) =>
  value ? new Date(value).toLocaleDateString() : "-";

/**
 * Full invoice view. "Print / Save as PDF" opens the browser print dialog,
 * where the user can either print or choose "Save as PDF" as the destination.
 * The `print-area` / `no-print` classes in index.css hide everything else.
 */
export default function PrintableInvoiceModal({ invoice, onClose }) {
  if (!invoice) return null;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-xl max-w-3xl w-full max-h-[90vh] flex flex-col">
        {/* Toolbar — hidden when printing */}
        <div className="no-print flex justify-between items-center px-6 py-4 border-b border-gray-100">
          <h2 className="text-lg font-bold text-gray-900">
            Invoice {invoice.invoiceNumber}
          </h2>
          <div className="flex items-center gap-2">
            <button
              onClick={() => window.print()}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold rounded-lg cursor-pointer"
            >
              Print / Save as PDF
            </button>
            <button
              onClick={onClose}
              className="px-4 py-2 border border-gray-300 text-sm font-medium text-gray-600 rounded-lg hover:bg-gray-50 cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>

        {/* Everything below is what actually prints */}
        <div className="print-area overflow-y-auto p-8 text-sm text-gray-700">
          {/* Clinic header */}
          <div className="flex justify-between items-start border-b border-gray-200 pb-6">
            <div>
              <h1 className="text-2xl font-bold text-blue-600">HealthBridge</h1>
              <p className="text-xs text-gray-500 mt-1">
                Hospital Management System
                <br />
                billing@healthbridge.com
              </p>
            </div>
            <div className="text-right">
              <p className="text-xs uppercase font-bold text-gray-400">Invoice</p>
              <p className="font-mono font-bold text-gray-900">
                {invoice.invoiceNumber}
              </p>
              <span
                className={`inline-block mt-2 px-2.5 py-1 rounded-full text-xs font-semibold ${
                  invoice.status === "paid"
                    ? "bg-green-100 text-green-700"
                    : invoice.status === "cancelled" || invoice.status === "refunded"
                    ? "bg-gray-100 text-gray-600"
                    : "bg-amber-100 text-amber-700"
                }`}
              >
                {String(invoice.status || "pending").replace("_", " ").toUpperCase()}
              </span>
            </div>
          </div>

          {/* Parties and dates */}
          <div className="grid grid-cols-2 gap-6 py-6 border-b border-gray-200">
            <div>
              <p className="text-xs uppercase font-bold text-gray-400 mb-1">Billed To</p>
              <p className="font-semibold text-gray-900">
                {invoice.patient?.name || "-"}
              </p>
              <p className="text-xs text-gray-500">{invoice.patient?.contact || ""}</p>
            </div>
            <div className="text-right">
              <p className="text-xs uppercase font-bold text-gray-400 mb-1">Doctor</p>
              <p className="font-semibold text-gray-900">
                Dr. {invoice.doctor?.name || "-"}
              </p>
              <p className="text-xs text-gray-500">
                {invoice.doctor?.specialization || ""}
              </p>
            </div>

            <div>
              <p className="text-xs text-gray-500">
                <strong>Invoice date:</strong> {formatDate(invoice.invoiceDate)}
              </p>
              <p className="text-xs text-gray-500">
                <strong>Due date:</strong> {formatDate(invoice.dueDate)}
              </p>
            </div>
            <div className="text-right">
              <p className="text-xs text-gray-500">
                <strong>Appointment:</strong> {formatDate(invoice.appointment?.date)}{" "}
                {invoice.appointment?.timeSlot || ""}
              </p>
            </div>
          </div>

          {/* Line items */}
          <table className="w-full my-6">
            <thead>
              <tr className="border-b border-gray-200 text-xs uppercase text-gray-400">
                <th className="text-left py-2">Description</th>
                <th className="text-left py-2">Category</th>
                <th className="text-right py-2">Qty</th>
                <th className="text-right py-2">Unit Price</th>
                <th className="text-right py-2">Total</th>
              </tr>
            </thead>
            <tbody>
              {(invoice.items || []).map((item, index) => (
                <tr key={index} className="border-b border-gray-100">
                  <td className="py-2.5 font-medium text-gray-900">
                    {item.description}
                  </td>
                  <td className="py-2.5 text-gray-500 text-xs">{item.category}</td>
                  <td className="py-2.5 text-right">{item.quantity}</td>
                  <td className="py-2.5 text-right">{money(item.unitPrice)}</td>
                  <td className="py-2.5 text-right font-medium">{money(item.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Totals */}
          <div className="flex justify-end">
            <div className="w-64 space-y-1.5">
              <div className="flex justify-between text-gray-600">
                <span>Subtotal</span>
                <span>{money(invoice.subtotal)}</span>
              </div>
              {invoice.discountAmount > 0 && (
                <div className="flex justify-between text-gray-600">
                  <span>Discount</span>
                  <span>-{money(invoice.discountAmount)}</span>
                </div>
              )}
              {invoice.taxAmount > 0 && (
                <div className="flex justify-between text-gray-600">
                  <span>Tax ({invoice.taxRate}%)</span>
                  <span>{money(invoice.taxAmount)}</span>
                </div>
              )}
              <div className="flex justify-between border-t border-gray-200 pt-2 font-bold text-gray-900 text-base">
                <span>Grand Total</span>
                <span>{money(invoice.grandTotal)}</span>
              </div>
              <div className="flex justify-between text-green-600">
                <span>Paid</span>
                <span>{money(invoice.amountPaid)}</span>
              </div>
              <div className="flex justify-between font-semibold text-gray-900">
                <span>Balance Due</span>
                <span>{money(invoice.balanceDue)}</span>
              </div>
            </div>
          </div>

          {/* Payment history */}
          {invoice.payments?.length > 0 && (
            <div className="mt-8 pt-4 border-t border-gray-200">
              <p className="text-xs uppercase font-bold text-gray-400 mb-2">
                Payment History
              </p>
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-gray-400">
                    <th className="text-left py-1">Date</th>
                    <th className="text-left py-1">Method</th>
                    <th className="text-left py-1">Transaction</th>
                    <th className="text-right py-1">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {invoice.payments.map((payment, index) => (
                    <tr key={index} className="border-t border-gray-100">
                      <td className="py-1.5">{formatDate(payment.paidAt)}</td>
                      <td className="py-1.5">{payment.method}</td>
                      <td className="py-1.5 font-mono text-gray-500">
                        {payment.transactionId || "-"}
                      </td>
                      <td className="py-1.5 text-right font-medium">
                        {money(payment.amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {invoice.notes && (
            <div className="mt-6 text-xs text-gray-500">
              <strong>Notes:</strong> {invoice.notes}
            </div>
          )}

          <p className="mt-8 text-center text-xs text-gray-400">
            Thank you for choosing HealthBridge.
          </p>
        </div>
      </div>
    </div>
  );
}
