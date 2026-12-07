/* PDF Merger — runs entirely in the browser with pdf-lib. */
(function () {
  "use strict";
  var $ = TB.$;
  var dropzone = $("#dropzone");
  var input = $("#pdf-input");
  var list = $("#pdf-list");
  var hint = $("#list-hint");
  var mergeBtn = $("#merge-btn");
  var clearBtn = $("#clear-btn");
  var errorBox = $("#error-box");
  var result = $("#result");
  var resultText = $("#result-text");
  var downloadBtn = $("#download-btn");

  var files = [];
  var mergedBlob = null;
  var mergedName = "merged.pdf";

  function showError(message) {
    errorBox.textContent = message;
    errorBox.hidden = false;
  }
  function hideError() {
    errorBox.hidden = true;
    errorBox.textContent = "";
  }

  function totalSize() {
    return files.reduce(function (sum, item) { return sum + item.file.size; }, 0);
  }

  function render() {
    list.innerHTML = files.map(function (item, index) {
      return '' +
        '<li class="file-item" data-id="' + item.id + '">' +
          '<span class="fi-badge" aria-hidden="true">PDF</span>' +
          '<span class="fi-body">' +
            '<span class="fi-name" title="' + TB.escapeHtml(item.file.name) + '">' + TB.escapeHtml(item.file.name) + '</span>' +
            '<span class="fi-meta">' + TB.formatBytes(item.file.size) + '</span>' +
          '</span>' +
          '<span class="fi-actions">' +
            '<button class="icon-btn" type="button" data-action="up" aria-label="Move ' + TB.escapeHtml(item.file.name) + ' up"' + (index === 0 ? " disabled" : "") + '>&#8593;</button>' +
            '<button class="icon-btn" type="button" data-action="down" aria-label="Move ' + TB.escapeHtml(item.file.name) + ' down"' + (index === files.length - 1 ? " disabled" : "") + '>&#8595;</button>' +
            '<button class="icon-btn is-remove" type="button" data-action="remove" aria-label="Remove ' + TB.escapeHtml(item.file.name) + '">&#10005;</button>' +
          '</span>' +
        '</li>';
    }).join("");

    if (!files.length) {
      hint.hidden = false;
      hint.textContent = "No files yet. Add at least two PDFs to enable merging.";
    } else if (files.length === 1) {
      hint.hidden = false;
      hint.textContent = "1 file · " + TB.formatBytes(totalSize()) + ". Add one more PDF to merge.";
    } else {
      hint.hidden = false;
      hint.textContent = files.length + " files · " + TB.formatBytes(totalSize()) + " · merge order runs top to bottom.";
    }

    mergeBtn.disabled = files.length < 2;
    clearBtn.disabled = files.length === 0;
  }

  function addFiles(incoming) {
    hideError();
    var rejected = [];
    incoming.forEach(function (file) {
      if (file.type === "application/pdf" || /\.pdf$/i.test(file.name)) {
        files.push({ id: "f" + Date.now() + Math.random().toString(36).slice(2, 7), file: file });
      } else {
        rejected.push(file.name);
      }
    });
    if (rejected.length) {
      showError("Skipped " + rejected.length + " file" + (rejected.length > 1 ? "s" : "") + " that " + (rejected.length > 1 ? "are" : "is") + " not a PDF: " + rejected.join(", "));
    }
    render();
  }

  TB.bindDropzone(dropzone, input, addFiles);

  list.addEventListener("click", function (e) {
    var btn = e.target.closest("[data-action]");
    if (!btn) return;
    var row = btn.closest("[data-id]");
    if (!row) return;
    var id = row.getAttribute("data-id");
    var index = -1;
    for (var i = 0; i < files.length; i++) {
      if (files[i].id === id) { index = i; break; }
    }
    if (index === -1) return;

    var action = btn.getAttribute("data-action");
    if (action === "up" && index > 0) {
      var previous = files[index - 1];
      files[index - 1] = files[index];
      files[index] = previous;
    } else if (action === "down" && index < files.length - 1) {
      var next = files[index + 1];
      files[index + 1] = files[index];
      files[index] = next;
    } else if (action === "remove") {
      files.splice(index, 1);
    }
    hideError();
    result.hidden = true;
    render();
  });

  clearBtn.addEventListener("click", function () {
    files = [];
    mergedBlob = null;
    result.hidden = true;
    hideError();
    render();
  });

  mergeBtn.addEventListener("click", function () {
    if (files.length < 2) return;
    if (!window.PDFLib) {
      showError("The PDF engine did not load. Reload the page and try again.");
      return;
    }

    hideError();
    result.hidden = true;
    TB.busy(mergeBtn, true, "Merging\u2026");

    (async function () {
      try {
        var out = await PDFLib.PDFDocument.create();
        var totalPages = 0;

        for (var i = 0; i < files.length; i++) {
          var item = files[i];
          var bytes = new Uint8Array(await item.file.arrayBuffer());
          var source;
          try {
            source = await PDFLib.PDFDocument.load(bytes);
          } catch (loadError) {
            throw new Error('"' + item.file.name + '" could not be read. It may be password-protected or damaged. Remove the password in your PDF reader and try again.');
          }
          var pages = await out.copyPages(source, source.getPageIndices());
          for (var p = 0; p < pages.length; p++) {
            out.addPage(pages[p]);
            totalPages++;
          }
        }

        out.setProducer("ToolBox Central");
        out.setCreator("ToolBox Central PDF Merger");
        out.setCreationDate(new Date());
        out.setModificationDate(new Date());

        var mergedBytes = await out.save();
        mergedBlob = new Blob([mergedBytes], { type: "application/pdf" });
        mergedName = files[0].file.name.replace(/\.pdf$/i, "") + "-merged.pdf";

        resultText.textContent = totalPages + " pages combined from " + files.length + " files \u00b7 " + TB.formatBytes(mergedBlob.size);
        result.hidden = false;
        TB.download(mergedBlob, mergedName);
        TB.toast("Merged PDF downloaded");
      } catch (err) {
        showError(err && err.message ? err.message : "Something went wrong while merging. Try fewer files at a time.");
      } finally {
        TB.busy(mergeBtn, false);
      }
    })();
  });

  downloadBtn.addEventListener("click", function () {
    if (mergedBlob) TB.download(mergedBlob, mergedName);
  });

  render();
})();
