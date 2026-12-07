/* QR Code Generator — qrcode-generator bundled locally, rendered to canvas and SVG. */
(function () {
  "use strict";
  var $ = TB.$;
  var textEl = $("#qr-text");
  var sizeEl = $("#qr-size");
  var ecEl = $("#qr-ec");
  var colorEl = $("#qr-color");
  var colorText = $("#qr-color-text");
  var generateBtn = $("#generate-btn");
  var resetBtn = $("#clear-qr");
  var canvas = $("#qr-canvas");
  var caption = $("#qr-caption");
  var actions = $("#qr-actions");
  var pngBtn = $("#download-png");
  var svgBtn = $("#download-svg");
  var errorBox = $("#error-box");

  var qr = null;
  var moduleCount = 0;
  var moduleSize = 1;
  var quietZone = 4;
  var fillColor = "#0d1526";
  var currentText = "";

  if (typeof qrcode === "function" && window.TextEncoder) {
    qrcode.stringToBytes = function (value) {
      var bytes = new TextEncoder().encode(value);
      var out = [];
      for (var i = 0; i < bytes.length; i++) out.push(bytes[i]);
      return out;
    };
  }

  function showError(message) {
    errorBox.textContent = message;
    errorBox.hidden = false;
  }
  function hideError() {
    errorBox.hidden = true;
    errorBox.textContent = "";
  }

  function normalizeColor(value) {
    var s = String(value || "").trim();
    if (/^#[0-9a-f]{6}$/i.test(s)) return s.toLowerCase();
    if (/^#[0-9a-f]{3}$/i.test(s)) {
      return ("#" + s.charAt(1) + s.charAt(1) + s.charAt(2) + s.charAt(2) + s.charAt(3) + s.charAt(3)).toLowerCase();
    }
    return null;
  }

  function draw() {
    if (!qr) return;
    var totalModules = moduleCount + quietZone * 2;
    var target = parseInt(sizeEl.value, 10) || 512;
    moduleSize = Math.max(1, Math.floor(target / totalModules));
    var pixels = moduleSize * totalModules;

    canvas.width = pixels;
    canvas.height = pixels;

    var ctx = canvas.getContext("2d");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, pixels, pixels);
    ctx.fillStyle = fillColor;

    for (var row = 0; row < moduleCount; row++) {
      for (var col = 0; col < moduleCount; col++) {
        if (qr.isDark(row, col)) {
          ctx.fillRect(
            (col + quietZone) * moduleSize,
            (row + quietZone) * moduleSize,
            moduleSize,
            moduleSize
          );
        }
      }
    }
  }

  function generate() {
    hideError();
    var text = textEl.value;
    if (!text.trim()) {
      showError("Type or paste something to encode first.");
      return;
    }
    if (typeof qrcode !== "function") {
      showError("The QR engine did not load. Reload the page and try again.");
      return;
    }

    var color = normalizeColor(colorText.value) || normalizeColor(colorEl.value);
    if (!color) {
      showError("Use a hex colour like #0d1526.");
      return;
    }
    fillColor = color;
    colorEl.value = color;
    colorText.value = color;

    try {
      qr = qrcode(0, ecEl.value);
      qr.addData(text);
      qr.make();
    } catch (err) {
      qr = null;
      moduleCount = 0;
      actions.hidden = true;
      var ctx = canvas.getContext("2d");
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      showError("This content is too long for a QR code at the chosen error-correction level. Shorten the text or choose a lower level.");
      return;
    }

    moduleCount = qr.getModuleCount();
    currentText = text;
    draw();
    actions.hidden = false;

    var px = canvas.width;
    caption.textContent = text.length + " characters \u00b7 " + moduleCount + "\u00d7" + moduleCount +
      " modules \u00b7 " + px + "\u00d7" + px + " px \u00b7 error correction " + ecEl.value;

    canvas.setAttribute("aria-label", "QR code containing " + text.length + " characters");
  }

  var schedule = TB.debounce(generate, 280);

  textEl.addEventListener("input", schedule);
  ecEl.addEventListener("change", generate);
  sizeEl.addEventListener("change", function () {
    if (qr) draw();
    if (qr) {
      caption.textContent = textEl.value.length + " characters \u00b7 " + moduleCount + "\u00d7" + moduleCount +
        " modules \u00b7 " + canvas.width + "\u00d7" + canvas.height + " px \u00b7 error correction " + ecEl.value;
    }
  });

  colorEl.addEventListener("input", function () {
    colorText.value = colorEl.value;
    generate();
  });
  colorText.addEventListener("change", generate);

  generateBtn.addEventListener("click", generate);

  pngBtn.addEventListener("click", function () {
    if (!qr) return;
    canvas.toBlob(function (blob) {
      if (blob) TB.download(blob, "qr-code.png");
    }, "image/png");
  });

  svgBtn.addEventListener("click", function () {
    if (!qr) return;
    var total = moduleCount + quietZone * 2;
    var path = [];
    for (var row = 0; row < moduleCount; row++) {
      for (var col = 0; col < moduleCount; col++) {
        if (qr.isDark(row, col)) {
          path.push("M" + (col + quietZone) + " " + (row + quietZone) + "h1v1h-1z");
        }
      }
    }
    var size = parseInt(sizeEl.value, 10) || 512;
    var svg = '<?xml version="1.0" encoding="UTF-8"?>\n' +
      '<svg xmlns="http://www.w3.org/2000/svg" width="' + size + '" height="' + size + '" viewBox="0 0 ' + total + " " + total + '" shape-rendering="crispEdges">\n' +
      '  <rect width="' + total + '" height="' + total + '" fill="#ffffff"/>\n' +
      '  <path fill="' + fillColor + '" d="' + path.join("") + '"/>\n' +
      '</svg>\n';
    TB.download(new Blob([svg], { type: "image/svg+xml" }), "qr-code.svg");
    TB.toast("SVG downloaded");
  });

  resetBtn.addEventListener("click", function () {
    textEl.value = "https://toolboxcentral.com";
    ecEl.value = "M";
    sizeEl.value = "512";
    colorEl.value = "#0d1526";
    colorText.value = "#0d1526";
    generate();
  });

  generate();
})();
