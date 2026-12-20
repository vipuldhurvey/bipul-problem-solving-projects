// Shared helpers for the portfolio suite.
window.$ = (s, el=document) => el.querySelector(s);
window.$$ = (s, el=document) => [...el.querySelectorAll(s)];
window.esc = (s) => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
window.inr = (n) => "₹" + Math.round(+n || 0).toLocaleString("en-IN");
window.uid = (p="id") => p + "-" + Date.now().toString(36) + Math.random().toString(36).slice(2,6);
window.store = {
  load(key, fallback){ try { const v = JSON.parse(localStorage.getItem(key)); return v ?? structuredClone(fallback); } catch { return structuredClone(fallback); } },
  save(key, value){ localStorage.setItem(key, JSON.stringify(value)); },
  reset(key){ localStorage.removeItem(key); }
};
window.downloadCsv = (filename, rows) => {
  const csv = rows.map(r => r.map(v => `"${String(v ?? "").replace(/"/g,'""')}"`).join(",")).join("\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([csv], {type:"text/csv"}));
  a.download = filename; a.click(); URL.revokeObjectURL(a.href);
};
