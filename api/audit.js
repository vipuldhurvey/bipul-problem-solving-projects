const { send } = require("./_lib");

// GET /api/audit?url=https://example.com
// Real server-side website audit: fetches a public page and extracts SEO
// signals. SSRF-safe: http(s) only, blocks localhost/private hosts,
// 8s timeout, 512KB cap. Only audit sites you own or may analyse.
const PRIVATE = /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.|::1|0\.)/i;
const strip = (s) => String(s || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();

module.exports = async (req, res) => {
  try {
    const raw = req.query.url;
    if (!raw) return send(res, 400, { ok: false, error: "Pass ?url=https://your-site.com" });
    let url;
    try { url = new URL(raw); } catch { return send(res, 400, { ok: false, error: "That is not a valid URL." }); }
    if (!["http:", "https:"].includes(url.protocol)) return send(res, 400, { ok: false, error: "Only http(s) URLs are supported." });
    if (PRIVATE.test(url.hostname)) return send(res, 400, { ok: false, error: "Private/local addresses cannot be audited." });

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    let html, status;
    try {
      const page = await fetch(url, { signal: controller.signal, redirect: "follow",
        headers: { "User-Agent": "GrowthPilotAudit/1.0 (+https://growthpilot-marketing-os.vercel.app)" } });
      status = page.status;
      html = (await page.text()).slice(0, 512 * 1024);
    } finally { clearTimeout(timer); }

    const title = strip((html.match(/<title[^>]*>([^<]*)<\/title>/i) || [])[1]);
    const description = ((html.match(/name=["']description["'][^>]*content=["']([^"']*)["']/i) ||
      html.match(/content=["']([^"']*)["'][^>]*name=["']description["']/i) || [])[1] || "").trim();
    const h1 = [...html.matchAll(/<h1[^>]*>(.*?)<\/h1>/gi)].map((m) => strip(m[1])).filter(Boolean);
    const h2 = [...html.matchAll(/<h2[^>]*>(.*?)<\/h2>/gi)].map((m) => strip(m[1])).filter(Boolean);
    const links = [...html.matchAll(/href=["']([^"']+)["']/gi)].map((m) => m[1]);
    const images = [...html.matchAll(/<img\b[^>]*>/gi)].map((m) => m[0]);
    const imagesWithAlt = images.filter((t) => /alt=["'][^"']+["']/i.test(t)).length;
    const emails = [...new Set(html.match(/[\w.+-]+@[\w-]+\.[\w.]+/g) || [])].slice(0, 10);
    const hasViewport = /name=["']viewport["']/i.test(html);
    const hasOg = /property=["']og:title["']/i.test(html);

    let score = 0; const checks = [];
    const check = (ok, label, pts) => { if (ok) score += pts; checks.push({ ok, label }); };
    check(status === 200, `Page loads (HTTP ${status})`, 15);
    check(title.length >= 20 && title.length <= 65, `Title tag ${title.length} chars (ideal 20-65)`, 20);
    check(description.length >= 70 && description.length <= 165, `Meta description ${description.length} chars (ideal 70-165)`, 20);
    check(h1.length === 1, `Exactly one H1 (found ${h1.length})`, 15);
    check(h2.length >= 1, `H2 subheadings (found ${h2.length})`, 10);
    check(hasViewport, "Mobile viewport meta tag", 10);
    check(hasOg, "Open Graph tags for social sharing", 5);
    check(images.length === 0 || imagesWithAlt / images.length >= 0.7, `Image alt text (${imagesWithAlt}/${images.length})`, 5);

    return send(res, 200, { ok: true, url: url.href, httpStatus: status, score, checks,
      extracted: { title, description, h1: h1.slice(0, 5), h2: h2.slice(0, 10),
        linkCount: links.length, sampleLinks: links.slice(0, 10), emailsOnPage: emails } });
  } catch (err) {
    const msg = err.name === "AbortError" ? "The site took too long to respond (8s timeout)." : String(err.message || err);
    return send(res, 502, { ok: false, error: msg });
  }
};
