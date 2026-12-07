/* PDF Splitter — extract ranges, split every N pages, or one file per page. Local only. */
(function () {
  "use strict";
  var $ = TB.$;
  var dropzone = $("#dropzone");
  var input = $("#pdf-input");
  var fileSlot = $("#file-slot");
  var options = $("#options");
  var rangeField = $("#range-field");
  var chunkField = $("#chunk-field");
  var rangeInput = $("#range-input");
  var chunkInput = $("#chunk-input");
  var splitBtn = $("#split-btn");
  var resetBtn = $("#reset-btn");
  var errorBox = $("#error-box");
  var resultWrap = $("#split-result");
  var resultTitle = $("#result-title");
  var resultText = $("#result-text");
  var outputList = $("#output-list");
  var zipBtn = $("#zip-btn");

  var source = null;
  var outputs = [];
  var objectUrls = [];

  function showError(message) {
    errorBox.textContent = message;
    errorBox.hidden = false;
  }
  function hideError() {
    errorBox.hidden = true;
    errorBox.textContent = "";
  }

  function baseName(name) {
    return String(name).replace(/\.pdf$/i, "").replace(/[^\w\- ]+/g, "").trim() || "document";
  }

  function clearOutputs() {
    outputs.forEach(function (o) {
      if (o.url) URL.revokeObjectURL(o.url);
    });
    outputs = [];
    objectUrls.forEach(function (url) { URL.revokeObjectURL(url); });
    objectUrls = [];
    outputList.innerHTML = "";
    resultWrap.hidden = true;
  }

  function renderFileSlot() {
    if (!source) {
      fileSlot.innerHTML = "";
      return;
    }
    fileSlot.innerHTML = '' +
      '<div class="file-item">' +
        '<span class="fi-badge" aria-hidden="true">PDF</span>' +
        '<span class="fi-body">' +
          '<span class="fi-name">' + TB.escapeHtml(source.name) + '</span>' +
          '<span class="fi-meta">' + source.pages + ' page' + (source.pages === 1 ? "" : "s") + ' \u00b7 ' + TB.formatBytes(source.bytes.length) + '</span>' +
        '</span>' +
      '</div>';
  }

  function resetAll() {
    clearOutputs();
    source = null;
    renderFileSlot();
    options.hidden = true;
    splitBtn.disabled = true;
    hideError();
  }

  TB.bindDropzone(dropzone, input, function (files) {
    loadFile(files[0]);
  });

  async function loadFile(file) {
    hideError();
    clearOutputs();
    options.hidden = true;
    splitBtn.disabled = true;

    if (!file) return;
    if (!(file.type === "application/pdf" || /\.pdf$/i.test(file.name))) {
      showError("Please choose a PDF file.");
      return;
    }

    TB.toast("Reading PDF\u2026");
    try {
      var bytes = new Uint8Array(await file.arrayBuffer());
      var doc = await PDFLib.PDFDocument.load(bytes);
      source = { name: file.name, bytes: bytes, pages: doc.getPageCount() };
      renderFileSlot();
      options.hidden = false;
      splitBtn.disabled = false;
      rangeInput.value = "1-";
      rangeInput.setAttribute("aria-label", "Pages to keep, out of " + source.pages);
      TB.toast(source.pages + " pages ready");
    } catch (err) {
      source = null;
      renderFileSlot();
      showError("That PDF could not be read. It may be password-protected or damaged. Remove the password in your PDF reader and try again.");
    }
  }

  Array.prototype.forEach.call(document.querySelectorAll('input[name="split-mode"]'), function (radio) {
    radio.addEventListener("change", function () {
      var mode = radio.value;
      rangeField.hidden = mode !== "extract";
      chunkField.hidden = mode !== "chunks";
    });
  });

  function parseRanges(raw, max) {
    var pages = [];
    var parts = String(raw).split(",");
    var found = false;

    parts.forEach(function (part) {
      var text = part.trim();
      if (!text) return;
      found = true;

      var single = text.match(/^(\d+)$/);
      var range = text.match(/^(\d+)\s*-\s*(\d*)$/);

      if (single) {
        var page = parseInt(single[1], 10);
        if (page < 1 || page > max) throw new Error("Page " + page + " is outside this PDF (1\u2013" + max + ").");
        if (pages.indexOf(page) === -1) pages.push(page);
      } else if (range) {
        var from = parseInt(range[1], 10);
        var to = range[2] === "" ? max : parseInt(range[2], 10);
        if (from < 1 || from > max) throw new Error("Page " + from + " is outside this PDF (1\u2013" + max + ").");
        if (to < 1 || to > max) throw new Error("Page " + to + " is outside this PDF (1\u2013" + max + ").");
        if (to < from) throw new Error('The range "' + text + '" ends before it starts.');
        for (var p = from; p <= to; p++) {
          if (pages.indexOf(p) === -1) pages.push(p);
        }
      } else {
        throw new Error('"' + text + '" is not a page number or range. Try 1-3, 5, 8-12.');
      }
    });

    if (!found) throw new Error("Enter at least one page or range, for example 1-3.");
    pages.sort(function (a, b) { return a - b; });
    return pages;
  }

  function renderOutputs() {
    outputList.innerHTML = "";
    outputs.forEach(function (out, index) {
      var li = document.createElement("li");
      li.className = "file-item";
      li.innerHTML = '' +
        '<span class="fi-badge" aria-hidden="true">PDF</span>' +
        '<span class="fi-body">' +
          '<span class="fi-name">' + TB.escapeHtml(out.name) + '</span>' +
          '<span class="fi-meta">' + out.pages + ' page' + (out.pages === 1 ? "" : "s") + ' \u00b7 ' + TB.formatBytes(out.blob.size) + '</span>' +
        '</span>' +
        '<span class="fi-actions"><button class="btn btn-sm" type="button" data-download="' + index + '">Download</button></span>';
      outputList.appendChild(li);
    });
  }

  outputList.addEventListener("click", function (e) {
    var btn = e.target.closest("[data-download]");
    if (!btn) return;
    var out = outputs[parseInt(btn.getAttribute("data-download"), 10)];
    if (out) TB.download(out.blob, out.name);
  });

  splitBtn.addEventListener("click", function () {
    if (!source) return;
    hideError();
    clearOutputs();

    var mode = (document.querySelector('input[name="split-mode"]:checked') || {}).value || "extract";
    var selectedPages = [];
    var groups = [];
    var name = baseName(source.name);

    try {
      if (mode === "extract") {
        selectedPages = parseRanges(rangeInput.value, source.pages);
        groups.push({
          name: name + "-pages-" + selectedPages.join("-") + ".pdf",
          pages: selectedPages
        });
      } else if (mode === "chunks") {
        var size = parseInt(chunkInput.value, 10);
        if (!size || size < 1) throw new Error("Enter how many pages each new file should contain.");
        var part = 1;
        for (var start = 1; start <= source.pages; start += size) {
          var chunk = [];
          for (var p = start; p < start + size && p <= source.pages; p++) chunk.push(p);
          groups.push({ name: name + "-part-" + String(part).padStart(2, "0") + ".pdf", pages: chunk });
          part++;
        }
      } else {
        for (var page = 1; page <= source.pages; page++) {
          groups.push({
            name: name + "-page-" + String(page).padStart(3, "0") + ".pdf",
            pages: [page]
          });
        }
      }
    } catch (err) {
      showError(err.message);
      return;
    }

    TB.busy(splitBtn, true, "Splitting\u2026");

    (async function () {
      try {
        var src = await PDFLib.PDFDocument.load(source.bytes);
        for (var i = 0; i < groups.length; i++) {
          var group = groups[i];
          var doc = await PDFLib.PDFDocument.create();
          var indices = group.pages.map(function (n) { return n - 1; });
          var copied = await doc.copyPages(src, indices);
          copied.forEach(function (page) { doc.addPage(page); });
          doc.setProducer("ToolBox Central");
          doc.setCreator("ToolBox Central PDF Splitter");
          var bytes = await doc.save();
          var blob = new Blob([bytes], { type: "application/pdf" });
          outputs.push({
            name: group.name,
            blob: blob,
            bytes: bytes,
            pages: group.pages.length,
            url: URL.createObjectURL(blob)
          });
        }

        renderOutputs();
        resultWrap.hidden = false;

        if (outputs.length === 1) {
          resultTitle.textContent = "One file ready";
          resultText.textContent = outputs[0].name + " \u00b7 " + TB.formatBytes(outputs[0].blob.size) + ". It has downloaded automatically.";
          zipBtn.hidden = true;
          TB.download(outputs[0].blob, outputs[0].name);
        } else {
          resultTitle.textContent = outputs.length + " files ready";
          resultText.textContent = "Made " + outputs.length + " PDFs from " + source.pages + " pages. Download them individually or take the whole set as a ZIP.";
          zipBtn.hidden = false;
          TB.toast(outputs.length + " files created");
        }
      } catch (err) {
        showError(err && err.message ? err.message : "The PDF could not be split. Try a smaller page range.");
      } finally {
        TB.busy(splitBtn, false);
      }
    })();
  });

  zipBtn.addEventListener("click", function () {
    if (!outputs.length) return;
    if (!window.fflate) {
      showError("The ZIP library did not load. Use the individual download buttons instead.");
      return;
    }
    try {
      var entries = {};
      outputs.forEach(function (out) {
        entries[out.name] = out.bytes;
      });
      var zipBytes = fflate.zipSync(entries, { level: 0 });
      var blob = new Blob([zipBytes], { type: "application/zip" });
      TB.download(blob, baseName(source.name) + "-split.zip");
      TB.toast("ZIP downloaded");
    } catch (err) {
      showError("The ZIP could not be built in this browser. Download the files individually instead.");
    }
  });

  resetBtn.addEventListener("click", resetAll);
})();
