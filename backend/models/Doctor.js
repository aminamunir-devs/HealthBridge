import mongoose from "mongoose";

const doctorSchema=new mongoose.Schema({
    name:{
        type:String,
        trim:[true,"Doctor name is required"],
        required:true,

    },
    specialization:{
        type:String,
        required:[true,"Specialization is required"],
        trim:true,
    },
    department:{
        type:String,
        required:[true,"Department is required"],
        trim:true,
    },
    contact:{
        type:String,
        required: [true, 'Contact number is required'],
      trim: true,
    },
    email:{
        type:String,
       required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
    },
    availability:{
        type: [String], // Array of strings e.g. ["Mon 9AM-1PM", "Wed 2PM-6PM"]
      default: ['Mon-Fri: 9:00 AM - 5:00 PM'],

    }
},
{timestamps:true}

)

const Doctor = mongoose.model("Doctor", doctorSchema);
export default Doctor;