import { nanoid } from "nanoid";
import * as sfService from "../services/SalesforceService.js";

function getDb(req) {
  return req.app.locals.db;
}

const prefixes = {
  accounts: "acc",
  contacts: "con",
  leads: "lead",
  deals: "opp",
  cases: "case",
};

function generateId(db, resource) {
  const prefix = prefixes[resource];
  if (!prefix) return nanoid();

  const items = db.data[resource] || [];
  let maxId = 0;

  items.forEach((item) => {
    if (item.id && item.id.startsWith(prefix)) {
      const num = parseInt(item.id.slice(prefix.length), 10);
      if (!isNaN(num) && num > maxId) maxId = num;
    }
  });

  return `${prefix}${maxId + 1}`;
}

export const list = async (req, res, resource) => {
  const db = getDb(req);
  await db.read();
  res.json(db.data[resource]);
};

export const get = async (req, res, resource) => {
  const db = getDb(req);
  await db.read();
  const item = db.data[resource].find((x) => x.id === req.params.id);
  if (!item) return res.status(404).json({ error: "Not found" });
  res.json(item);
};

export const create = async (req, res, resource) => {
  const db = getDb(req);
  await db.read();

  let salesforceId = null;
  if (resource === "accounts") {
    try {
      salesforceId = await sfService.createAccount(db, req.body);
    } catch (err) {
      console.error("Salesforce sync error:", err);
      return res
        .status(500)
        .json({ error: "Salesforce sync failed: " + err.message });
    }
  }

  const id = generateId(db, resource);
  const newRec = { id, salesforceId, ...req.body };
  db.data[resource].push(newRec);
  await db.write();
  res.json(newRec);
};

export const update = async (req, res, resource) => {
  const db = getDb(req);
  await db.read();
  const idx = db.data[resource].findIndex((x) => x.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: "Not found" });

  if (resource === "accounts") {
    const item = db.data[resource][idx];
    if (item.salesforceId) {
      try {
        await sfService.updateAccount(db, item.salesforceId, req.body);
      } catch (err) {
        console.error("Salesforce sync error:", err);
        return res
          .status(500)
          .json({ error: "Salesforce sync failed: " + err.message });
      }
    }
  }

  db.data[resource][idx] = { ...db.data[resource][idx], ...req.body };
  await db.write();
  res.json(db.data[resource][idx]);
};

export const remove = async (req, res, resource) => {
  const db = getDb(req);
  await db.read();

  if (resource === "accounts") {
    const item = db.data[resource].find((x) => x.id === req.params.id);
    if (item && item.salesforceId) {
      try {
        await sfService.deleteAccount(db, item.salesforceId);
      } catch (err) {
        console.error("Salesforce sync error:", err);
        return res
          .status(500)
          .json({ error: "Salesforce sync failed: " + err.message });
      }
    }
  }

  db.data[resource] = db.data[resource].filter((x) => x.id !== req.params.id);
  await db.write();
  res.json({ success: true });
};

export const analytics = async (req, res) => {
  const db = getDb(req);
  await db.read();

  const result = {
    totalAccounts: db.data.accounts.length,
    totalContacts: db.data.contacts.length,
    totalDeals: db.data.deals.length,
    topDeal: db.data.deals.sort((a, b) => b.amount - a.amount)[0] || null,
  };

  res.json(result);
};
