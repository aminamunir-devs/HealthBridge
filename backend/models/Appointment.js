import mongoose from 'mongoose';

const appointmentSchema = new mongoose.Schema(
  {
    patient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Patient',
      required: true,
    },
    doctor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Doctor',
      required: true,
    },
    date: {
      type: String, 
      required: true,
    },
    timeSlot: {
      type: String,
      required: true,
    },

    slotIndex: {
      type: Number,
      default: 0,
    },
    reason: {
      type: String,
      default: 'General Checkup',
    },
    status: {
      type: String,
      enum: ['pending', 'confirmed', 'cancelled', 'completed'],
      default: 'pending',
    },
  },
  { timestamps: true }
);


appointmentSchema.index(
  { doctor: 1, date: 1, timeSlot: 1 },
  {
    unique: true,
    partialFilterExpression: {
      status: { $in: ['pending', 'confirmed', 'completed'] },
    },
  }
);


appointmentSchema.index({ date: 1, slotIndex: 1 });

export default mongoose.model('Appointment', appointmentSchema);