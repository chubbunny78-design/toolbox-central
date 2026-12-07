/* Invoice Generator — live preview, local draft, browser print to PDF. */
(function () {
  "use strict";
  var $ = TB.$;
  var STORAGE_KEY = "tbc-invoice-draft-v1";

  var form = $("#invoice-form");
  var itemsEl = $("#items");
  var addBtn = $("#add-item");
  var printBtn = $("#print-btn");
  var resetBtn = $("#reset-btn");
  var statusEl = $("#draft-status");

  var fields = {
    bizName: $("#biz-name"),
    bizEmail: $("#biz-email"),
    bizAddress: $("#biz-address"),
    clientName: $("#client-name"),
    clientEmail: $("#client-email"),
    clientAddress: $("#client-address"),
    number: $("#inv-number"),
    date: $("#inv-date"),
    due: $("#due-date"),
    currency: $("#currency"),
    discount: $("#discount"),
    tax: $("#tax"),
    notes: $("#notes")
  };

  var preview = {
    bizName: $("#p-biz-name"),
    bizContact: $("#p-biz-contact"),
    from: $("#p-from"),
    to: $("#p-to"),
    number: $("#p-inv-number"),
    issue: $("#p-issue-date"),
    due: $("#p-due-date"),
    items: $("#p-items"),
    subtotal: $("#p-subtotal"),
    discount: $("#p-discount"),
    discountPct: $("#p-discount-pct"),
    discountRow: $("#p-discount-row"),
    tax: $("#p-tax"),
    taxPct: $("#p-tax-pct"),
    taxRow: $("#p-tax-row"),
    total: $("#p-total"),
    notes: $("#p-notes")
  };

  var items = [];
  var saveTimer = null;

  function isoLocal(date) {
    var year = date.getFullYear();
    var month = String(date.getMonth() + 1).padStart(2, "0");
    var day = String(date.getDate()).padStart(2, "0");
    return year + "-" + month + "-" + day;
  }

  function defaultNumber() {
    return "INV-" + new Date().getFullYear() + "-001";
  }

  function blankItem() {
    return { desc: "", qty: 1, rate: 0 };
  }

  function applyDefaults(keepBusiness) {
    var today = new Date();
    var due = new Date();
    due.setDate(due.getDate() + 14);

    if (!keepBusiness) {
      fields.bizName.value = "";
      fields.bizEmail.value = "";
      fields.bizAddress.value = "";
    }
    fields.clientName.value = "";
    fields.clientEmail.value = "";
    fields.clientAddress.value = "";
    fields.number.value = defaultNumber();
    fields.date.value = isoLocal(today);
    fields.due.value = isoLocal(due);
    fields.discount.value = "0";
    fields.tax.value = "0";
    fields.notes.value = "";
    if (!keepBusiness) fields.currency.value = "USD";
    items = [blankItem()];
  }

  function renderItemInputs() {
    var header = '' +
      '<div style="display:grid;grid-template-columns:1fr 58px 84px 32px;gap:6px;margin-bottom:6px;font-size:.7rem;font-weight:700;color:var(--muted-2);text-transform:uppercase;letter-spacing:.05em">' +
        '<span>Description</span><span>Qty</span><span>Rate</span><span></span>' +
      '</div>';

    var rows = items.map(function (item, index) {
      return '' +
        '<div data-index="' + index + '" style="display:grid;grid-template-columns:1fr 58px 84px 32px;gap:6px;margin-bottom:6px;align-items:center">' +
          '<input class="input" type="text" data-field="desc" value="' + TB.escapeHtml(item.desc) + '" placeholder="Design work" aria-label="Item ' + (index + 1) + ' description" style="min-height:40px;padding:8px 10px">' +
          '<input class="input" type="number" min="0" step="any" data-field="qty" value="' + item.qty + '" aria-label="Item ' + (index + 1) + ' quantity" style="min-height:40px;padding:8px 6px">' +
          '<input class="input" type="number" min="0" step="any" data-field="rate" value="' + item.rate + '" aria-label="Item ' + (index + 1) + ' rate" style="min-height:40px;padding:8px 6px">' +
          '<button class="icon-btn is-remove" type="button" data-remove="' + index + '" aria-label="Remove item ' + (index + 1) + '">&#10005;</button>' +
        '</div>';
    }).join("");

    itemsEl.innerHTML = header + rows;
  }

  function readTotals() {
    var subtotal = items.reduce(function (sum, item) {
      var qty = parseFloat(item.qty) || 0;
      var rate = parseFloat(item.rate) || 0;
      return sum + qty * rate;
    }, 0);

    var discountPct = Math.max(0, Math.min(100, parseFloat(fields.discount.value) || 0));
    var discountAmount = subtotal * (discountPct / 100);
    var taxable = subtotal - discountAmount;
    var taxPct = Math.max(0, Math.min(100, parseFloat(fields.tax.value) || 0));
    var taxAmount = taxable * (taxPct / 100);

    return {
      subtotal: subtotal,
      discountPct: discountPct,
      discountAmount: discountAmount,
      taxPct: taxPct,
      taxAmount: taxAmount,
      total: taxable + taxAmount
    };
  }

  function formatDate(value) {
    if (!value) return "\u2014";
    var date = new Date(value + "T00:00:00");
    if (isNaN(date.getTime())) return value;
    return date.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
  }

  function update() {
    var currency = fields.currency.value;

    preview.bizName.textContent = fields.bizName.value.trim() || "Your business";
    preview.bizContact.textContent = fields.bizEmail.value.trim() || "Add your email";
    preview.from.textContent = fields.bizAddress.value.trim() || "Add your address";
    preview.number.textContent = fields.number.value.trim() || "INV-001";

    var toLines = [fields.clientName.value.trim() || "Client name"];
    if (fields.clientAddress.value.trim()) toLines.push(fields.clientAddress.value.trim());
    if (fields.clientEmail.value.trim()) toLines.push(fields.clientEmail.value.trim());
    preview.to.textContent = toLines.join("\n");

    preview.issue.textContent = formatDate(fields.date.value);
    preview.due.textContent = formatDate(fields.due.value);

    var visible = items.filter(function (item) {
      return String(item.desc).trim() || parseFloat(item.qty) > 0 || parseFloat(item.rate) > 0;
    });

    if (!visible.length) {
      preview.items.innerHTML = '<tr><td colspan="4" class="inv-empty">Add a line item to see it here</td></tr>';
    } else {
      preview.items.innerHTML = visible.map(function (item) {
        var qty = parseFloat(item.qty) || 0;
        var rate = parseFloat(item.rate) || 0;
        return "<tr>" +
          "<td>" + TB.escapeHtml(item.desc || "Service") + "</td>" +
          '<td class="num">' + qty + "</td>" +
          '<td class="num">' + TB.formatMoney(rate, currency) + "</td>" +
          '<td class="num">' + TB.formatMoney(qty * rate, currency) + "</td>" +
          "</tr>";
      }).join("");
    }

    var totals = readTotals();
    preview.subtotal.textContent = TB.formatMoney(totals.subtotal, currency);
    preview.discount.textContent = "\u2212" + TB.formatMoney(totals.discountAmount, currency);
    preview.discountPct.textContent = String(totals.discountPct);
    preview.discountRow.hidden = totals.discountPct <= 0;
    preview.tax.textContent = TB.formatMoney(totals.taxAmount, currency);
    preview.taxPct.textContent = String(totals.taxPct);
    preview.total.textContent = TB.formatMoney(totals.total, currency);

    var notes = fields.notes.value.trim();
    preview.notes.hidden = !notes;
    preview.notes.textContent = notes;

    scheduleSave();
  }

  function scheduleSave() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(save, 500);
  }

  function save() {
    try {
      var values = {};
      Object.keys(fields).forEach(function (key) {
        values[key] = fields[key].value;
      });
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ values: values, items: items }));
      var now = new Date();
      statusEl.textContent = "Draft saved in this browser at " +
        now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) +
        " \u00b7 never uploaded.";
    } catch (err) {
      statusEl.textContent = "This browser is blocking local storage, so the draft will not survive a refresh. You can still print or save the PDF.";
    }
  }

  function restore() {
    var raw = null;
    try {
      raw = localStorage.getItem(STORAGE_KEY);
    } catch (err) {
      raw = null;
    }

    if (!raw) {
      applyDefaults(false);
      statusEl.textContent = "Blank invoice. Your draft is saved in this browser only, never on a server.";
      return;
    }

    try {
      var data = JSON.parse(raw);
      var values = data.values || {};
      Object.keys(fields).forEach(function (key) {
        if (typeof values[key] === "string") fields[key].value = values[key];
      });
      if (Array.isArray(data.items) && data.items.length) {
        items = data.items.map(function (item) {
          return {
            desc: typeof item.desc === "string" ? item.desc : "",
            qty: parseFloat(item.qty) || 0,
            rate: parseFloat(item.rate) || 0
          };
        });
      } else {
        items = [blankItem()];
      }
      statusEl.textContent = "Draft restored from this browser \u00b7 never uploaded.";
    } catch (err) {
      applyDefaults(false);
      statusEl.textContent = "Blank invoice. Your draft is saved in this browser only, never on a server.";
    }
  }

  itemsEl.addEventListener("input", function (e) {
    var input = e.target.closest("[data-field]");
    if (!input) return;
    var row = input.closest("[data-index]");
    if (!row) return;
    var index = parseInt(row.getAttribute("data-index"), 10);
    if (!items[index]) return;
    var field = input.getAttribute("data-field");
    if (field === "desc") {
      items[index].desc = input.value;
    } else {
      items[index][field] = input.value;
    }
    update();
  });

  itemsEl.addEventListener("click", function (e) {
    var btn = e.target.closest("[data-remove]");
    if (!btn) return;
    var index = parseInt(btn.getAttribute("data-remove"), 10);
    if (isNaN(index)) return;
    items.splice(index, 1);
    if (!items.length) items.push(blankItem());
    renderItemInputs();
    update();
  });

  addBtn.addEventListener("click", function () {
    items.push(blankItem());
    renderItemInputs();
    update();
    var inputs = itemsEl.querySelectorAll('[data-field="desc"]');
    if (inputs.length) inputs[inputs.length - 1].focus();
  });

  form.addEventListener("input", function (e) {
    if (e.target === fields.currency) return;
    update();
  });

  fields.currency.addEventListener("change", update);

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    update();
  });

  printBtn.addEventListener("click", function () {
    update();
    window.print();
  });

  resetBtn.addEventListener("click", function () {
    if (!window.confirm("Start a new invoice? Your current draft will be cleared from this browser.")) return;
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch (err) { /* ignore */ }

    var currentNumber = fields.number.value.trim();
    applyDefaults(true);
    fields.number.value = currentNumber.replace(/(\d+)(\D*)$/, function (match, digits, suffix) {
      return String(parseInt(digits, 10) + 1).padStart(digits.length, "0") + suffix;
    });
    renderItemInputs();
    update();
    TB.toast("New invoice started");
  });

  restore();
  renderItemInputs();
  update();
})();
