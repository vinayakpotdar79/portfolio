import express from "express";
import cors from "cors";
import "./config/env.js";
import route from "./routes/route.js";
import sql from "./config/db.js";

const app = express();
const PORT = process.env.PORT || 5000;

const allowedorigins = [ process.env.VITE_API_URL || "http://localhost:3000"];
app.use(cors({
  origin: allowedorigins
}));
sql`SELECT version()`.then((response) => {
  console.log("Database connected successfully!");
//   console.log(response);
}).catch((error) => {
  console.error("Database connection failed:", error);
});
app.use(express.json());
app.use("/api", route);

app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
})
