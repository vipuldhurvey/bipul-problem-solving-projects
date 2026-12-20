// Shared helpers for GrowthPilot Phase 2 API routes (Vercel Serverless Functions).
// Database: Supabase (Postgres) via its REST API when SUPABASE_URL and
// SUPABASE_SERVICE_ROLE_KEY are set in Vercel env vars. Without them the API
// runs in demo mode with an in-memory store so the product still works.

const demoStore = globalThis.__growthpilotLeads || (globalThis.__growthpilotLeads = [
  { id: "demo-1", name: "Priya Sharma", email: "priya@example.com", phone: "+91 98XXXXXX01", source: "Meta Ads", status: "Qualified", created_at: new Date().toISOString() },
  { id: "demo-2", name: "Rahul Verma", email: "rahul@example.com", phone: "+91 98XXXXXX02", source: "Google Ads", status: "New", created_at: new Date().toISOString() }
]);

const supabaseConfigured = () => Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);

async function supabase(path, options = {}) {
  const res = await fetch(`${process.env.SUPABASE_URL}/rest/v1/${path}`, {
    ...options,
    headers: {
      apikey: process.env.SUPABASE_SERVICE_ROLE_KEY,
      Authorization: `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY}`,
      "Content-Type": "application/json",
      Prefer: "return=representation",
      ...(options.headers || {})
    }
  });
  const text = await res.text();
  let data; try { data = JSON.parse(text); } catch { data = text; }
  if (!res.ok) throw new Error(`Supabase ${res.status}: ${typeof data === "string" ? data : JSON.stringify(data)}`);
  return data;
}

function send(res, status, body) {
  res.status(status).setHeader("Content-Type", "application/json");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(body));
}

function readBody(req) {
  if (!req.body) return {};
  if (typeof req.body === "string") { try { return JSON.parse(req.body); } catch { return {}; } }
  return req.body;
}

const isEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(v || ""));

module.exports = { demoStore, supabaseConfigured, supabase, send, readBody, isEmail };
