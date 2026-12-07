/* Image Compressor — canvas re-encoding, entirely on-device. */
(function () {
  "use strict";
  var $ = TB.$;
  var dropzone = $("#dropzone");
  var input = $("#file-input");
  var qualityEl = $("#quality");
  var qualityOut = $("#quality-out");
  var maxDimEl = $("#max-dim");
  var formatEl = $("#format");
  var fileList = $("#file-list");
  var listHint = $("#list-hint");
  var compressBtn = $("#compress-btn");
  var clearBtn = $("#clear-btn");
  var errorBox = $("#error-box");
  var resultsEl = $("#results");
  var resultList = $("#result-list");
  var zipBtn = $("#zip-btn");

  var items = [];
  var objectUrls = [];
  var lastRun = [];

  function showError(message) {
    errorBox.textContent = message;
    errorBox.hidden = false;
  }
  function hideError() {
    errorBox.hidden = true;
    errorBox.textContent = "";
  }

  function extension(format) {
    return format === "image/png" ? "png" : format === "image/webp" ? "webp" : "jpg";
  }

  function renderPending() {
    fileList.innerHTML = items.map(function (item) {
      return '' +
        '<li class="file-item" data-id="' + item.id + '">' +
          '<span class="fi-badge" aria-hidden="true">IMG</span>' +
          '<span class="fi-body">' +
            '<span class="fi-name">' + TB.escapeHtml(item.file.name) + '</span>' +
            '<span class="fi-meta">' + TB.formatBytes(item.file.size) + '</span>' +
          '</span>' +
          '<span class="fi-actions">' +
            '<button class="icon-btn is-remove" type="button" data-remove="' + item.id + '" aria-label="Remove ' + TB.escapeHtml(item.file.name) + '">&#10005;</button>' +
          '</span>' +
        '</li>';
    }).join("");

    listHint.textContent = items.length
      ? items.length + " image" + (items.length === 1 ? "" : "s") + " ready \u00b7 " + TB.formatBytes(items.reduce(function (s, i) { return s + i.file.size; }, 0)) + " total"
      : "No images yet. Add one or more files to begin.";

    compressBtn.disabled = items.length === 0;
  }

  function addFiles(files) {
    hideError();
    var bad = [];
    files.forEach(function (file) {
      if (/^image\//.test(file.type) || /\.(jpe?g|png|webp|gif|bmp|avif)$/i.test(file.name)) {
        items.push({ id: "i" + Date.now() + Math.random().toString(36).slice(2, 7), file: file });
      } else {
        bad.push(file.name);
      }
    });
    if (bad.length) {
      showError("Skipped " + bad.length + " file" + (bad.length > 1 ? "s" : "") + " that " + (bad.length > 1 ? "are" : "is") + " not an image: " + bad.join(", "));
    }
    renderPending();
  }

  TB.bindDropzone(dropzone, input, addFiles);

  fileList.addEventListener("click", function (e) {
    var btn = e.target.closest("[data-remove]");
    if (!btn) return;
    var id = btn.getAttribute("data-remove");
    items = items.filter(function (item) { return item.id !== id; });
    hideError();
    renderPending();
  });

  qualityEl.addEventListener("input", function () {
    qualityOut.textContent = qualityEl.value + "%";
  });

  function decode(file) {
    if (window.createImageBitmap) {
      return createImageBitmap(file, { imageOrientation: "from-image" }).then(function (bmp) {
        return {
          img: bmp,
          width: bmp.width,
          height: bmp.height,
          cleanup: function () { if (bmp.close) bmp.close(); }
        };
      }).catch(function () {
        return decodeWithElement(file);
      });
    }
    return decodeWithElement(file);
  }

  function decodeWithElement(file) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () {
        resolve({
          img: img,
          width: img.naturalWidth,
          height: img.naturalHeight,
          cleanup: function () { URL.revokeObjectURL(url); }
        });
      };
      img.onerror = function () {
        URL.revokeObjectURL(url);
        reject(new Error("This file could not be opened as an image in your browser."));
      };
      img.src = url;
    });
  }

  function reencode(file, options) {
    return decode(file).then(function (decoded) {
      var width = decoded.width;
      var height = decoded.height;

      if (options.maxDim > 0) {
        var scale = Math.min(1, options.maxDim / Math.max(width, height));
        width = Math.max(1, Math.round(width * scale));
        height = Math.max(1, Math.round(height * scale));
      }

      var canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      var ctx = canvas.getContext("2d");
      if (options.format === "image/jpeg") {
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, width, height);
      }
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(decoded.img, 0, 0, width, height);
      decoded.cleanup();

      return new Promise(function (resolve, reject) {
        canvas.toBlob(function (blob) {
          if (!blob) {
            reject(new Error("Your browser could not encode this image in the chosen format."));
            return;
          }
          resolve({ blob: blob, width: width, height: height });
        }, options.format, options.format === "image/png" ? undefined : options.quality);
      });
    });
  }

  function clearResults() {
    lastRun.forEach(function (run) { if (run.url) URL.revokeObjectURL(run.url); });
    lastRun = [];
    resultList.innerHTML = "";
    resultsEl.hidden = true;
    zipBtn.hidden = true;
  }

  function addResultRow(item, out) {
    var saved = item.file.size - out.blob.size;
    var pct = item.file.size ? Math.round((saved / item.file.size) * 100) : 0;
    var meta = TB.formatBytes(item.file.size) + " \u2192 " + TB.formatBytes(out.blob.size);
    if (saved > 0) {
      meta += " \u00b7 " + pct + "% smaller";
    } else if (saved < 0) {
      meta += " \u00b7 " + Math.abs(pct) + "% larger \u2014 try JPEG or lower quality";
    } else {
      meta += " \u00b7 no change";
    }
    meta += " \u00b7 " + out.width + "\u00d7" + out.height;

    var outName = item.file.name.replace(/\.[^.]+$/, "") + "-compressed." + extension(formatEl.value);
    var url = URL.createObjectURL(out.blob);
    var record = { url: url, blob: out.blob, name: outName };
    lastRun.push(record);

    var li = document.createElement("li");
    li.className = "file-item";
    li.innerHTML = '' +
      '<img class="thumb" src="' + url + '" alt="">' +
      '<span class="fi-body">' +
        '<span class="fi-name">' + TB.escapeHtml(outName) + '</span>' +
        '<span class="fi-meta">' + meta + '</span>' +
      '</span>' +
      '<span class="fi-actions"><a class="btn btn-sm" href="' + url + '" download="' + TB.escapeHtml(outName) + '">Download</a></span>';
    resultList.appendChild(li);
  }

  function addErrorRow(item, message) {
    var li = document.createElement("li");
    li.className = "file-item";
    li.innerHTML = '' +
      '<span class="fi-badge" aria-hidden="true">!</span>' +
      '<span class="fi-body">' +
        '<span class="fi-name">' + TB.escapeHtml(item.file.name) + '</span>' +
        '<span class="fi-meta" style="color:var(--danger)">' + TB.escapeHtml(message) + '</span>' +
      '</span>';
    resultList.appendChild(li);
  }

  compressBtn.addEventListener("click", function () {
    if (!items.length) return;
    hideError();
    clearResults();
    resultsEl.hidden = false;
    TB.busy(compressBtn, true, "Compressing\u2026");

    var options = {
      format: formatEl.value,
      quality: Math.max(0.1, Math.min(1, parseInt(qualityEl.value, 10) / 100)),
      maxDim: parseInt(maxDimEl.value, 10) || 0
    };

    (async function () {
      var done = 0;
      for (var i = 0; i < items.length; i++) {
        var item = items[i];
        try {
          var out = await reencode(item.file, options);
          addResultRow(item, out);
          done++;
        } catch (err) {
          addErrorRow(item, err && err.message ? err.message : "Could not compress this file.");
        }
      }
      zipBtn.hidden = lastRun.length < 2;
      if (done === 0 && lastRun.length === 0) {
        showError("None of the images could be compressed. GIF and some uncommon formats are not supported by every browser.");
      } else if (done > 0) {
        TB.toast(done + " image" + (done === 1 ? "" : "s") + " compressed");
      }
      TB.busy(compressBtn, false);
    })();
  });

  zipBtn.addEventListener("click", function () {
    if (!lastRun.length) return;
    if (!window.fflate) {
      showError("The ZIP library did not load. Use the individual download buttons instead.");
      return;
    }
    (async function () {
      try {
        var entries = {};
        for (var i = 0; i < lastRun.length; i++) {
          entries[lastRun[i].name] = new Uint8Array(await lastRun[i].blob.arrayBuffer());
        }
        var zip = fflate.zipSync(entries, { level: 0 });
        TB.download(new Blob([zip], { type: "application/zip" }), "compressed-images.zip");
        TB.toast("ZIP downloaded");
      } catch (err) {
        showError("The ZIP could not be built. Download the images individually instead.");
      }
    })();
  });

  clearBtn.addEventListener("click", function () {
    items = [];
    clearResults();
    hideError();
    renderPending();
  });

  renderPending();
})();
