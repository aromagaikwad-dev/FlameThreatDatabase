import mongoose from "mongoose";

const villainSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  ability: { type: String, required: true, trim: true },
  location: { type: String, default: "" },
  threat: { type: String, enum: ["Low", "Medium", "High", "Critical"], default: "Low" },
  latitude: { type: Number, default: null },
  longitude: { type: Number, default: null },
  notes: { type: String, default: "" }
}, { timestamps: true });

export default mongoose.model("Villain", villainSchema);
