/* SupportDesk AI — Project 02. Fictional demo data, localStorage only. */
(function () {
  "use strict";
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const KEY = "supportdesk_tickets_v1";
  const STATUSES = ["New", "Open", "Waiting", "Resolved"];
  const PRIORITIES = ["Low", "Medium", "High", "Urgent"];
  const CATEGORIES = ["Billing", "Delivery", "Technical", "Account", "Other"];
  const AGENTS = ["Unassigned", "Bipul (You)", "Meera", "Arjun", "Sara"];

  const seed = () => ([
    ["Ananya Gupta","ananya@example.com","Billing","Charged twice for the same order","I paid for order #1042 but my card shows two charges of ₹1,499. Please refund the duplicate payment.","High","New","Unassigned"],
    ["Rohan Mehta","rohan@example.com","Delivery","Order is 4 days late","My order was supposed to arrive on Monday. Tracking has not moved in 3 days and I need it for a gift.","High","Open","Meera"],
    ["Kavita Singh","kavita@example.com","Technical","App crashes on login","Every time I enter my password the app closes. I reinstalled it twice, still the same login crash.","Urgent","Open","Arjun"],
    ["Imran Sheikh","imran@example.com","Billing","Invoice needed for GST","Please send a GST invoice for my last purchase so my company can claim it.","Low","Waiting","Sara"],
    ["Priya Nair","priya@example.com","Delivery","Wrong item delivered","I ordered a blue size M t-shirt but received a black size L. Please arrange an exchange.","Medium","New","Unassigned"],
    ["Vikram Rao","vikram@example.com","Technical","Password reset email not arriving","I clicked forgot password 3 times but no reset email arrived, not even in spam.","Medium","Open","Bipul (You)"],
    ["Sneha Patil","sneha@example.com","Billing","Refund not received after return","I returned the product 10 days ago and got a confirmation, but the refund is still not in my bank account.","High","Waiting","Meera"],
    ["Aditya Verma","aditya@example.com","Delivery","Address change before dispatch","Please change my delivery address to my office before the order is dispatched tomorrow.","Medium","New","Unassigned"],
    ["Neha Joshi","neha@example.com","Technical","Website checkout payment failing","At checkout the payment page shows an error after entering my UPI id. I tried two different browsers.","Urgent","Open","Arjun"],
    ["Farhan Ali","farhan@example.com","Account","How do I update my phone number?","I changed my mobile number and want to update it on my account for delivery updates.","Low","Resolved","Sara"]
  ].map(([customer,email,category,subject,message,priority,status,assignee],i)=>({
    id: "SUP-" + (1001 + i), customer, email, category, subject, message, priority, status, assignee,
    createdAt: new Date(Date.now() - (i+1)*36e5*5).toISOString(),
    conversation: [{ from: "customer", body: message, at: new Date(Date.now() - (i+1)*36e5*5).toISOString() }],
    notes: []
  })));

  let tickets;
  try { tickets = JSON.parse(localStorage.getItem(KEY)) || null; } catch { tickets = null; }
  if (!Array.isArray(tickets) || !tickets.length) tickets = seed();
  let filter = "All", query = "", selectedId = tickets[0]?.id || null;

  const save = () => localStorage.setItem(KEY, JSON.stringify(tickets));
  const byId = (id) => tickets.find(t => t.id === id);
  const fmtDate = (iso) => new Date(iso).toLocaleString("en-IN", {day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"});

  /* ---------- Transparent rule-based AI ---------- */
  function aiAssist(t) {
    const text = (t.subject + " " + t.message).toLowerCase();
    const signals = [];
    const has = (...words) => words.some(w => text.includes(w));
    let intent = "general enquiry", action = "review the details and reply with next steps";
    if (has("refund","charged twice","duplicate","money back")) { intent = "refund / duplicate charge"; action = "verify the transaction and process the refund to the original payment method"; signals.push("refund keywords"); }
    else if (has("invoice","gst","bill")) { intent = "invoice request"; action = "generate and email the GST invoice"; signals.push("invoice keywords"); }
    else if (has("late","not arrived","tracking","delayed")) { intent = "late delivery"; action = "check tracking with the courier and share a revised delivery date"; signals.push("delay keywords"); }
    else if (has("wrong item","exchange","damaged","broken")) { intent = "wrong/damaged item"; action = "arrange a free pickup and send the correct replacement"; signals.push("exchange keywords"); }
    else if (has("address")) { intent = "address change"; action = "update the delivery address before dispatch and confirm"; signals.push("address keywords"); }
    else if (has("login","password","crash","error","failing","not working")) { intent = "technical / login issue"; action = "share troubleshooting steps and escalate to engineering if it persists"; signals.push("technical keywords"); }
    const urgency = (t.priority === "Urgent" || t.priority === "High" || has("urgent","immediately","gift","tomorrow"))
      ? "Customer sounds time-sensitive — prioritise a same-day reply." : "No strong urgency signals.";
    if (t.priority === "Urgent" || t.priority === "High") signals.push(t.priority + " priority");
    const summary = `${t.customer} (${t.category}) reports: “${t.subject}”. Detected intent: ${intent}. Suggested action: ${action}. ${urgency}`;
    const first = t.customer.split(" ")[0];
    const draft =
`Hi ${first},

Thank you for contacting us, and I'm sorry for the trouble with ${t.subject.toLowerCase()}.

I've noted your ${t.category.toLowerCase()} issue (ticket ${t.id}). Our team will ${action}, and we'll update you here as soon as it's done — within 24 hours.

If anything changes in the meantime, just reply to this message.

Warm regards,
Support Team`;
    return { summary, draft, signals };
  }

  const TEMPLATES = {
    "Apology + update": "Hi {name}, I'm really sorry for the delay. I've checked your case ({id}) and will update you within 24 hours with a confirmed resolution.",
    "Refund confirmed": "Hi {name}, your refund for ticket {id} has been processed to your original payment method. It usually reflects in 3–5 business days.",
    "Delivery update": "Hi {name}, I checked with our courier about ticket {id}. Your parcel is on its way and should reach you by the revised date shared in tracking.",
    "Technical steps": "Hi {name}, please try: 1) update the app, 2) clear cache, 3) restart and log in again. If ticket {id} still fails, reply with a screenshot and we'll escalate it.",
    "Closing": "Hi {name}, glad we could help with ticket {id}. I'm marking it resolved — reply anytime if you need us again. Thank you!"
  };

  /* ---------- Rendering ---------- */
  function renderDashboard() {
    const open = tickets.filter(t => t.status !== "Resolved").length;
    $("#kpiOpen").textContent = open;
    $("#kpiHigh").textContent = tickets.filter(t => ["High","Urgent"].includes(t.priority) && t.status !== "Resolved").length;
    $("#kpiResolved").textContent = tickets.filter(t => t.status === "Resolved").length;
    $("#kpiTotal").textContent = tickets.length;
    const avg = tickets.length ? (tickets.filter(t=>t.status==="Resolved").length / tickets.length * 100).toFixed(0) : 0;
    $("#statusCounts").innerHTML =
      STATUSES.map(s => `<div class="item"><strong>${s}:</strong> ${tickets.filter(t=>t.status===s).length} ticket(s)</div>`).join("") +
      `<div class="item"><strong>Resolution rate:</strong> ${avg}% of all tickets resolved · <strong>Categories:</strong> ${CATEGORIES.map(c=>`${c} ${tickets.filter(t=>t.category===c).length}`).join(" · ")}</div>`;
  }

  function renderList() {
    const rows = tickets.filter(t =>
      (filter === "All" || t.status === filter) &&
      (!query || [t.id,t.customer,t.email,t.subject,t.category].join(" ").toLowerCase().includes(query)));
    $("#ticketList").innerHTML = rows.length ? rows.map(t =>
      `<button type="button" class="item" data-open="${esc(t.id)}" style="text-align:left;cursor:pointer;width:100%;${t.id===selectedId?"outline:2px solid var(--accent,#6c5cff)":""}">
        <strong>${esc(t.id)} · ${esc(t.subject)}</strong><br>
        <small>${esc(t.customer)} · ${esc(t.category)} · ${esc(t.priority)} priority · ${esc(t.status)} · ${esc(t.assignee)} · ${fmtDate(t.createdAt)}</small>
      </button>`).join("")
      : `<div class="item">No tickets match this filter/search.</div>`;
    document.querySelectorAll("[data-open]").forEach(b => b.addEventListener("click", () => {
      selectedId = b.dataset.open; renderList(); renderDetail();
      $("#detailPanel").scrollIntoView({behavior:"smooth", block:"start"});
    }));
  }

  const options = (list, val) => list.map(v => `<option ${v===val?"selected":""}>${esc(v)}</option>`).join("");

  function renderDetail() {
    const t = byId(selectedId);
    if (!t) { $("#ticketDetail").innerHTML = `<div class="item">No ticket selected.</div>`; return; }
    const ai = aiAssist(t);
    $("#ticketDetail").innerHTML = `
      <div class="section-head"><div>
        <h3>${esc(t.id)} · ${esc(t.subject)}</h3>
        <p class="muted">${esc(t.customer)} &lt;${esc(t.email)}&gt; · Created ${fmtDate(t.createdAt)}</p>
      </div><span class="tag">${esc(t.status)}</span></div>

      <div class="grid two tight" style="margin:14px 0">
        <label>Priority<select id="dPriority">${options(PRIORITIES,t.priority)}</select></label>
        <label>Category<select id="dCategory">${options(CATEGORIES,t.category)}</select></label>
        <label>Status<select id="dStatus">${options(STATUSES,t.status)}</select></label>
        <label>Assignee<select id="dAssignee">${options(AGENTS,t.assignee)}</select></label>
      </div>

      <h3>Conversation</h3>
      <div class="stack">${t.conversation.map(m =>
        `<div class="item"><small>${m.from==="customer" ? "🧑 Customer" : "🎧 Agent"} · ${fmtDate(m.at)}</small><br>${esc(m.body).replace(/\n/g,"<br>")}</div>`).join("")}</div>

      <h3 style="margin-top:20px">Internal notes <span class="tag">Internal — never sent to customer</span></h3>
      <div class="stack">${t.notes.length ? t.notes.map(n =>
        `<div class="item" style="border-style:dashed"><small>🔒 Internal note · ${fmtDate(n.at)}</small><br>${esc(n.body)}</div>`).join("")
        : `<div class="item">No internal notes yet.</div>`}</div>
      <form id="noteForm" class="form" style="margin-top:12px">
        <label>Add internal note<textarea id="noteBody" rows="2" maxlength="1000" placeholder="Only agents can see this…"></textarea></label>
        <button class="btn small ghost" type="submit">Add internal note</button>
      </form>

      <h3 style="margin-top:20px">🤖 AI assistant <span class="tag">Rule-based · transparent</span></h3>
      <div class="result"><strong>AI summary:</strong> ${esc(ai.summary)}<br><small>Signals used: ${esc(ai.signals.join(", ") || "category + subject")}</small></div>
      <label style="margin-top:12px">Reply template
        <select id="templateSel"><option value="">— Choose a template (optional) —</option>${Object.keys(TEMPLATES).map(k=>`<option>${esc(k)}</option>`).join("")}</select>
      </label>
      <label style="margin-top:12px">Reply to customer
        <textarea id="replyBody" rows="8" maxlength="3000">${esc(ai.draft)}</textarea>
      </label>
      <p class="muted">⚠️ <strong>AI draft — review before sending.</strong> Edit freely; nothing is sent until you approve below.</p>
      <div class="row">
        <button class="btn" id="sendReply" type="button">Approve &amp; send reply</button>
        <button class="btn ghost" id="regenDraft" type="button">Regenerate AI draft</button>
        <button class="btn ghost" id="resolveBtn" type="button">Mark resolved</button>
      </div>
      <p class="muted" id="detailMsg" role="status"></p>`;

    const bind = (id, field) => $(id).addEventListener("change", e => {
      t[field] = e.target.value; save(); renderDashboard(); renderList();
      $("#detailMsg").textContent = `${field[0].toUpperCase()+field.slice(1)} updated to ${e.target.value}.`;
      if (field === "status" || field === "priority") renderDetail();
    });
    bind("#dPriority","priority"); bind("#dCategory","category"); bind("#dStatus","status"); bind("#dAssignee","assignee");

    $("#noteForm").addEventListener("submit", e => {
      e.preventDefault();
      const body = $("#noteBody").value.trim();
      if (!body) return;
      t.notes.push({ body, at: new Date().toISOString() }); save(); renderDetail();
    });
    $("#templateSel").addEventListener("change", e => {
      const tpl = TEMPLATES[e.target.value]; if (!tpl) return;
      $("#replyBody").value = tpl.replaceAll("{name}", t.customer.split(" ")[0]).replaceAll("{id}", t.id);
    });
    $("#regenDraft").addEventListener("click", () => { $("#replyBody").value = aiAssist(t).draft; });
    $("#sendReply").addEventListener("click", () => {
      const body = $("#replyBody").value.trim();
      if (!body) { $("#detailMsg").textContent = "Reply cannot be empty."; return; }
      t.conversation.push({ from: "agent", body, at: new Date().toISOString() });
      if (t.status === "New" || t.status === "Open") t.status = "Waiting";
      save(); renderDashboard(); renderList(); renderDetail();
      $("#detailMsg").textContent = "Reply sent to customer. Status moved to Waiting.";
    });
    $("#resolveBtn").addEventListener("click", () => {
      t.status = "Resolved"; save(); renderDashboard(); renderList(); renderDetail();
      $("#detailMsg").textContent = "Ticket marked resolved. 🎉";
    });
  }

  function renderAll() { renderDashboard(); renderList(); renderDetail(); }

  /* ---------- Create / filter / search / export / reset ---------- */
  $("#ticketForm").addEventListener("submit", e => {
    e.preventDefault();
    const customer = $("#tCustomer").value.trim(), email = $("#tEmail").value.trim(),
          subject = $("#tSubject").value.trim(), message = $("#tMessage").value.trim();
    if (!customer || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !subject || !message) {
      $("#createMsg").textContent = "Please fill every field with a valid email."; return;
    }
    const nums = tickets.map(t => parseInt(String(t.id).replace(/\D/g,""),10)).filter(Number.isFinite);
    const id = "SUP-" + ((nums.length ? Math.max(...nums) : 1000) + 1);
    tickets.unshift({ id, customer, email, category: $("#tCategory").value, subject, message,
      priority: "Medium", status: "New", assignee: "Unassigned", createdAt: new Date().toISOString(),
      conversation: [{ from: "customer", body: message, at: new Date().toISOString() }], notes: [] });
    selectedId = id; save(); renderAll(); e.target.reset();
    $("#createMsg").textContent = `Ticket ${id} created. An agent will reply soon.`;
  });

  $("#statusFilters").addEventListener("click", e => {
    if (e.target.tagName !== "BUTTON") return;
    filter = e.target.dataset.filter;
    document.querySelectorAll("#statusFilters button").forEach(b => b.classList.toggle("active", b === e.target));
    renderList();
  });
  $("#search").addEventListener("input", e => { query = e.target.value.trim().toLowerCase(); renderList(); });

  $("#exportCsv").addEventListener("click", () => {
    const head = "id,customer,email,category,subject,priority,status,assignee,created_at\n";
    const csv = head + tickets.map(t => [t.id,t.customer,t.email,t.category,t.subject,t.priority,t.status,t.assignee,t.createdAt]
      .map(v => `"${String(v ?? "").replace(/"/g,'""')}"`).join(",")).join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], {type:"text/csv"}));
    a.download = "supportdesk-tickets.csv"; a.click(); URL.revokeObjectURL(a.href);
  });

  $("#resetDemo").addEventListener("click", () => {
    tickets = seed(); selectedId = tickets[0].id; filter = "All"; query = "";
    $("#search").value = "";
    document.querySelectorAll("#statusFilters button").forEach(b => b.classList.toggle("active", b.dataset.filter === "All"));
    save(); renderAll();
  });

  save(); renderAll();
})();
