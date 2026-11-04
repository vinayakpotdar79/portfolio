import express from "express";
import sql from "../config/db.js";
interface Message {
    name: string;
    email: string;
    message: string;
}

const router = express.Router();
// console.log("Router initialized");
// Make sure the table exists so the first message doesn't fail on a fresh database.
// sql`CREATE TABLE IF NOT EXISTS messages (
//   id SERIAL PRIMARY KEY,
//   name TEXT NOT NULL,
//   email TEXT NOT NULL,
//   message TEXT NOT NULL,
//   created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
// )`.catch((error) => console.error("Failed to ensure messages table:", error));

router.get("/health", (req, res) => {
  res.status(200).json({ message: "Server is running!" });
});

router.post("/contact", async (req, res) => {
    const data: Message = req.body;
  const { name, email, message } = data;
    const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  if (!emailValid) {
    res.status(400).json({ message: "Invalid email address" });
    return;
  }
  try {
    await sql`INSERT INTO messages (name, email, message) VALUES (${name.trim()}, ${email.trim()}, ${message.trim()})`;
    res.status(200).json({ message: "Message received successfully!" });
  } catch (error) {
    console.error("Error saving message to database:", error);
    res.status(500).json({ message: "Internal server error" });
  }
});

export default router;
