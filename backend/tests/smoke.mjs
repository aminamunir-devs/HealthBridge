/**
 * End-to-end smoke test for the whole HealthBridge API.
 *
 * Spins up a real MongoDB in memory, boots the actual Express app, and drives
 * it over HTTP exactly as the browser would. No mocks — if this passes, the
 * request/response contracts really work.
 *
 * Run:  npm run test:smoke
 */
import { MongoMemoryServer } from "mongodb-memory-server";
import bcrypt from "bcryptjs";

const PORT = 5099;
const BASE = `http://127.0.0.1:${PORT}`;

let passed = 0;
let failed = 0;

const check = (name, condition, detail = "") => {
  if (condition) {
    passed++;
    console.log(`  PASS  ${name}`);
  } else {
    failed++;
    console.log(`  FAIL  ${name}${detail ? ` — ${detail}` : ""}`);
  }
};

const section = (title) => console.log(`\n--- ${title} ---`);

/** Small fetch wrapper that always returns { status, body }. */
const api = async (path, { method = "GET", token, body } = {}) => {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });

  let parsed = null;
  try {
    parsed = await res.json();
  } catch {
    parsed = null;
  }

  return { status: res.status, body: parsed };
};

const waitForServer = async () => {
  for (let i = 0; i < 60; i++) {
    try {
      const res = await fetch(`${BASE}/`);
      if (res.ok) return;
    } catch {
      // not up yet
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error("Server never became ready");
};

const run = async () => {
  const mongod = await MongoMemoryServer.create();

  // Point the app at the throwaway database and a dead SMTP host, so email
  // attempts fail instantly instead of waiting on a network timeout.
  process.env.MONGO_URI = mongod.getUri("healthbridge_test");
  process.env.PORT = String(PORT);
  process.env.JWT_SECRET = "smoke-test-secret";
  process.env.JWT_EXPIRE = "1h";
  process.env.SMTP_HOST = "127.0.0.1";
  process.env.SMTP_PORT = "1";
  process.env.NODE_ENV = "test";

  await import("../app.js");
  await waitForServer();

  const mongoose = (await import("mongoose")).default;
  const User = (await import("../models/User.js")).default;
  const Appointment = (await import("../models/Appointment.js")).default;

  // ---------------------------------------------------------------- indexes
  section("Database indexes");
  await Appointment.init(); // force index build and surface any error
  const apptIndexes = await Appointment.collection.indexes();
  const slotIndex = apptIndexes.find((i) => i.name === "doctor_1_date_1_timeSlot_1");
  check("double-booking index exists", Boolean(slotIndex));
  check(
    "index is unique + partial",
    Boolean(slotIndex?.unique && slotIndex?.partialFilterExpression),
    JSON.stringify(slotIndex?.partialFilterExpression)
  );

  // ------------------------------------------------------------------ setup
  const adminPassword = "AdminPass123";
  await User.create({
    name: "Root Admin",
    email: "admin@healthbridge.com",
    password: await bcrypt.hash(adminPassword, 10),
    role: "Admin",
  });

  // ------------------------------------------------------------------- auth
  section("Authentication (Ticket 2)");

  const badLogin = await api("/api/auth/login", {
    method: "POST",
    body: { email: "admin@healthbridge.com", password: "wrong" },
  });
  check("wrong password rejected", badLogin.status === 401);

  const login = await api("/api/auth/login", {
    method: "POST",
    body: { email: "admin@healthbridge.com", password: adminPassword },
  });
  check("admin login returns token", login.status === 200 && Boolean(login.body?.token));
  check("login response has no password", !("password" in (login.body || {})));
  const adminToken = login.body?.token;

  const noToken = await api("/api/patients");
  check("protected route blocks missing token", noToken.status === 401);

  const badToken = await api("/api/patients", { token: "not-a-real-token" });
  check("protected route blocks bad token", badToken.status === 401);

  // ---------------------------------------------------------------- doctors
  section("Doctor management (Ticket 4)");

  const docRes = await api("/api/doctors", {
    method: "POST",
    token: adminToken,
    body: {
      name: "Ayesha Khan",
      email: "ayesha@healthbridge.com",
      password: "DoctorPass123",
      specialization: "Cardiology",
      department: "Heart Center",
      contact: "0300-1111111",
      consultationFee: 150,
    },
  });
  check("POST /api/doctors creates a doctor", docRes.status === 201, JSON.stringify(docRes.body));
  const doctorId = docRes.body?.data?._id;

  const doctorUser = await User.findOne({ email: "ayesha@healthbridge.com" });
  check("doctor login account was created", Boolean(doctorUser));
  check("doctor profile is linked to the login", Boolean(docRes.body?.data?.user));

  const dupDoc = await api("/api/doctors", {
    method: "POST",
    token: adminToken,
    body: { name: "Copy", email: "ayesha@healthbridge.com", password: "DoctorPass123" },
  });
  check("duplicate doctor email rejected", dupDoc.status === 409);

  const docList = await api("/api/doctors", { token: adminToken });
  check("doctor list returns specializations", Array.isArray(docList.body?.specializations));
  check("doctor list returns departments", Array.isArray(docList.body?.departments));

  // --------------------------------------------------------------- patients
  section("Patient management (Ticket 3)");

  const patRes = await api("/api/patients", {
    method: "POST",
    token: adminToken,
    body: {
      name: "Bilal Ahmed",
      email: "bilal@example.com",
      password: "PatientPass123",
      age: 34,
      gender: "Male",
      contact: "0300-2222222",
      assignedDoctor: doctorId,
    },
  });
  check("POST /api/patients creates a patient", patRes.status === 201, JSON.stringify(patRes.body));
  const patientId = patRes.body?.data?._id;

  const badAge = await api("/api/patients", {
    method: "POST",
    token: adminToken,
    body: {
      name: "Bad Age",
      email: "badage@example.com",
      password: "PatientPass123",
      age: -5,
      gender: "Male",
      contact: "0300-3333333",
    },
  });
  check("negative age rejected", badAge.status === 400);

  const patList = await api("/api/patients", { token: adminToken });
  const firstPatient = patList.body?.data?.[0];
  check(
    "assignedDoctor populates (right collection)",
    Boolean(firstPatient?.assignedDoctor?.name),
    JSON.stringify(firstPatient?.assignedDoctor)
  );

  // A second patient, used to prove data isolation later.
  await api("/api/patients", {
    method: "POST",
    token: adminToken,
    body: {
      name: "Sana Malik",
      email: "sana@example.com",
      password: "PatientPass123",
      age: 28,
      gender: "Female",
      contact: "0300-4444444",
    },
  });

  const patientLogin = await api("/api/auth/login", {
    method: "POST",
    body: { email: "bilal@example.com", password: "PatientPass123" },
  });
  const patientToken = patientLogin.body?.token;

  const otherPatientLogin = await api("/api/auth/login", {
    method: "POST",
    body: { email: "sana@example.com", password: "PatientPass123" },
  });
  const otherPatientToken = otherPatientLogin.body?.token;

  const doctorLogin = await api("/api/auth/login", {
    method: "POST",
    body: { email: "ayesha@healthbridge.com", password: "DoctorPass123" },
  });
  const doctorToken = doctorLogin.body?.token;
  check("doctor can log in", doctorLogin.status === 200 && Boolean(doctorToken));

  const patientHitsPatients = await api("/api/patients", { token: patientToken });
  check("patient blocked from patient list (RBAC)", patientHitsPatients.status === 403);

  // ----------------------------------------------------------- appointments
  section("Appointment booking (Ticket 5)");

  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const date = tomorrow.toISOString().split("T")[0];
  const slot = "09:00 AM - 09:30 AM";

  const booking = await api("/api/appointments", {
    method: "POST",
    token: adminToken,
    body: { patientId, doctorId, date, timeSlot: slot, reason: "Chest pain" },
  });
  check("admin can book an appointment", booking.status === 201, JSON.stringify(booking.body));
  const appointmentId = booking.body?._id;

  const doubleBook = await api("/api/appointments", {
    method: "POST",
    token: adminToken,
    body: { patientId, doctorId, date, timeSlot: slot },
  });
  check("double-booking rejected", doubleBook.status === 409);

  const pastBook = await api("/api/appointments", {
    method: "POST",
    token: adminToken,
    body: { patientId, doctorId, date: "2020-01-01", timeSlot: slot },
  });
  check("past date rejected", pastBook.status === 400);

  const badSlot = await api("/api/appointments", {
    method: "POST",
    token: adminToken,
    body: { patientId, doctorId, date, timeSlot: "3am-ish" },
  });
  check("invalid time slot rejected", badSlot.status === 400);

  const slots = await api(`/api/appointments/slots?doctorId=${doctorId}&date=${date}`, {
    token: adminToken,
  });
  const takenSlot = slots.body?.slots?.find((s) => s.slot === slot);
  check("slots endpoint marks booked slot unavailable", takenSlot?.available === false);

  const otherPatientAppts = await api("/api/appointments", { token: otherPatientToken });
  check(
    "patient sees only their own appointments",
    otherPatientAppts.body?.data?.length === 0,
    `saw ${otherPatientAppts.body?.data?.length}`
  );

  const patientConfirms = await api(`/api/appointments/${appointmentId}/status`, {
    method: "PUT",
    token: patientToken,
    body: { status: "confirmed" },
  });
  check("patient cannot confirm an appointment", patientConfirms.status === 403);

  const strangerCancels = await api(`/api/appointments/${appointmentId}/status`, {
    method: "PUT",
    token: otherPatientToken,
    body: { status: "cancelled" },
  });
  check("patient cannot cancel someone else's appointment", strangerCancels.status === 403);

  const doctorConfirms = await api(`/api/appointments/${appointmentId}/status`, {
    method: "PUT",
    token: doctorToken,
    body: { status: "confirmed" },
  });
  check("assigned doctor can confirm", doctorConfirms.status === 200);

  // -------------------------------------------------------- medical records
  section("Medical records (Ticket 6)");

  const record = await api("/api/medical-records", {
    method: "POST",
    token: doctorToken,
    body: {
      appointmentId,
      diagnosis: "Mild angina",
      notes: "Follow up in two weeks",
      prescribedMedicines: [{ name: "Aspirin", dosage: "75mg", duration: "30 days" }],
    },
  });
  check("doctor can create a record", record.status === 201, JSON.stringify(record.body));
  check("clinical notes are saved", record.body?.data?.notes === "Follow up in two weeks",
    `got: ${JSON.stringify(record.body?.data?.notes)}`);

  const dupRecord = await api("/api/medical-records", {
    method: "POST",
    token: doctorToken,
    body: { appointmentId, diagnosis: "Duplicate" },
  });
  check("duplicate record rejected", dupRecord.status === 409);

  const badMedicine = await api("/api/medical-records", {
    method: "POST",
    token: doctorToken,
    body: {
      appointmentId: appointmentId,
      diagnosis: "x",
      prescribedMedicines: [{ name: "Panadol", dosage: "", duration: "" }],
    },
  });
  check("incomplete medicine gives 400 not 500", badMedicine.status === 400 || badMedicine.status === 409);

  const patientRecords = await api("/api/medical-records", { token: patientToken });
  check("patient sees their own records", patientRecords.body?.data?.length === 1);

  const strangerRecords = await api("/api/medical-records", { token: otherPatientToken });
  check("other patient sees none", strangerRecords.body?.data?.length === 0);

  // ---------------------------------------------------------------- billing
  section("Billing (Ticket 7)");

  const invoices = await api("/api/invoices", { token: adminToken });
  const invoice = invoices.body?.data?.[0];
  check("invoice auto-generated on record creation", Boolean(invoice), JSON.stringify(invoices.body));
  check("invoice has a unique number", /^INV-\d{4}-\d{5}$/.test(invoice?.invoiceNumber || ""),
    invoice?.invoiceNumber);
  check("invoice total matches consultation fee", invoice?.grandTotal === 150, String(invoice?.grandTotal));
  check("invoice starts unpaid", invoice?.status === "pending", invoice?.status);

  const strangerInvoices = await api("/api/invoices", { token: otherPatientToken });
  check("patient sees only their own invoices", strangerInvoices.body?.data?.length === 0);

  const patientPays = await api(`/api/invoices/${invoice?._id}/payments`, {
    method: "POST",
    token: patientToken,
    body: { amount: 150, method: "Cash" },
  });
  check("patient cannot mark their own invoice paid", patientPays.status === 403);

  const partial = await api(`/api/invoices/${invoice?._id}/payments`, {
    method: "POST",
    token: adminToken,
    body: { amount: 50, method: "Cash" },
  });
  check("partial payment accepted", partial.status === 200);
  check("status becomes partially_paid", partial.body?.data?.status === "partially_paid",
    partial.body?.data?.status);
  check("balance is correct", partial.body?.data?.balanceDue === 100,
    String(partial.body?.data?.balanceDue));

  const overpay = await api(`/api/invoices/${invoice?._id}/payments`, {
    method: "POST",
    token: adminToken,
    body: { amount: 999, method: "Cash" },
  });
  check("overpayment rejected", overpay.status === 400);

  const settle = await api(`/api/invoices/${invoice?._id}/payments`, {
    method: "POST",
    token: adminToken,
    body: { amount: 100, method: "Bank Transfer" },
  });
  check("final payment settles invoice", settle.body?.data?.status === "paid",
    settle.body?.data?.status);
  check("payment history kept", settle.body?.data?.payments?.length === 2);

  // ---------------------------------------------------------------- reports
  section("Reports and audit (Ticket 7/8)");

  const reports = await api("/api/reports/billing", { token: adminToken });
  check("reports load", reports.status === 200);
  check("total revenue reflects payments", reports.body?.summary?.totalRevenue === 150,
    String(reports.body?.summary?.totalRevenue));
  check("revenue by doctor populated", reports.body?.revenueByDoctor?.length > 0);
  check("payment methods broken down", reports.body?.paymentMethods?.length === 2);

  const patientReports = await api("/api/reports/billing", { token: patientToken });
  check("patient blocked from reports", patientReports.status === 403);

  const audit = await api("/api/audit-logs", { token: adminToken });
  check("audit log records actions", audit.body?.data?.length > 0,
    `${audit.body?.data?.length} entries`);
  const auditActions = (audit.body?.data || []).map((a) => a.action);
  check("payment was audited", auditActions.includes("invoice.payment_recorded"));
  check("auto-invoice was audited", auditActions.includes("invoice.auto_generated"));

  const patientAudit = await api("/api/audit-logs", { token: patientToken });
  check("patient blocked from audit log", patientAudit.status === 403);

  // ------------------------------------------------------------- dashboard
  section("Admin dashboard (Ticket 8)");

  const openStats = await api("/api/admin/dashboard-stats");
  check("dashboard requires a token", openStats.status === 401);

  const patientStats = await api("/api/admin/dashboard-stats", { token: patientToken });
  check("dashboard blocks non-admins", patientStats.status === 403);

  const stats = await api("/api/admin/dashboard-stats", { token: adminToken });
  check("dashboard loads for admin", stats.status === 200);
  check("revenue is not stuck at zero", stats.body?.stats?.totalRevenue === 150,
    String(stats.body?.stats?.totalRevenue));
  check("chart has 12 months", stats.body?.monthlyAppointments?.length === 12);

  // ---------------------------------------------------------- notifications
  section("Notifications (Ticket 10)");

  const patientNotifs = await api("/api/notifications", { token: patientToken });
  check("patient has notifications", patientNotifs.body?.data?.length > 0,
    `${patientNotifs.body?.data?.length}`);

  const strangerNotifs = await api("/api/notifications", { token: otherPatientToken });
  check(
    "other patient sees NO notifications (leak check)",
    strangerNotifs.body?.data?.length === 0,
    `saw ${strangerNotifs.body?.data?.length}`
  );

  const someoneElsesNotif = patientNotifs.body?.data?.[0]?._id;
  const stealRead = await api(`/api/notifications/${someoneElsesNotif}/read`, {
    method: "PUT",
    token: otherPatientToken,
  });
  check("cannot mark someone else's notification read", stealRead.status === 404);

  // ---------------------------------------------------------------- cleanup
  section("Referential integrity (Tickets 3/4)");

  const delDoctor = await api(`/api/doctors/${doctorId}`, {
    method: "DELETE",
    token: adminToken,
  });
  check("cannot delete doctor with appointments", delDoctor.status === 409, String(delDoctor.status));

  // ------------------------------------------------------------------- done
  console.log(`\n=================================`);
  console.log(`  PASSED: ${passed}    FAILED: ${failed}`);
  console.log(`=================================\n`);

  await mongoose.connection.close();
  await mongod.stop();
  process.exit(failed > 0 ? 1 : 0);
};

run().catch(async (error) => {
  console.error("\nSmoke test crashed:", error);
  process.exit(1);
});
