import express from "express";
import cors from "cors";
import mongoose from "mongoose";
import dotenv from "dotenv";
import villainRoutes from "./villainRoutes.js";

dotenv.config();
const app = express();

app.use(cors({ origin: "http://localhost:5173" }));
app.use(express.json());
app.get("/api/health", (_req, res) => res.json({ status: "ok", message: "Flame Threat API is running" }));
app.use("/api/villains", villainRoutes);

const PORT = process.env.PORT || 5000;
const start = async () => {
  try {
    if (process.env.MONGODB_URI) {
      await mongoose.connect(process.env.MONGODB_URI);
      console.log("Connected to MongoDB");
    } else {
      console.warn("MONGODB_URI missing. Add it to server/.env");
    }
    app.listen(PORT, () => console.log(`API running at http://localhost:${PORT}`));
  } catch (error) {
    console.error("Startup error:", error.message);
    process.exit(1);
  }
};
start();
