import express from "express";
import cors from "cors";
import bodyParser from "body-parser";
import path from "path";
import { fileURLToPath } from "url";
import { Low } from "lowdb";
import { JSONFile } from "lowdb/node";
import dotenv from "dotenv";

// Load environment variables
dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();

app.use(cors());
app.use(bodyParser.json());

const file = path.join(__dirname, "db.json");
const adapter = new JSONFile(file);
const db = new Low(adapter);

// initialize database
async function init() {
  await db.read();
  if (!db.data) {
    db.data = {
      accounts: [],
      contacts: [],
      deals: [],
      leads: [],
      cases: [],
      settings: {},
    };
  }

  // Ensure settings object exists even if db.data exists
  db.data.settings = {
    clientId: process.env.CLIENT_ID,
    clientSecret: process.env.CLIENTSECRET,
    isSandbox: process.env.IS_SAND_BOX,
    accessToken: process.env.ACCESS_TOKEN,
    refreshToken: process.env.REFRESH_TOKEN,
    instanceUrl: process.env.INSTANCE_URL,
    issuedAt: process.env.ISSUED_AT
  };
  await db.write();
}

init();
app.locals.db = db;

// Load API routes
import routes from "./routes/api.js";
app.use("/api", routes);
app.get("/", (req, res) => {
  res.json({ message: "Salesforce-style API running" });
});
const PORT = 4000;
app.listen(PORT, () =>
  console.log(`Backend running at http://localhost:${PORT}`)
);
// // -------------------------------------------------------
// // ✅ NEW: Salesforce-style JSON endpoint using .env vars
// // -------------------------------------------------------
// app.get("/salesforce", (req, res) => {
//   res.json({
//     sale