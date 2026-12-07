/* Image Resizer — exact dimensions or percentage, drawn and encoded locally. */
(function () {
  "use strict";
  var $ = TB.$;
  var dropzone = $("#dropzone");
  var input = $("#file-input");
  var editor = $("#editor");
  var preview = $("#preview");
  var originalInfo = $("#original-info");
  var widthEl = $("#width");
  var heightEl = $("#height");
  var lockEl = $("#lock");
  var formatEl = $("#format");
  var qualityEl = $("#quality");
  var qualityOut = $("#quality-out");
  var resizeBtn = $("#resize-btn");
  var resizeHint = $("#resize-hint");
  var errorBox = $("#error-box");

  var loaded = null; // {file, img, width, height, url, format}
  var previewUrl = null;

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

  function syncQualityState() {
    var isPng = formatEl.value === "image/png";
    qualityEl.disabled = isPng;
    qualityOut.textContent = isPng ? "n/a" : qualityEl.value + "%";
  }

  function setSize(width, height) {
    widthEl.value = Math.max(1, Math.round(width));
    heightEl.value = Math.max(1, Math.round(height));
  }

  function loadFile(file) {
    hideError();
    if (!file) return;
    if (!/^image\//.test(file.type) && !/\.(jpe?g|png|webp|gif|bmp|avif)$/i.test(file.name)) {
      showError("Please choose an image file (JPG, PNG or WebP).");
      return;
    }

    var url = URL.createObjectURL(file);
    var img = new Image();

    img.onload = function () {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      previewUrl = url;
      preview.src = url;
      preview.alt = "Preview of " + file.name;

      loaded = {
        file: file,
        img: img,
        width: img.naturalWidth,
        height: img.naturalHeight
      };

      editor.hidden = false;
      setSize(loaded.width, loaded.height);
      originalInfo.textContent = file.name + " \u00b7 " + loaded.width + "\u00d7" + loaded.height + " px \u00b7 " + TB.formatBytes(file.size);
      resizeHint.textContent = "The resized file downloads immediately. Your original stays untouched.";

      if (/png/i.test(file.type)) {
        formatEl.value = "image/png";
      } else if (/webp/i.test(file.type)) {
        formatEl.value = "image/webp";
      } else {
        formatEl.value = "image/jpeg";
      }
      syncQualityState();
    };

    img.onerror = function () {
      URL.revokeObjectURL(url);
      showError("That image could not be opened in this browser. HEIC photos from an iPhone may need exporting as JPEG first.");
    };

    img.src = url;
  }

  TB.bindDropzone(dropzone, input, function (files) {
    loadFile(files[0]);
  });

  widthEl.addEventListener("input", function () {
    if (!loaded || !lockEl.checked) return;
    var width = parseFloat(widthEl.value);
    if (!width || width < 1) return;
    heightEl.value = Math.max(1, Math.round(width * (loaded.height / loaded.width)));
  });

  heightEl.addEventListener("input", function () {
    if (!loaded || !lockEl.checked) return;
    var height = parseFloat(heightEl.value);
    if (!height || height < 1) return;
    widthEl.value = Math.max(1, Math.round(height * (loaded.width / loaded.height)));
  });

  Array.prototype.forEach.call(document.querySelectorAll("[data-scale]"), function (btn) {
    btn.addEventListener("click", function () {
      if (!loaded) return;
      var scale = parseFloat(btn.getAttribute("data-scale"));
      setSize(loaded.width * scale, loaded.height * scale);
      hideError();
    });
  });

  Array.prototype.forEach.call(document.querySelectorAll("[data-width]"), function (btn) {
    btn.addEventListener("click", function () {
      if (!loaded) return;
      var width = parseFloat(btn.getAttribute("data-width"));
      setSize(width, width * (loaded.height / loaded.width));
      hideError();
    });
  });

  var resetBtn = document.querySelector("[data-reset]");
  if (resetBtn) {
    resetBtn.addEventListener("click", function () {
      if (!loaded) return;
      setSize(loaded.width, loaded.height);
      hideError();
    });
  }

  formatEl.addEventListener("change", syncQualityState);
  qualityEl.addEventListener("input", syncQualityState);
  syncQualityState();

  resizeBtn.addEventListener("click", function () {
    if (!loaded) return;
    hideError();

    var width = Math.round(parseFloat(widthEl.value));
    var height = Math.round(parseFloat(heightEl.value));

    if (!width || !height || width < 1 || height < 1) {
      showError("Enter a width and height of at least 1 pixel.");
      return;
    }
    if (width > 12000 || height > 12000) {
      showError("Please keep each side at or below 12000 pixels — larger canvases fail in many browsers.");
      return;
    }

    var format = formatEl.value;
    var quality = Math.max(0.1, Math.min(1, parseInt(qualityEl.value, 10) / 100));

    TB.busy(resizeBtn, true, "Resizing\u2026");

    try {
      var canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      var ctx = canvas.getContext("2d");
      if (format === "image/jpeg") {
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, width, height);
      }
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(loaded.img, 0, 0, width, height);

      canvas.toBlob(function (blob) {
        TB.busy(resizeBtn, false);
        if (!blob) {
          showError("Your browser could not encode the resized image. Try PNG or JPEG instead.");
          return;
        }

        var name = loaded.file.name.replace(/\.[^.]+$/, "") + "-" + width + "x" + height + "." + extension(format);
        TB.download(blob, name);

        var change = "";
        if (blob.size < loaded.file.size) {
          change = " \u00b7 " + TB.formatBytes(loaded.file.size) + " \u2192 " + TB.formatBytes(blob.size);
        } else {
          change = " \u00b7 " + TB.formatBytes(blob.size);
        }
        resizeHint.textContent = "Downloaded " + width + "\u00d7" + height + " px" + change + ".";
        TB.toast("Resized image downloaded");
      }, format, format === "image/png" ? undefined : quality);
    } catch (err) {
      TB.busy(resizeBtn, false);
      showError("This image is too large to resize in this browser. Try a smaller source or a desktop browser.");
    }
  });
})();
