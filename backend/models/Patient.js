import mongoose from "mongoose";


const patientSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, "Please enter your name"],
    trim:true,
  },
  age: {
    type: Number,
    required: [true, "Please enter your age"],
  },
  gender: {
    type: String,
    enum:["Male","Female","Other"],
    required: [true, "Please enter your gender"],
  },
  contact: {
    type: String,
    required: [true, "Please Enter your contact Number"],
  },
  medicalHistory:{
    type:String,
    default:"None",
    
  },
  assignedDoctor:{
    type:mongoose.Schema.Types.ObjectId,
    ref:"User",
    required:[true,"Please assign a doctor"]
  }
},
{timestamps:true})
;
export default mongoose.model("Patient",patientSchema);

