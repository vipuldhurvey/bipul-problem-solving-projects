/* Smart Business Management System (Mini ERP) — fictional demo data.
   State persists in localStorage; Reset demo restores the seed. */
(function () {
  "use strict";
  const KEY = "portfolio_erp_v1";
  const LOW = 10;
  const $ = (s) => document.querySelector(s);
  const inr = (n) => "₹" + Number(n || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 });
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const uid = (p) => p + "-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

  function seed() {
    const products = [
      { id: "p1", sku: "EL-001", name: "Wireless Mouse", stock: 42, buy: 450, sell: 799, tax: 18 },
      { id: "p2", sku: "EL-002", name: "Mechanical Keyboard", stock: 18, buy: 1450, sell: 2499, tax: 18 },
      { id: "p3", sku: "EL-003", name: "USB-C Hub 7-in-1", stock: 7, buy: 890, sell: 1499, tax: 18 },
      { id: "p4", sku: "OF-001", name: "A4 Paper (500 sheets)", stock: 120, buy: 210, sell: 320, tax: 12 },
      { id: "p5", sku: "OF-002", name: "Ball Pen (Pack of 10)", stock: 9, buy: 65, sell: 120, tax: 12 },
      { id: "p6", sku: "EL-004", name: "Bluetooth Speaker", stock: 25, buy: 1100, sell: 1999, tax: 18 },
      { id: "p7", sku: "HM-001", name: "Steel Water Bottle 1L", stock: 54, buy: 240, sell: 449, tax: 12 },
      { id: "p8", sku: "EL-005", name: "Phone Stand (Aluminium)", stock: 5, buy: 180, sell: 399, tax: 18 }
    ];
    const mkSale = (n, customer, p, qty, discountPct, paidRatio, daysAgo) => {
      const subtotal = p.sell * qty;
      const discount = subtotal * discountPct / 100;
      const tax = (subtotal - discount) * p.tax / 100;
      const total = subtotal - discount + tax;
      const paid = Math.round(total * paidRatio);
      return { id: "INV-" + (1000 + n), date: new Date(Date.now() - daysAgo * 864e5).toISOString(),
        customer, productId: p.id, productName: p.name, sku: p.sku, qty,
        unitPrice: p.sell, discountPct, taxPct: p.tax,
        subtotal, discount, tax, total, paid, outstanding: total - paid };
    };
    return {
      products,
      purchases: [
        { id: uid("PUR"), date: new Date(Date.now() - 6 * 864e5).toISOString(), productName: "Wireless Mouse", qty: 50, amount: 22500 },
        { id: uid("PUR"), date: new Date(Date.now() - 3 * 864e5).toISOString(), productName: "A4 Paper (500 sheets)", qty: 100, amount: 21000 }
      ],
      sales: [
        mkSale(1, "Sharma Traders", products[0], 10, 5, 1, 4),
        mkSale(2, "City Office Supplies", products[3], 40, 0, 0.5, 2),
        mkSale(3, "Priya Electronics", products[5], 6, 10, 0, 1)
      ],
      invoiceSeq: 1004
    };
  }

  let state;
  try { state = JSON.parse(localStorage.getItem(KEY)) || seed(); }
  catch { state = seed(); }
  if (!Array.isArray(state.products) || !Array.isArray(state.sales)) state = seed();

  const save = () => localStorage.setItem(KEY, JSON.stringify(state));
  const productById = (id) => state.products.find((p) => p.id === id);

  function msg(text, isError) {
    const el = $("#msg");
    el.textContent = text;
    el.className = "msg" + (isError ? " error" : "");
  }

  function render() {
    const totalSales = state.sales.reduce((a, s) => a + s.total, 0);
    const totalPurchases = state.purchases.reduce((a, p) => a + p.amount, 0);
    const receivables = state.sales.reduce((a, s) => a + s.outstanding, 0);
    const low = state.products.filter((p) => p.stock <= LOW);
    $("#kpiSales").textContent = inr(totalSales);
    $("#kpiPurchases").textContent = inr(totalPurchases);
    $("#kpiReceivables").textContent = inr(receivables);
    $("#kpiLowStock").textContent = low.length;

    $("#productRows").innerHTML = state.products.map((p) => `<tr>
      <td>${esc(p.sku)}</td><td><strong>${esc(p.name)}</strong></td><td>${p.stock}</td>
      <td>${inr(p.buy)}</td><td>${inr(p.sell)}</td><td>${p.tax}%</td>
      <td>${p.stock <= LOW ? '<span class="badge warn">Low stock</span>' : '<span class="badge ok">In stock</span>'}</td></tr>`).join("");

    const options = state.products.map((p) =>
      `<option value="${esc(p.id)}">${esc(p.name)} (${esc(p.sku)}) — ${p.stock} in stock</option>`).join("");
    const keepBuy = $("#buyProduct").value, keepSale = $("#sProduct").value;
    $("#buyProduct").innerHTML = options;
    $("#sProduct").innerHTML = options;
    if (productById(keepBuy)) $("#buyProduct").value = keepBuy;
    if (productById(keepSale)) $("#sProduct").value = keepSale;

    $("#saleRows").innerHTML = state.sales.length ? [...state.sales].reverse().map((s) => `<tr>
      <td>${esc(s.id)}</td><td>${new Date(s.date).toLocaleDateString("en-IN")}</td>
      <td>${esc(s.customer)}</td><td>${esc(s.productName)} × ${s.qty}</td>
      <td>${inr(s.total)}</td><td>${inr(s.paid)}</td>
      <td>${s.outstanding > 0 ? `<span class="badge warn">${inr(s.outstanding)}</span>` : '<span class="badge ok">Settled</span>'}</td>
      <td><button class="btn small ghost" type="button" data-print="${esc(s.id)}">Print invoice</button></td></tr>`).join("")
      : '<tr><td colspan="8">No sales yet. Create your first invoice above.</td></tr>';

    $("#lowStockList").innerHTML = low.length ? low.map((p) =>
      `<div class="item"><strong>${esc(p.name)}</strong> (${esc(p.sku)}) — only <b>${p.stock}</b> left.
       <small>Suggested reorder: ${Math.max(20, LOW * 3 - p.stock)} units · est. cost ${inr(Math.max(20, LOW * 3 - p.stock) * p.buy)}</small></div>`).join("")
      : '<div class="item">✅ Nothing is low on stock right now.</div>';

    document.querySelectorAll("[data-print]").forEach((b) =>
      b.addEventListener("click", () => printInvoice(b.dataset.print)));
    previewSale();
  }

  function calcSale() {
    const p = productById($("#sProduct").value);
    const qty = Math.floor(+$("#sQty").value);
    const discountPct = +$("#sDiscount").value || 0;
    if (!p || !(qty > 0)) return null;
    const subtotal = p.sell * qty;
    const discount = subtotal * discountPct / 100;
    const tax = (subtotal - discount) * p.tax / 100;
    return { p, qty, discountPct, subtotal, discount, tax, total: subtotal - discount + tax };
  }

  function previewSale() {
    const c = calcSale();
    const el = $("#salePreview");
    if (!c) { el.textContent = "Choose a product and quantity to preview the invoice."; return; }
    el.innerHTML = `Subtotal ${inr(c.subtotal)} · Discount −${inr(c.discount)} · Tax (${c.p.tax}%) +${inr(c.tax)} · <b>Total ${inr(c.total)}</b>` +
      (c.qty > c.p.stock ? `<br><span style="color:#ff7a7a">⚠️ Only ${c.p.stock} in stock — reduce quantity or record a purchase first.</span>` : "");
  }
  ["sProduct", "sQty", "sDiscount"].forEach((id) =>
    document.getElementById(id).addEventListener("input", previewSale));

  $("#productForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const sku = $("#pSku").value.trim().toUpperCase();
    const name = $("#pName").value.trim();
    const stock = Math.floor(+$("#pStock").value);
    const buy = +$("#pBuy").value, sell = +$("#pSell").value, tax = +$("#pTax").value;
    if (!sku || !name) return msg("SKU and product name are required.", true);
    if (state.products.some((p) => p.sku.toLowerCase() === sku.toLowerCase()))
      return msg(`SKU ${sku} already exists — use a unique SKU.`, true);
    if (!(stock >= 0) || !(buy >= 0) || !(sell > 0) || !(tax >= 0 && tax <= 100))
      return msg("Check stock, prices and tax % — prices must be positive, tax 0–100.", true);
    state.products.push({ id: uid("p"), sku, name, stock, buy, sell, tax });
    save(); render(); e.target.reset();
    $("#pStock").value = 20; $("#pTax").value = 18;
    msg(`Product "${name}" added with ${stock} units.`);
  });

  $("#purchaseForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const p = productById($("#buyProduct").value);
    const qty = Math.floor(+$("#buyQty").value);
    if (!p || !(qty > 0)) return msg("Choose a product and a quantity above zero.", true);
    const amount = qty * p.buy;
    p.stock += qty;
    state.purchases.push({ id: uid("PUR"), date: new Date().toISOString(), productName: p.name, qty, amount });
    save(); render();
    $("#purchaseResult").innerHTML = `Purchased <b>${qty} × ${esc(p.name)}</b> for ${inr(amount)}. New stock: <b>${p.stock}</b>.`;
    msg("Purchase recorded and stock updated.");
  });

  $("#saleForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const customer = $("#sCustomer").value.trim();
    const c = calcSale();
    if (!customer) return msg("Customer name is required.", true);
    if (!c) return msg("Choose a product and a valid quantity.", true);
    if (c.discountPct < 0 || c.discountPct > 100) return msg("Discount must be between 0 and 100%.", true);
    if (c.qty > c.p.stock)
      return msg(`Cannot sell ${c.qty} × ${c.p.name}: only ${c.p.stock} in stock.`, true);
    let paid = c.total;
    if ($("#sPayment").value === "partial") {
      paid = +$("#sPaid").value;
      if (!(paid >= 0) || paid > c.total)
        return msg(`Partial payment must be between ₹0 and the total ${inr(c.total)}.`, true);
    }
    c.p.stock -= c.qty;
    const sale = { id: "INV-" + state.invoiceSeq++, date: new Date().toISOString(), customer,
      productId: c.p.id, productName: c.p.name, sku: c.p.sku, qty: c.qty, unitPrice: c.p.sell,
      discountPct: c.discountPct, taxPct: c.p.tax, subtotal: c.subtotal, discount: c.discount,
      tax: c.tax, total: c.total, paid, outstanding: c.total - paid };
    state.sales.push(sale);
    save(); render();
    msg(`Invoice ${sale.id} created for ${customer}: ${inr(sale.total)}` +
      (sale.outstanding > 0 ? ` (${inr(sale.outstanding)} outstanding).` : " — paid in full."));
    $("#sCustomer").value = ""; $("#sQty").value = 1; $("#sDiscount").value = 0; $("#sPaid").value = 0;
    previewSale();
  });

  function printInvoice(id) {
    const s = state.sales.find((x) => x.id === id);
    if (!s) return;
    $("#printArea").innerHTML = `
      <h1>Tax Invoice ${esc(s.id)}</h1>
      <p><strong>Smart Business Management System (Demo)</strong><br>
      Date: ${new Date(s.date).toLocaleDateString("en-IN")}<br>Customer: ${esc(s.customer)}</p>
      <table><thead><tr><th>Item</th><th>SKU</th><th>Qty</th><th>Unit price</th><th>Amount</th></tr></thead>
      <tbody><tr><td>${esc(s.productName)}</td><td>${esc(s.sku)}</td><td>${s.qty}</td>
      <td>${inr(s.unitPrice)}</td><td>${inr(s.subtotal)}</td></tr></tbody></table>
      <p>Subtotal: ${inr(s.subtotal)}<br>Discount (${s.discountPct}%): −${inr(s.discount)}<br>
      Tax (${s.taxPct}%): +${inr(s.tax)}<br><strong>Total: ${inr(s.total)}</strong><br>
      Paid: ${inr(s.paid)}<br>Outstanding: ${inr(s.outstanding)}</p>
      <p>Thank you for your business.</p>`;
    window.print();
  }

  $("#exportCsv").addEventListener("click", () => {
    const head = "invoice,date,customer,sku,product,qty,unit_price,discount_pct,tax_pct,total,paid,outstanding";
    const rows = state.sales.map((s) => [s.id, s.date.slice(0, 10), s.customer, s.sku, s.productName,
      s.qty, s.unitPrice, s.discountPct, s.taxPct, s.total.toFixed(2), s.paid.toFixed(2), s.outstanding.toFixed(2)]
      .map((v) => `"${String(v).replace(/"/g, '""')}"`).join(","));
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([[head, ...rows].join("\n")], { type: "text/csv" }));
    a.download = "erp-sales.csv"; a.click(); URL.revokeObjectURL(a.href);
    msg("Sales CSV exported.");
  });

  $("#resetDemo").addEventListener("click", () => {
    state = seed(); save(); render();
    $("#purchaseResult").textContent = "Demo data reset.";
    msg("Demo data reset to the original sample products and sales.");
  });

  save();
  render();
})();
