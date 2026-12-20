(() => {
  "use strict";

  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const inr = (n) => "₹" + Number(n).toLocaleString("en-IN");
  const STORAGE_KEY = "portfolio_suite_booking_v1";
  const OPEN_MIN = 10 * 60;   // 10:00
  const CLOSE_MIN = 19 * 60;  // 19:00

  const SERVICES = [
    { id: "haircut", name: "Haircut & Styling", duration: 60, price: 399, blurb: "Consultation, precision cut, wash and finish." },
    { id: "beard", name: "Beard Trim & Shave", duration: 30, price: 249, blurb: "Shape-up, hot-towel shave and beard care." },
    { id: "spa", name: "Hair Spa Ritual", duration: 90, price: 999, blurb: "Deep conditioning, scalp massage and steam." },
    { id: "colour", name: "Global Hair Colour", duration: 120, price: 1499, blurb: "Ammonia-free colour with gloss treatment." }
  ];
  const STAFF = [
    { id: "aarav", name: "Aarav Mehta", role: "Senior Stylist", blurb: "10 yrs · precision cuts & styling" },
    { id: "priya", name: "Priya Singh", role: "Colour Specialist", blurb: "8 yrs · colour, spa & treatments" },
    { id: "kabir", name: "Kabir Rao", role: "Grooming Expert", blurb: "6 yrs · beard design & grooming" }
  ];
  const serviceById = (id) => SERVICES.find((s) => s.id === id);
  const staffById = (id) => STAFF.find((s) => s.id === id);

  /* ---------- date / time helpers (local timezone) ---------- */
  const pad = (n) => String(n).padStart(2, "0");
  const toDateStr = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const todayStr = () => toDateStr(new Date());
  const parseDate = (str) => { const [y, m, d] = str.split("-").map(Number); return new Date(y, m - 1, d); };
  const isSunday = (str) => parseDate(str).getDay() === 0;
  const prettyDate = (str) => parseDate(str).toLocaleDateString("en-IN",
    { weekday: "short", day: "numeric", month: "short", year: "numeric" });
  const toMin = (hhmm) => { const [h, m] = hhmm.split(":").map(Number); return h * 60 + m; };
  const toHHMM = (min) => `${pad(Math.floor(min / 60))}:${pad(min % 60)}`;
  const prettyTime = (hhmm) => {
    const min = toMin(hhmm); const h24 = Math.floor(min / 60);
    const suffix = h24 >= 12 ? "PM" : "AM"; const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
    return `${h12}:${pad(min % 60)} ${suffix}`;
  };
  function nextWorkingDay(from) {
    const d = new Date(from);
    do { d.setDate(d.getDate() + 1); } while (d.getDay() === 0);
    return d;
  }

  /* ---------- storage ---------- */
  function seedBookings() {
    const day1 = toDateStr(nextWorkingDay(new Date()));
    const day2 = toDateStr(nextWorkingDay(parseDate(day1)));
    const mk = (id, serviceId, staffId, date, time, name, phone) => {
      const svc = serviceById(serviceId);
      return { id, serviceId, staffId, date, time, duration: svc.duration, price: svc.price,
        name, phone, status: "Confirmed", createdAt: new Date().toISOString() };
    };
    return [
      mk("BK-DEMO01", "haircut", "aarav", day1, "11:00", "Rohan Kapoor", "+91 98111 22233"),
      mk("BK-DEMO02", "colour", "priya", day1, "12:00", "Meera Nair", "+91 98222 33344"),
      mk("BK-DEMO03", "beard", "kabir", day2, "17:00", "Arjun Malhotra", "+91 98333 44455")
    ];
  }
  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) { const parsed = JSON.parse(raw); if (Array.isArray(parsed)) return parsed; }
    } catch { /* fall through to seed */ }
    const seeded = seedBookings();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(seeded));
    return seeded;
  }
  function save(bookings) { localStorage.setItem(STORAGE_KEY, JSON.stringify(bookings)); }

  /* ---------- availability ---------- */
  // All hourly start times whose full duration fits before closing.
  function candidateSlots(duration) {
    const slots = [];
    for (let start = OPEN_MIN; start + duration <= CLOSE_MIN; start += 60) slots.push(toHHMM(start));
    return slots;
  }
  function overlaps(bookings, staffId, date, time, duration, excludeId) {
    const start = toMin(time), end = start + duration;
    return bookings.some((b) => b.status === "Confirmed" && b.staffId === staffId &&
      b.date === date && b.id !== excludeId &&
      start < toMin(b.time) + b.duration && toMin(b.time) < end);
  }
  function slotState(bookings, staffId, date, duration, excludeId) {
    if (!date) return { closed: false, message: "Choose a date to see available times.", slots: [] };
    if (isSunday(date)) return { closed: true, message: "🌙 Glow Studio is closed on Sundays. Please pick another day.", slots: [] };
    const now = new Date();
    const isToday = date === todayStr();
    const nowMin = now.getHours() * 60 + now.getMinutes();
    const slots = candidateSlots(duration).map((time) => {
      const booked = overlaps(bookings, staffId, date, time, duration, excludeId);
      const past = isToday && toMin(time) <= nowMin;
      return { time, disabled: booked || past, reason: booked ? "Booked" : past ? "Past" : "" };
    });
    const free = slots.filter((s) => !s.disabled).length;
    return { closed: false, slots,
      message: free ? `${free} slot${free === 1 ? "" : "s"} available on ${prettyDate(date)}. Greyed-out times are booked or past.`
                    : `No slots left on ${prettyDate(date)} for this stylist — try another day or stylist.` };
  }

  /* ---------- public booking ---------- */
  let selectedSlot = "";

  function renderCatalog() {
    $("#serviceCards").innerHTML = SERVICES.map((s) =>
      `<article><h3>${esc(s.name)}</h3><p>${esc(s.blurb)}</p><p><strong>${inr(s.price)}</strong> · ${s.duration} min</p></article>`).join("");
    $("#staffCards").innerHTML = STAFF.map((s) =>
      `<article><h3>${esc(s.name)}</h3><p>${esc(s.role)}</p><p class="muted">${esc(s.blurb)}</p></article>`).join("");
    $("#serviceSelect").innerHTML = SERVICES.map((s) =>
      `<option value="${s.id}">${esc(s.name)} — ${inr(s.price)} · ${s.duration} min</option>`).join("");
    $("#staffSelect").innerHTML = STAFF.map((s) =>
      `<option value="${s.id}">${esc(s.name)} (${esc(s.role)})</option>`).join("");
  }

  function renderSlots() {
    const service = serviceById($("#serviceSelect").value);
    const staffId = $("#staffSelect").value;
    const date = $("#dateInput").value;
    selectedSlot = "";
    const { message, slots } = slotState(load(), staffId, date, service.duration, null);
    $("#slotMessage").textContent = message;
    $("#slotGrid").innerHTML = slots.map((s) =>
      `<button type="button" class="slot" data-slot="${s.time}" ${s.disabled ? "disabled" : ""}
        aria-pressed="false" title="${esc(s.reason)}">${prettyTime(s.time)}${s.reason ? `<br><small>${esc(s.reason)}</small>` : ""}</button>`).join("");
  }

  $("#slotGrid").addEventListener("click", (e) => {
    const btn = e.target.closest("[data-slot]");
    if (!btn || btn.disabled) return;
    selectedSlot = btn.dataset.slot;
    document.querySelectorAll("#slotGrid .slot").forEach((b) => {
      const active = b === btn;
      b.classList.toggle("selected", active);
      b.setAttribute("aria-pressed", String(active));
    });
    $("#formError").textContent = "";
  });

  ["serviceSelect", "staffSelect", "dateInput"].forEach((id) =>
    $("#" + id).addEventListener("change", renderSlots));

  function newBookingId(bookings) {
    let id;
    do { id = "BK-" + Math.random().toString(36).slice(2, 8).toUpperCase(); }
    while (bookings.some((b) => b.id === id));
    return id;
  }

  $("#bookingForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const fail = (msg) => { $("#formError").textContent = "⚠️ " + msg; };
    const service = serviceById($("#serviceSelect").value);
    const staff = staffById($("#staffSelect").value);
    const date = $("#dateInput").value;
    const name = $("#customerName").value.trim();
    const phone = $("#customerPhone").value.trim();

    if (!date) return fail("Please choose a date.");
    if (date < todayStr()) return fail("That date is in the past — please choose today or later.");
    if (isSunday(date)) return fail("Glow Studio is closed on Sundays. Please pick another day.");
    if (!selectedSlot) return fail("Please choose an available time slot.");
    if (name.length < 2) return fail("Please enter your name.");
    if (!/^\+?[0-9][0-9\s-]{8,14}$/.test(phone) || phone.replace(/\D/g, "").length < 10)
      return fail("Please enter a valid phone number (at least 10 digits).");

    // Re-read storage and re-check availability at submit time:
    // this is the double-booking guard if the slot was taken meanwhile.
    const bookings = load();
    if (overlaps(bookings, staff.id, date, selectedSlot, service.duration, null)) {
      renderSlots();
      return fail("Sorry, that slot was just booked by someone else. Please pick another time.");
    }

    const booking = {
      id: newBookingId(bookings), serviceId: service.id, staffId: staff.id,
      date, time: selectedSlot, duration: service.duration, price: service.price,
      name, phone, status: "Confirmed", createdAt: new Date().toISOString()
    };
    bookings.push(booking);
    save(bookings);
    $("#formError").textContent = "";
    $("#confirmation").innerHTML =
      `<div class="result"><b>✅ Booking confirmed!</b><br>
       Booking ID: <b>${esc(booking.id)}</b><br>
       ${esc(service.name)} with ${esc(staff.name)}<br>
       ${esc(prettyDate(date))} at ${esc(prettyTime(booking.time))} · ${service.duration} min · ${inr(service.price)}<br>
       <small>Booked for ${esc(name)} (${esc(phone)}). Please arrive 5 minutes early; pay at the salon.</small></div>`;
    $("#customerName").value = ""; $("#customerPhone").value = "";
    renderSlots(); renderAdmin(); renderSummary();
  });

  /* ---------- admin ---------- */
  function rescheduleOptions(bookings, booking, date) {
    if (!date || date < todayStr()) return `<option value="">Pick a future date</option>`;
    if (isSunday(date)) return `<option value="">Closed Sundays</option>`;
    const { slots } = slotState(bookings, booking.staffId, date, booking.duration, booking.id);
    const free = slots.filter((s) => !s.disabled);
    if (!free.length) return `<option value="">No slots available</option>`;
    return free.map((s) =>
      `<option value="${s.time}" ${date === booking.date && s.time === booking.time ? "selected" : ""}>${prettyTime(s.time)}</option>`).join("");
  }

  function renderAdmin() {
    const bookings = load();
    const fDate = $("#filterDate").value;
    const fStatus = $("#filterStatus").value;
    const rows = bookings
      .filter((b) => (!fDate || b.date === fDate) && (fStatus === "All" || b.status === fStatus))
      .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));

    $("#bookingList").innerHTML = rows.length ? rows.map((b) => {
      const svc = serviceById(b.serviceId), staff = staffById(b.staffId);
      const controls = b.status === "Confirmed" ? `
        <div class="booking-actions">
          <label>Reschedule to date
            <input type="date" data-resched-date="${esc(b.id)}" value="${esc(b.date)}" min="${todayStr()}" />
          </label>
          <label>Available time
            <select data-resched-time="${esc(b.id)}">${rescheduleOptions(bookings, b, b.date)}</select>
          </label>
          <button class="btn small" type="button" data-reschedule="${esc(b.id)}">Reschedule</button>
          <button class="btn small ghost" type="button" data-cancel="${esc(b.id)}">Cancel booking</button>
        </div>` : "";
      return `<div class="item">
        <strong>${esc(b.id)}</strong> · <span class="status-${b.status.toLowerCase()}">${esc(b.status)}</span><br>
        ${esc(svc ? svc.name : b.serviceId)} with ${esc(staff ? staff.name : b.staffId)} —
        ${esc(prettyDate(b.date))} at ${esc(prettyTime(b.time))} (${b.duration} min · ${inr(b.price)})<br>
        <small>${esc(b.name)} · ${esc(b.phone)}</small>
        ${controls}
      </div>`;
    }).join("") : `<div class="item">No bookings match these filters.</div>`;
  }

  $("#bookingList").addEventListener("change", (e) => {
    const dateInput = e.target.closest("[data-resched-date]");
    if (!dateInput) return;
    const bookings = load();
    const booking = bookings.find((b) => b.id === dateInput.dataset.reschedDate);
    const select = document.querySelector(`[data-resched-time="${CSS.escape(booking.id)}"]`);
    if (booking && select) select.innerHTML = rescheduleOptions(bookings, booking, dateInput.value);
  });

  $("#bookingList").addEventListener("click", (e) => {
    const cancelBtn = e.target.closest("[data-cancel]");
    const reschedBtn = e.target.closest("[data-reschedule]");
    if (!cancelBtn && !reschedBtn) return;
    const bookings = load();
    const id = (cancelBtn || reschedBtn).dataset.cancel || reschedBtn.dataset.reschedule;
    const booking = bookings.find((b) => b.id === id);
    if (!booking) return;

    if (cancelBtn) {
      booking.status = "Cancelled";
      save(bookings);
      $("#adminMessage").textContent = `Booking ${booking.id} cancelled — the ${prettyTime(booking.time)} slot on ${prettyDate(booking.date)} is available again.`;
    } else {
      const newDate = document.querySelector(`[data-resched-date="${CSS.escape(id)}"]`).value;
      const newTime = document.querySelector(`[data-resched-time="${CSS.escape(id)}"]`).value;
      if (!newDate || !newTime) { $("#adminMessage").textContent = "⚠️ Choose an available date and time to reschedule."; return; }
      if (newDate < todayStr()) { $("#adminMessage").textContent = "⚠️ Cannot reschedule to a past date."; return; }
      if (isSunday(newDate)) { $("#adminMessage").textContent = "⚠️ Glow Studio is closed on Sundays."; return; }
      // Re-check against fresh storage before committing the move.
      if (overlaps(bookings, booking.staffId, newDate, newTime, booking.duration, booking.id)) {
        $("#adminMessage").textContent = "⚠️ That slot is no longer available. Pick another time.";
        renderAdmin(); return;
      }
      booking.date = newDate; booking.time = newTime;
      save(bookings);
      $("#adminMessage").textContent = `Booking ${booking.id} moved to ${prettyDate(newDate)} at ${prettyTime(newTime)}.`;
    }
    renderAdmin(); renderSlots(); renderSummary();
  });

  ["filterDate", "filterStatus"].forEach((id) => $("#" + id).addEventListener("change", renderAdmin));
  $("#clearFilters").addEventListener("click", () => {
    $("#filterDate").value = ""; $("#filterStatus").value = "All"; renderAdmin();
  });

  $("#exportCsv").addEventListener("click", () => {
    const rows = [["booking_id", "date", "time", "service", "staff", "customer", "phone", "duration_min", "price_inr", "status"]];
    load().sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)).forEach((b) => {
      const svc = serviceById(b.serviceId), staff = staffById(b.staffId);
      rows.push([b.id, b.date, b.time, svc ? svc.name : b.serviceId, staff ? staff.name : b.staffId,
        b.name, b.phone, b.duration, b.price, b.status]);
    });
    const csv = rows.map((r) => r.map((v) => `"${String(v ?? "").replace(/"/g, '""')}"`).join(",")).join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    a.download = "glow-studio-bookings.csv";
    a.click();
    URL.revokeObjectURL(a.href);
  });

  /* ---------- daily summary ---------- */
  function renderSummary() {
    const date = $("#summaryDate").value || todayStr();
    const day = load().filter((b) => b.date === date);
    const confirmed = day.filter((b) => b.status === "Confirmed");
    const cancelled = day.filter((b) => b.status === "Cancelled");
    const revenue = confirmed.reduce((sum, b) => sum + b.price, 0);
    const minutes = confirmed.reduce((sum, b) => sum + b.duration, 0);
    $("#summaryKpis").innerHTML = `
      <div><small>Confirmed</small><b>${confirmed.length}</b></div>
      <div><small>Cancelled</small><b>${cancelled.length}</b></div>
      <div><small>Expected revenue</small><b>${inr(revenue)}</b></div>
      <div><small>Chair time booked</small><b>${Math.floor(minutes / 60)}h ${pad(minutes % 60)}m</b></div>`;
    $("#summaryByStaff").innerHTML = STAFF.map((staff) => {
      const mine = confirmed.filter((b) => b.staffId === staff.id)
        .sort((a, b) => a.time.localeCompare(b.time));
      const detail = mine.length
        ? mine.map((b) => `${prettyTime(b.time)} ${esc(serviceById(b.serviceId).name)} (${esc(b.name)})`).join(" · ")
        : "No confirmed bookings.";
      return `<div class="item"><strong>${esc(staff.name)}</strong> — ${mine.length} booking${mine.length === 1 ? "" : "s"}<br><small>${detail}</small></div>`;
    }).join("") + (isSunday(date) ? `<div class="item">🌙 Sunday — salon closed.</div>` : "");
  }
  $("#summaryDate").addEventListener("change", renderSummary);

  /* ---------- reset + init ---------- */
  $("#resetDemo").addEventListener("click", () => {
    localStorage.removeItem(STORAGE_KEY);
    load(); // re-seed
    $("#confirmation").innerHTML = "";
    $("#adminMessage").textContent = "Demo data reset to the original sample bookings.";
    renderSlots(); renderAdmin(); renderSummary();
  });

  renderCatalog();
  const today = todayStr();
  $("#dateInput").min = today;
  $("#dateInput").value = isSunday(today) ? toDateStr(nextWorkingDay(new Date())) : today;
  $("#summaryDate").value = today;
  renderSlots();
  renderAdmin();
  renderSummary();
})();
