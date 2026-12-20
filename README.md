# Real-World Problem-Solving Projects — Bipul Kumar

Five working software demos solving real business problems, plus the GrowthPilot
marketing OS flagship. Self-initiated portfolio builds with fictional sample data —
no fake clients, revenue or testimonials.

**Author:** Bipul Kumar — [github.com/vipuldhurvey](https://github.com/vipuldhurvey)
**Flagship:** [GrowthPilot](https://growthpilot-marketing-os.vercel.app) ·
[Source](https://github.com/vipuldhurvey/growthpilot-marketing-os)

## Projects
1. **Smart Business Management (Mini ERP)** — `erp.html`
   Problem: stock/sales/payments scattered in notebooks. Products, purchases,
   sales with discount+tax, stock control, partial payments, printable
   GST-ready invoice, low-stock alerts, CSV export. Tax figures are
   configurable estimates, not certified accounting/tax filing.
2. **AI Customer Support & Ticketing** — `support.html`
   Problem: customer messages missed across channels. Ticket inbox, priority,
   assignment, internal notes, reply templates, transparent rule-based AI
   summary + draft reply that a human approves before sending.
3. **Appointment & Booking System** — `booking.html`
   Problem: double bookings via phone/WhatsApp. Services, staff, slot
   generation with duration/overlap logic, double-booking prevention,
   cancel/reschedule, daily summary, CSV export.
4. **Resume Screening & Recruitment Tracker** — `resume.html`
   Problem: resume overload, scattered notes. Evidence-based skill matching
   (quotes the resume line), missing-skill prompts, manual pipeline.
   Assistance only — never an automated hiring decision; no protected traits.
5. **Website Health, SEO & Performance Auditor** — `auditor.html`
   Problem: owners don't know what's broken. Live single-page audit via
   serverless API (`/api/audit`), score, severity + fix per issue, scan
   history with delta, CSV report. Only audit sites you own/may test;
   not penetration testing.

## Tech stack
HTML5 · CSS3 · Vanilla JavaScript · Vercel Serverless Functions (Node) ·
localStorage demo data (Supabase/Postgres-ready) · GitHub · Vercel

## Run locally
```bash
npx serve .
```
Note: `/api/audit` needs Vercel (`npx vercel dev`) or the live deployment.

## Deploy
Import the repo in Vercel, framework preset **Other**, no build command.
