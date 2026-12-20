const { send, supabaseConfigured } = require("./_lib");
module.exports = async (req, res) =>
  send(res, 200, { ok: true, service: "growthpilot-api", phase: 2,
    storage: supabaseConfigured() ? "supabase-postgres" : "demo-memory",
    time: new Date().toISOString() });
