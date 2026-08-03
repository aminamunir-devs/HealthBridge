import express from "express";
import dotenv from "dotenv";
import connectDB from "./config/db.js";
import routes from "./routes/authRoutes.js";
import patientRoutes from "./routes/patientRoutes.js";
import doctorRoutes from "./routes/doctorRoutes.js"
import appointmentRoutes from './routes/appointmentRoutes.js';
import medicalRecordRoutes from './routes/medicalRecordRoutes.js';


dotenv.config();
connectDB();
const app=express();
app.use(express.json());

app.use("/api/auth",routes)
app.use("/api/patients",patientRoutes)
app.use('/api/doctors', doctorRoutes);
app.use('/api/appointments', appointmentRoutes);
app.use('/api/medical-records', medicalRecordRoutes);

app.get("/",(req,res)=>{
    res.send("Backend Working");
});

const PORT=process.env.PORT;
app.listen(PORT,()=>{
    console.log(`server running on port ${PORT}`);
})