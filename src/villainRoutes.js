import { Router } from "express";
import Villain from "./Villain.js";

const router = Router();

router.get("/", async (_req, res) => {
  try { res.json(await Villain.find().sort({ createdAt: -1 })); }
  catch { res.status(500).json({ message: "Could not fetch villains" }); }
});

router.post("/", async (req, res) => {
  try {
    const villain = await Villain.create(req.body);
    res.status(201).json(villain);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

router.put("/:id", async (req, res) => {
  try {
    const villain = await Villain.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
    if (!villain) return res.status(404).json({ message: "Villain not found" });
    res.json(villain);
  } catch (error) { res.status(400).json({ message: error.message }); }
});

router.delete("/:id", async (req, res) => {
  try {
    const villain = await Villain.findByIdAndDelete(req.params.id);
    if (!villain) return res.status(404).json({ message: "Villain not found" });
    res.json({ message: "Villain deleted" });
  } catch { res.status(500).json({ message: "Could not delete villain" }); }
});

export default router;
