import dns from "node:dns";
import dotenv from "dotenv";

// Some networks can't route IPv6; prefer IPv4 so the Neon connection doesn't time out.
dns.setDefaultResultOrder("ipv4first");
dotenv.config();
