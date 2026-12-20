/* Project 05 — Website Health, SEO & Performance Auditor
   Calls GET /api/audit?url=... and renders score, severity-rated fixes,
   extracted data, local scan history with delta, and CSV export. */
(function () {
  "use strict";
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  const HISTORY_KEY = "portfolio_auditor_history";
  const SAMPLE_URL = "https://growthpilot-marketing-os.vercel.app";
  let lastReport = null;

  /* Map a failed check label to severity + concrete fix. */
  const FIXES = [
    [/page loads|http/i, "Critical", "The page did not return HTTP 200. Check the URL, hosting and redirects — search engines cannot index a page that does not load."],
    [/title/i, "High", "Write a unique title tag of 20–65 characters with your main keyword first, e.g. “Best Dental Clinic in Pune | SmileCare”."],
    [/meta description|description/i, "High", "Add a meta description of 70–165 characters that sells the click: benefit + location/offer + call to action."],
    [/h1/i, "Medium", "Use exactly one H1 per page stating the page's main topic; demote extra H1s to H2."],
    [/h2|subheading/i, "Medium", "Break content into sections with descriptive H2 subheadings so readers and Google can scan the structure."],
    [/viewport|mobile/i, "High", 'Add <meta name="viewport" content="width=device-width, initial-scale=1"> so the page renders correctly on phones.'],
    [/open graph|social|og:/i, "Low", "Add Open Graph tags (og:title, og:description, og:image) so shared links show a rich preview on WhatsApp/Facebook/LinkedIn."],
    [/alt/i, "Medium", "Give every meaningful image descriptive alt text; it helps accessibility and image search."],
    [/link/i, "Low", "Add internal links to your key pages (services, contact, booking) so visitors and crawlers can navigate."],
    [/contact|email|phone/i, "Medium", "Show a visible phone number or email on the page — local customers and Google trust contactable businesses."]
  ];
  function fixFor(label) {
    for (const [re, severity, fix] of FIXES) if (re.test(label)) return { severity, fix };
    return { severity: "Medium", fix: "Review this check and fix the underlying markup, then re-audit to confirm." };
  }
  const SEV_ICON = { Critical: "🔴", High: "🟠", Medium: "🟡", Low: "🔵" };

  /* History (localStorage) */
  const loadHistory = () => {
    try { return JSON.parse(localStorage.getItem(HISTORY_KEY) || "[]"); } catch { return []; }
  };
  const saveHistory = (h) => localStorage.setItem(HISTORY_KEY, JSON.stringify(h.slice(0, 50)));

  function renderHistory() {
    const history = loadHistory();
    $("#historyList").innerHTML = history.length
      ? history.map((h) => {
          const prev = history.filter((x) => x.url === h.url && x.date < h.date)[0];
          const delta = prev ? h.score - prev.score : null;
          const deltaText = delta === null ? "first scan" : delta === 0 ? "no change" : (delta > 0 ? `▲ +${delta}` : `▼ ${delta}`);
          return `<div class="item lead-item"><div><strong>${esc(h.url)}</strong><br>
            <small>${esc(new Date(h.date).toLocaleString())} · ${esc(deltaText)} vs previous</small></div>
            <b>${esc(h.score)}/100</b></div>`;
        }).join("")
      : `<div class="item">No scans yet. Run your first audit above — or try the sample site.</div>`;
  }

  function setStatus(html) { $("#auditStatus").innerHTML = html ? `<div class="item">${html}</div>` : ""; }

  function renderReport(d, previousScore) {
    lastReport = d;
    $("#results").hidden = false;
    $("#scoreValue").textContent = d.score;
    $("#httpStatus").textContent = d.httpStatus ?? "–";
    const passed = d.checks.filter((c) => c.ok);
    const failed = d.checks.filter((c) => !c.ok);
    $("#passCount").textContent = `${passed.length}/${d.checks.length}`;
    $("#auditedUrl").textContent = d.url;
    $("#scoreDelta").textContent = previousScore === null || previousScore === undefined
      ? "First scan"
      : d.score === previousScore ? "No change"
      : d.score > previousScore ? `▲ +${d.score - previousScore}` : `▼ ${d.score - previousScore}`;

    $("#failList").innerHTML = failed.length
      ? failed.map((c) => {
          const { severity, fix } = fixFor(c.label);
          return `<div class="item"><strong>${SEV_ICON[severity]} ${esc(severity)} — ${esc(c.label)}</strong>
            <br><small><b>Fix:</b> ${esc(fix)}</small></div>`;
        }).join("")
      : `<div class="item">🎉 Nothing failing. Re-audit after your next site change to keep it that way.</div>`;

    $("#passList").innerHTML = passed.length
      ? passed.map((c) => `<div class="item">✅ ${esc(c.label)}</div>`).join("")
      : `<div class="item">No checks passing yet — start with the critical/high fixes on the left.</div>`;

    const x = d.extracted || {};
    const row = (k, v) => `<div class="item"><small>${esc(k)}</small><br><strong>${esc(v || "—")}</strong></div>`;
    $("#extracted").innerHTML =
      row("Title", x.title) +
      row("Meta description", x.description) +
      row("H1", (x.h1 || []).join(" | ")) +
      row("H2 headings", (x.h2 || []).join(" | ")) +
      row("Links on page", String(x.linkCount ?? 0)) +
      row("Sample links", (x.sampleLinks || []).slice(0, 6).join(", ")) +
      row("Emails visible on page", (x.emailsOnPage || []).join(", "));
    $("#results").scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function runAudit(url) {
    const btn = $("#runBtn");
    btn.disabled = true;
    setStatus(`Auditing <strong>${esc(url)}</strong> on the server…`);
    try {
      const res = await fetch("/api/audit?url=" + encodeURIComponent(url));
      let d;
      try { d = await res.json(); } catch { throw new Error(`Audit API returned HTTP ${res.status} with no JSON. Is /api/audit deployed?`); }
      if (!res.ok || !d.ok) throw new Error(d.error || `Audit failed (HTTP ${res.status}).`);

      const history = loadHistory();
      const previous = history.find((h) => h.url === d.url);
      renderReport(d, previous ? previous.score : null);
      history.unshift({ url: d.url, score: d.score, date: new Date().toISOString() });
      saveHistory(history);
      renderHistory();
      setStatus("");
    } catch (err) {
      setStatus(`⚠️ <strong>Could not audit that page.</strong><br><small>${esc(err.message)} ` +
        `Check the URL is public and reachable, then try again. Private/local addresses are blocked by design.</small>`);
    } finally {
      btn.disabled = false;
    }
  }

  $("#auditForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const url = $("#auditUrl").value.trim();
    if (!$("#auditConsent").checked) {
      setStatus("⚠️ Please confirm you own this site or have permission to audit it.");
      return;
    }
    if (!url) return;
    runAudit(url);
  });

  $("#sampleBtn").addEventListener("click", () => {
    $("#auditUrl").value = SAMPLE_URL;
    $("#auditConsent").checked = true; // our own demo site
    runAudit(SAMPLE_URL);
  });

  $("#exportCsv").addEventListener("click", () => {
    if (!lastReport) return;
    const q = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const lines = [
      ["url", "score", "http_status", "check", "result", "severity", "fix"].join(","),
      ...lastReport.checks.map((c) => {
        const { severity, fix } = c.ok ? { severity: "", fix: "" } : fixFor(c.label);
        return [lastReport.url, lastReport.score, lastReport.httpStatus, c.label,
          c.ok ? "pass" : "fail", severity, fix].map(q).join(",");
      })
    ];
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([lines.join("\n")], { type: "text/csv" }));
    a.download = "website-audit-report.csv";
    a.click();
    URL.revokeObjectURL(a.href);
  });

  $("#clearHistory").addEventListener("click", () => {
    localStorage.removeItem(HISTORY_KEY);
    renderHistory();
  });

  renderHistory();
})();
