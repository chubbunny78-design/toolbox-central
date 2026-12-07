/* =========================================================
   ToolBox Central — shared UI helpers
   Everything runs client-side. No network requests are made
   by any script in this project.
   ========================================================= */
(function () {
  "use strict";

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  /* ---------- Mobile navigation ---------- */
  var navToggle = $(".nav-toggle");
  var navPanel = $("#nav-panel");
  if (navToggle && navPanel) {
    navToggle.addEventListener("click", function () {
      var open = document.body.classList.toggle("nav-open");
      navToggle.setAttribute("aria-expanded", open ? "true" : "false");
    });
    document.addEventListener("click", function (e) {
      if (!document.body.classList.contains("nav-open")) return;
      if (navToggle.contains(e.target) || navPanel.contains(e.target)) return;
      document.body.classList.remove("nav-open");
      navToggle.setAttribute("aria-expanded", "false");
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && document.body.classList.contains("nav-open")) {
        document.body.classList.remove("nav-open");
        navToggle.setAttribute("aria-expanded", "false");
        navToggle.focus();
      }
    });
  }

  /* ---------- Toast ---------- */
  function toast(message, type) {
    var host = $(".tb-toast-host");
    if (!host) {
      host = document.createElement("div");
      host.className = "tb-toast-host";
      host.setAttribute("role", "status");
      host.setAttribute("aria-live", "polite");
      document.body.appendChild(host);
    }
    var el = document.createElement("div");
    el.className = "tb-toast" + (type === "error" ? " error" : "");
    el.textContent = message;
    host.appendChild(el);
    window.setTimeout(function () {
      el.style.opacity = "0";
      el.style.transition = "opacity .2s";
      window.setTimeout(function () { el.remove(); }, 220);
    }, 2600);
  }

  /* ---------- Helpers ---------- */
  function formatBytes(bytes) {
    if (bytes === 0 || bytes === undefined || bytes === null) return "0 B";
    var units = ["B", "KB", "MB", "GB"];
    var i = Math.floor(Math.log(bytes) / Math.log(1024));
    i = Math.min(i, units.length - 1);
    var value = bytes / Math.pow(1024, i);
    return (value >= 100 || i === 0 ? Math.round(value) : value.toFixed(1)) + " " + units[i];
  }

  function download(blob, filename) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.rel = "noopener";
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
  }

  function copy(text) {
    var value = String(text);
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(value).then(function () {
        toast("Copied to clipboard");
      }).catch(function () {
        legacyCopy(value);
      });
    }
    legacyCopy(value);
    return Promise.resolve();
  }

  function legacyCopy(value) {
    var ta = document.createElement("textarea");
    ta.value = value;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.top = "-1000px";
    document.body.appendChild(ta);
    ta.select();
    try {
      var ok = document.execCommand("copy");
      toast(ok ? "Copied to clipboard" : "Press Ctrl+C to copy", ok ? "ok" : "error");
    } catch (err) {
      toast("Could not copy automatically", "error");
    }
    ta.remove();
  }

  function debounce(fn, wait) {
    var t;
    return function () {
      var ctx = this, args = arguments;
      clearTimeout(t);
      t = setTimeout(function () { fn.apply(ctx, args); }, wait || 150);
    };
  }

  function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function bindDropzone(zone, input, onFiles) {
    if (!zone || !input) return;
    zone.addEventListener("click", function (e) {
      if (e.target.closest("a") || e.target.closest("button")) return;
      input.click();
    });
    zone.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        input.click();
      }
    });
    ["dragenter", "dragover"].forEach(function (type) {
      zone.addEventListener(type, function (e) {
        e.preventDefault();
        e.stopPropagation();
        zone.classList.add("is-dragover");
      });
    });
    ["dragleave", "dragend", "drop"].forEach(function (type) {
      zone.addEventListener(type, function (e) {
        e.preventDefault();
        e.stopPropagation();
        zone.classList.remove("is-dragover");
      });
    });
    zone.addEventListener("drop", function (e) {
      var files = e.dataTransfer && e.dataTransfer.files;
      if (files && files.length) onFiles(Array.prototype.slice.call(files));
    });
    input.addEventListener("change", function () {
      var files = Array.prototype.slice.call(input.files || []);
      if (files.length) onFiles(files);
      input.value = "";
    });
  }

  function busy(button, isBusy, busyLabel) {
    if (!button) return;
    if (isBusy) {
      if (!button.dataset.label) button.dataset.label = button.innerHTML;
      button.disabled = true;
      button.innerHTML = '<span class="spinner" aria-hidden="true"></span>' + (busyLabel || "Working…");
    } else {
      button.disabled = false;
      if (button.dataset.label) {
        button.innerHTML = button.dataset.label;
        delete button.dataset.label;
      }
    }
  }

  function formatMoney(value, currency) {
    try {
      return new Intl.NumberFormat(undefined, {
        style: "currency",
        currency: currency || "USD",
        maximumFractionDigits: 2,
        minimumFractionDigits: 2
      }).format(value);
    } catch (err) {
      return (value || 0).toFixed(2);
    }
  }

  /* ---------- Tools index: search + filter ---------- */
  function initToolIndex() {
    var grid = $("#tool-grid");
    if (!grid) return;
    var cards = $$("[data-tool-card]", grid);
    var searchInput = $("#tool-search");
    var countEl = $("#search-count");
    var chips = $$("[data-filter]");
    var empty = $("#empty-state");
    var activeCategory = "all";

    function apply() {
      var q = (searchInput && searchInput.value || "").trim().toLowerCase();
      var shown = 0;
      cards.forEach(function (card) {
        var haystack = (card.dataset.keywords || "") + " " + card.textContent.toLowerCase();
        var cat = card.dataset.category || "";
        var matchText = !q || haystack.indexOf(q) !== -1;
        var matchCat = activeCategory === "all" || cat === activeCategory;
        var visible = matchText && matchCat;
        card.hidden = !visible;
        if (visible) shown++;
      });
      if (countEl) {
        countEl.textContent = q || activeCategory !== "all"
          ? shown + (shown === 1 ? " tool matches" : " tools match") + (q ? ' for "' + q + '"' : "")
          : "All " + cards.length + " tools";
      }
      if (empty) empty.hidden = shown !== 0;

      var url = new URL(window.location.href);
      if (q) url.searchParams.set("q", q); else url.searchParams.delete("q");
      window.history.replaceState({}, "", url.toString());
    }

    chips.forEach(function (chip) {
      chip.addEventListener("click", function () {
        activeCategory = chip.dataset.filter;
        chips.forEach(function (c) { c.setAttribute("aria-pressed", c === chip ? "true" : "false"); });
        apply();
      });
    });

    if (searchInput) {
      var params = new URLSearchParams(window.location.search);
      var initial = params.get("q");
      if (initial) searchInput.value = initial;
      searchInput.addEventListener("input", debounce(apply, 120));
      apply();
    }
  }

  /* ---------- Small copy buttons ---------- */
  function initCopyButtons() {
    $$("[data-copy]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var target = btn.dataset.copy;
        var el = target ? $(target) : null;
        copy(el ? (el.value !== undefined ? el.value : el.textContent) : (btn.dataset.copyText || ""));
      });
    });
  }

  document.addEventListener("DOMContentLoaded", function () {
    initToolIndex();
    initCopyButtons();
  });

  window.TB = {
    $: $,
    $$: $$,
    toast: toast,
    formatBytes: formatBytes,
    download: download,
    copy: copy,
    debounce: debounce,
    escapeHtml: escapeHtml,
    bindDropzone: bindDropzone,
    busy: busy,
    formatMoney: formatMoney
  };
})();
