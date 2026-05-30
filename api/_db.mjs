import pg from "pg";

const { Pool } = pg;

const connectionString =
  process.env.POSTGRES_URL ||
  process.env.POSTGRES_PRISMA_URL ||
  process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error("Missing POSTGRES_URL or DATABASE_URL environment variable.");
}

const globalForDb = globalThis;

export const pool = globalForDb.stellarflowPool || new Pool({
  connectionString,
  ssl: process.env.POSTGRES_SSL === "false" ? false : { rejectUnauthorized: false }
});

globalForDb.stellarflowPool = pool;

export const tables = {
  leads: {
    columns: ["id", "name", "company", "email", "phone", "status", "value", "owner", "nextFollowUp", "notes"],
    numeric: new Set(["value"])
  },
  clients: {
    columns: ["id", "name", "contact", "email", "health", "lastTouch", "value", "owner", "notes"],
    numeric: new Set(["health", "value"])
  },
  deals: {
    columns: ["id", "name", "company", "stage", "value", "owner", "closeDate"],
    numeric: new Set(["value"])
  },
  tasks: {
    columns: ["id", "title", "relation", "due", "owner", "type", "done"],
    numeric: new Set(["done"])
  },
  contacts: {
    columns: ["id", "name", "company", "role", "email", "phone", "owner"],
    numeric: new Set()
  }
};

const seedData = {
  leads: [
    { id: "lead-1", name: "Alyssa Reyes", company: "BrightPath Logistics", email: "alyssa@brightpath.example", phone: "+1 415 010 8801", status: "Qualified", value: 42000, owner: "Mika", nextFollowUp: "2026-05-30", notes: "Needs fleet dashboard rollout by Q3." },
    { id: "lead-2", name: "Jordan Blake", company: "Northline Retail", email: "jordan@northline.example", phone: "+1 312 010 2239", status: "New", value: 18000, owner: "Rafa", nextFollowUp: "2026-06-02", notes: "Asked for a pricing comparison." },
    { id: "lead-3", name: "Priya Shah", company: "Civic Health Group", email: "priya@civichealth.example", phone: "+1 206 010 5540", status: "Proposal", value: 76000, owner: "Leah", nextFollowUp: "2026-05-29", notes: "Legal review in progress." }
  ],
  clients: [
    { id: "client-1", name: "Evergreen Studios", contact: "Mateo Cruz", email: "mateo@evergreen.example", health: 92, lastTouch: "2026-05-27", value: 118000, owner: "Leah", notes: "Expansion opportunity with media operations team." },
    { id: "client-2", name: "Atlas Foods", contact: "Nina Patel", email: "nina@atlasfoods.example", health: 76, lastTouch: "2026-05-22", value: 84000, owner: "Mika", notes: "Renewal due next quarter." },
    { id: "client-3", name: "Harbor Finance", contact: "Evan Miller", email: "evan@harbor.example", health: 58, lastTouch: "2026-05-16", value: 63000, owner: "Rafa", notes: "Needs faster monthly reporting." }
  ],
  deals: [
    { id: "deal-1", name: "BrightPath CRM rollout", company: "BrightPath Logistics", stage: "Qualified", value: 42000, owner: "Mika", closeDate: "2026-06-18" },
    { id: "deal-2", name: "Civic Health enterprise", company: "Civic Health Group", stage: "Proposal", value: 76000, owner: "Leah", closeDate: "2026-06-24" },
    { id: "deal-3", name: "Northline pilot", company: "Northline Retail", stage: "New", value: 18000, owner: "Rafa", closeDate: "2026-07-08" },
    { id: "deal-4", name: "Evergreen add-on", company: "Evergreen Studios", stage: "Won", value: 32000, owner: "Leah", closeDate: "2026-05-28" }
  ],
  tasks: [
    { id: "task-1", title: "Call Alyssa about stakeholder list", relation: "BrightPath Logistics", due: "2026-05-30", owner: "Mika", type: "Call", done: false },
    { id: "task-2", title: "Send proposal revision to Priya", relation: "Civic Health Group", due: "2026-05-29", owner: "Leah", type: "Email", done: false },
    { id: "task-3", title: "Renewal prep with Atlas Foods", relation: "Atlas Foods", due: "2026-06-03", owner: "Mika", type: "Meeting", done: false },
    { id: "task-4", title: "Close Evergreen add-on paperwork", relation: "Evergreen Studios", due: "2026-05-28", owner: "Leah", type: "Admin", done: true }
  ],
  contacts: [
    { id: "contact-1", name: "Alyssa Reyes", company: "BrightPath Logistics", role: "Operations Director", email: "alyssa@brightpath.example", phone: "+1 415 010 8801", owner: "Mika" },
    { id: "contact-2", name: "Mateo Cruz", company: "Evergreen Studios", role: "VP Production", email: "mateo@evergreen.example", phone: "+1 510 010 7730", owner: "Leah" },
    { id: "contact-3", name: "Nina Patel", company: "Atlas Foods", role: "Customer Success Lead", email: "nina@atlasfoods.example", phone: "+1 646 010 4491", owner: "Mika" },
    { id: "contact-4", name: "Priya Shah", company: "Civic Health Group", role: "Procurement Manager", email: "priya@civichealth.example", phone: "+1 206 010 5540", owner: "Leah" }
  ]
};

export function json(response, status, payload) {
  response.status(status).setHeader("Cache-Control", "no-store");
  response.setHeader("Content-Type", "application/json; charset=utf-8");
  response.end(JSON.stringify(payload));
}

export async function ensureSchema() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS leads (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      company TEXT NOT NULL,
      email TEXT NOT NULL,
      phone TEXT NOT NULL,
      status TEXT NOT NULL,
      value NUMERIC NOT NULL DEFAULT 0,
      owner TEXT NOT NULL,
      "nextFollowUp" TEXT NOT NULL,
      notes TEXT
    );
    CREATE TABLE IF NOT EXISTS clients (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      contact TEXT NOT NULL,
      email TEXT NOT NULL,
      health INTEGER NOT NULL DEFAULT 0,
      "lastTouch" TEXT NOT NULL,
      value NUMERIC NOT NULL DEFAULT 0,
      owner TEXT NOT NULL,
      notes TEXT
    );
    CREATE TABLE IF NOT EXISTS deals (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      company TEXT NOT NULL,
      stage TEXT NOT NULL,
      value NUMERIC NOT NULL DEFAULT 0,
      owner TEXT NOT NULL,
      "closeDate" TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS tasks (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      relation TEXT NOT NULL,
      due TEXT NOT NULL,
      owner TEXT NOT NULL,
      type TEXT NOT NULL,
      done BOOLEAN NOT NULL DEFAULT FALSE
    );
    CREATE TABLE IF NOT EXISTS contacts (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      company TEXT NOT NULL,
      role TEXT NOT NULL,
      email TEXT NOT NULL,
      phone TEXT NOT NULL,
      owner TEXT NOT NULL
    );
  `);

  for (const [table, rows] of Object.entries(seedData)) {
    const { rows: countRows } = await pool.query(`SELECT COUNT(*)::int AS count FROM ${table}`);
    if (countRows[0].count === 0) {
      for (const row of rows) await upsert(table, row);
    }
  }
}

function quote(column) {
  return `"${column}"`;
}

export function sanitize(table, payload, existing = {}) {
  const config = tables[table];
  const record = {};
  for (const column of config.columns) {
    record[column] = payload[column] ?? existing[column] ?? "";
    if (config.numeric.has(column)) {
      record[column] = column === "done" ? Boolean(record[column]) : Number(record[column] || 0);
    }
  }
  if (!record.id) throw new Error("id is required");
  return record;
}

export function toClientRecord(record) {
  const item = { ...record };
  for (const key of ["value", "health"]) {
    if (item[key] !== undefined && item[key] !== null) item[key] = Number(item[key]);
  }
  return item;
}

export async function readAll() {
  await ensureSchema();
  const result = {};
  for (const table of Object.keys(tables)) {
    const { rows } = await pool.query(`SELECT * FROM ${table} ORDER BY ctid DESC`);
    result[table] = rows.map(toClientRecord);
  }
  return result;
}

export async function upsert(table, payload) {
  const record = sanitize(table, payload);
  const columns = tables[table].columns;
  const placeholders = columns.map((_, index) => `$${index + 1}`).join(", ");
  const updates = columns
    .filter((column) => column !== "id")
    .map((column) => `${quote(column)} = EXCLUDED.${quote(column)}`)
    .join(", ");
  await pool.query(
    `INSERT INTO ${table} (${columns.map(quote).join(", ")})
     VALUES (${placeholders})
     ON CONFLICT (id) DO UPDATE SET ${updates}`,
    columns.map((column) => record[column])
  );
  return toClientRecord(record);
}

export async function updateRecord(table, id, payload) {
  await ensureSchema();
  const { rows } = await pool.query(`SELECT * FROM ${table} WHERE id = $1`, [id]);
  if (!rows[0]) return null;
  return upsert(table, { ...rows[0], ...payload, id });
}

export async function deleteRecord(table, id) {
  await ensureSchema();
  const result = await pool.query(`DELETE FROM ${table} WHERE id = $1`, [id]);
  return result.rowCount > 0;
}
