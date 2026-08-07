import mongoose from "mongoose";


const counterSchema = new mongoose.Schema({
  _id: { type: String, required: true }, // e.g. "invoice-2026"
  seq: { type: Number, default: 0 },
});

counterSchema.statics.getNext = async function (key) {
  const counter = await this.findByIdAndUpdate(
    key,
    { $inc: { seq: 1 } },
    { returnDocument: "after", upsert: true } 
  );

  return counter.seq;
};

export default mongoose.model("Counter", counterSchema);
