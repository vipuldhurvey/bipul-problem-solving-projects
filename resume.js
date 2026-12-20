/* Project 04 — AI-Assisted Resume Screening & Recruitment Tracker
   Evidence-based matching: every matched skill quotes the resume line.
   Assistance only — a human decides; this code never auto-rejects and
   never uses protected traits. Data: fictional demo, localStorage only. */
(function () {
  "use strict";
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const STATUSES = ["Applied", "Screening", "Interview", "Offer", "Rejected"];
  const KEY = "portfolio_resume_v1";

  const seed = () => ({
    job: {
      title: "Frontend Developer",
      skills: ["JavaScript", "React", "HTML", "CSS", "Git", "REST APIs"],
      minExp: 2
    },
    candidates: [
      { id: "c1", name: "Aarav Mehta", email: "aarav.mehta@example.com", exp: 3, status: "Screening", notes: "Strong portfolio; ask about state management.",
        resume: "Frontend developer with 3 years building dashboards.\nBuilt React apps with hooks and reusable components for a fintech startup.\nStrong JavaScript (ES6+) and TypeScript fundamentals.\nSemantic HTML and modern CSS including Flexbox and Grid.\nDaily Git workflow with pull requests and code reviews.\nIntegrated REST APIs for payments and reporting." },
      { id: "c2", name: "Diya Nair", email: "diya.nair@example.com", exp: 1.5, status: "Applied", notes: "",
        resume: "Junior web developer, 1.5 years of freelance work.\nCreated responsive websites using HTML and CSS for local businesses.\nJavaScript for form validation, sliders and interactive menus.\nLearning React through personal projects and online courses.\nUses GitHub to host and version client sites." },
      { id: "c3", name: "Kabir Singh", email: "kabir.singh@example.com", exp: 5, status: "Interview", notes: "Referred by design team. Check notice period.",
        resume: "Senior frontend engineer, 5 years across e-commerce and SaaS.\nLed migration of a legacy storefront to React with server-side rendering.\nDeep JavaScript performance optimisation; cut load time by 40%.\nDesign systems in CSS with custom properties and theming.\nMentored juniors on Git branching strategy.\nConsumed and documented REST APIs with the backend team." },
      { id: "c4", name: "Meera Joshi", email: "meera.joshi@example.com", exp: 2.5, status: "Applied", notes: "",
        resume: "WordPress and Shopify developer with 2.5 years of client work.\nCustomised themes with HTML, CSS and jQuery.\nBuilt landing pages that improved client conversion rates.\nComfortable editing JavaScript in existing codebases.\nManaged deployments via FTP and hosting panels." },
      { id: "c5", name: "Rohan Verma", email: "rohan.verma@example.com", exp: 4, status: "Applied", notes: "Backend-leaning; may suit full-stack role instead.",
        resume: "Full-stack developer, 4 years, mostly Node.js services.\nDesigned REST APIs used by mobile and web clients.\nJavaScript across the stack; some React admin panels.\nPostgreSQL, Redis and Docker in production.\nGit-based CI/CD pipelines on GitHub Actions." }
    ]
  });

  let state;
  try { state = JSON.parse(localStorage.getItem(KEY)) || seed(); }
  catch { state = seed(); }
  if (!state.job || !Array.isArray(state.candidates)) state = seed();
  let filter = "All";

  const save = () => localStorage.setItem(KEY, JSON.stringify(state));

  /* ---- Evidence-based matching ---- */
  function matchCandidate(cand) {
    const lines = String(cand.resume || "").split(/\n|(?<=[.!?])\s+/).map((l) => l.trim()).filter(Boolean);
    const matched = [], missing = [];
    for (const skill of state.job.skills) {
      const needle = skill.toLowerCase();
      const evidence = lines.find((l) => l.toLowerCase().includes(needle));
      if (evidence) matched.push({ skill, evidence });
      else missing.push(skill);
    }
    const skillPct = state.job.skills.length ? matched.length / state.job.skills.length : 0;
    const expOk = Number(cand.exp) >= Number(state.job.minExp);
    // 80% skills evidence + 20% meets minimum experience. Reading aid only.
    const pct = Math.round(skillPct * 80 + (expOk ? 20 : (Number(state.job.minExp) ? (Number(cand.exp) / Number(state.job.minExp)) * 20 : 20)));
    return { matched, missing, pct: Math.min(100, pct), expOk };
  }

  /* ---- Rendering ---- */
  function renderKpis() {
    const by = (s) => state.candidates.filter((c) => c.status === s).length;
    $("#kpis").innerHTML = [
      ["Candidates", state.candidates.length],
      ["Screening+", by("Screening") + by("Interview") + by("Offer")],
      ["Interviews", by("Interview")],
      ["Offers", by("Offer")]
    ].map(([k, v]) => `<div><small>${esc(k)}</small><b>${v}</b></div>`).join("");
  }

  function render() {
    renderKpis();
    const q = $("#search").value.trim().toLowerCase();
    const shortlist = $("#viewMode").value === "shortlist";
    const rows = state.candidates
      .map((c) => ({ c, m: matchCandidate(c) }))
      .filter(({ c, m }) => filter === "All" || c.status === filter)
      .filter(({ c }) => !shortlist || ["Screening", "Interview", "Offer"].includes(c.status))
      .filter(({ c, m }) => !q || [c.name, c.email, c.status,
        ...m.matched.map((x) => x.skill), ...m.missing].join(" ").toLowerCase().includes(q))
      .sort((a, b) => b.m.pct - a.m.pct);

    $("#candidateList").innerHTML = rows.length ? rows.map(({ c, m }) => `
      <article class="item">
        <div class="section-head">
          <div><strong>${esc(c.name)}</strong> <span class="tag">${esc(c.status)}</span><br>
          <small class="muted">${esc(c.email)} · ${esc(c.exp)} yrs experience ${m.expOk ? "✅ meets minimum" : "⚠️ below " + esc(state.job.minExp) + " yr minimum"}</small></div>
          <div style="text-align:right"><span class="score">${m.pct}%</span><br><small class="muted">match — assistance only</small></div>
        </div>
        <p><strong>Matched skills (${m.matched.length}/${state.job.skills.length}) — with evidence:</strong></p>
        ${m.matched.length ? `<ul>${m.matched.map((x) =>
          `<li><strong>${esc(x.skill)}</strong> — “${esc(x.evidence)}”</li>`).join("")}</ul>`
          : `<p class="muted">No required skills mentioned in the resume text.</p>`}
        <p><strong>Not mentioned:</strong> ${m.missing.length ? m.missing.map(esc).join(", ") : "none — all required skills found"}
          <br><small class="muted">“Not mentioned” means ask the candidate — it is not proof they lack the skill.</small></p>
        <div class="grid two">
          <label>Pipeline status (recruiter decides)
            <select data-status="${esc(c.id)}">${STATUSES.map((s) =>
              `<option ${s === c.status ? "selected" : ""}>${s}</option>`).join("")}</select>
          </label>
          <label>Recruiter notes
            <input data-notes="${esc(c.id)}" value="${esc(c.notes || "")}" maxlength="300" placeholder="Interview notes, next steps…">
          </label>
        </div>
        <details><summary class="muted">View resume text</summary><pre style="white-space:pre-wrap">${esc(c.resume)}</pre></details>
      </article>`).join("")
      : `<div class="item">No candidates match this view. Add one above or clear the search/filter.</div>`;

    document.querySelectorAll("[data-status]").forEach((sel) =>
      sel.addEventListener("change", () => {
        const c = state.candidates.find((x) => x.id === sel.dataset.status);
        if (c) { c.status = sel.value; save(); render(); }
      }));
    document.querySelectorAll("[data-notes]").forEach((input) =>
      input.addEventListener("change", () => {
        const c = state.candidates.find((x) => x.id === input.dataset.notes);
        if (c) { c.notes = input.value; save(); }
      }));
  }

  function fillJobForm() {
    $("#jobTitle").value = state.job.title;
    $("#jobSkills").value = state.job.skills.join(", ");
    $("#jobMinExp").value = state.job.minExp;
  }

  /* ---- Events ---- */
  $("#jobForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const skills = [...new Set($("#jobSkills").value.split(",").map((s) => s.trim()).filter(Boolean))].slice(0, 30);
    if (!$("#jobTitle").value.trim() || !skills.length) {
      $("#jobSaved").textContent = "⚠️ Add a job title and at least one required skill.";
      return;
    }
    state.job = { title: $("#jobTitle").value.trim(), skills,
      minExp: Math.max(0, Number($("#jobMinExp").value) || 0) };
    save(); render();
    $("#jobSaved").textContent = `✅ Saved “${state.job.title}” — all candidates re-matched against ${skills.length} skills.`;
  });

  $("#candFile").addEventListener("change", () => {
    const file = $("#candFile").files[0];
    if (!file) return;
    if (!/\.txt$/i.test(file.name) && file.type !== "text/plain") {
      $("#candError").textContent = "⚠️ Only .txt files can be read in-browser for now (PDF/DOCX extraction is on the roadmap). Paste the text instead.";
      return;
    }
    const reader = new FileReader();
    reader.onload = () => { $("#candResume").value = String(reader.result || "").slice(0, 20000); $("#candError").textContent = ""; };
    reader.onerror = () => { $("#candError").textContent = "⚠️ Could not read that file — paste the resume text instead."; };
    reader.readAsText(file);
  });

  $("#candidateForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const name = $("#candName").value.trim(), email = $("#candEmail").value.trim();
    const exp = Number($("#candExp").value), resume = $("#candResume").value.trim();
    if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !(exp >= 0) || resume.length < 30) {
      $("#candError").textContent = "⚠️ Check the form: name, a valid email, years of experience, and resume text (30+ characters) are required.";
      return;
    }
    if (state.candidates.some((c) => c.email.toLowerCase() === email.toLowerCase())) {
      $("#candError").textContent = "⚠️ A candidate with this email is already in the pipeline.";
      return;
    }
    state.candidates.unshift({ id: "c" + Date.now(), name, email, exp,
      status: "Applied", notes: "", resume: resume.slice(0, 20000) });
    save(); e.target.reset(); $("#candError").textContent = "";
    filter = "All";
    document.querySelectorAll("#statusFilters button").forEach((b) =>
      b.classList.toggle("active", b.dataset.filter === "All"));
    render();
    document.querySelector("#pipeline").scrollIntoView({ behavior: "smooth" });
  });

  $("#statusFilters").addEventListener("click", (e) => {
    if (e.target.tagName !== "BUTTON") return;
    filter = e.target.dataset.filter;
    document.querySelectorAll("#statusFilters button").forEach((b) =>
      b.classList.toggle("active", b === e.target));
    render();
  });
  $("#search").addEventListener("input", render);
  $("#viewMode").addEventListener("change", render);

  $("#exportCsv").addEventListener("click", () => {
    const cell = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const csv = ["name,email,years_experience,status,match_pct_assistance_only,matched_skills,not_mentioned,recruiter_notes",
      ...state.candidates.map((c) => { const m = matchCandidate(c);
        return [c.name, c.email, c.exp, c.status, m.pct,
          m.matched.map((x) => x.skill).join("; "), m.missing.join("; "), c.notes || ""].map(cell).join(","); })
    ].join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    a.download = "recruitment-pipeline.csv"; a.click(); URL.revokeObjectURL(a.href);
  });

  $("#resetDemo").addEventListener("click", () => {
    state = seed(); save(); fillJobForm(); filter = "All"; render();
  });

  fillJobForm();
  render();
})();
