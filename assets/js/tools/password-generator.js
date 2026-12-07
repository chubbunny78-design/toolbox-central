/* Password Generator — Web Crypto randomness, nothing stored or transmitted. */
(function () {
  "use strict";
  var $ = TB.$;
  var output = $("#pw-out");
  var lengthEl = $("#length");
  var lengthOut = $("#length-out");
  var lowerEl = $("#use-lower");
  var upperEl = $("#use-upper");
  var numbersEl = $("#use-numbers");
  var symbolsEl = $("#use-symbols");
  var excludeSimilar = $("#exclude-similar");
  var noRepeat = $("#no-repeat");
  var generateBtn = $("#generate-btn");
  var copyBtn = $("#copy-btn");
  var copyBtn2 = $("#copy-btn-2");
  var errorBox = $("#error-box");
  var statEntropy = $("#stat-entropy");
  var statStrength = $("#stat-strength");
  var statPool = $("#stat-pool");
  var statLength = $("#stat-length");

  var SETS = {
    lower: "abcdefghijklmnopqrstuvwxyz",
    upper: "ABCDEFGHIJKLMNOPQRSTUVWXYZ",
    numbers: "0123456789",
    symbols: "!@#$%^&*()-_=+[]{};:,.?/|~"
  };
  var SIMILAR = /[ilI1LoO0]/g;

  function showError(message) {
    errorBox.textContent = message;
    errorBox.hidden = false;
  }
  function hideError() {
    errorBox.hidden = true;
    errorBox.textContent = "";
  }

  function randomInt(max) {
    if (max <= 0) return 0;
    var limit = Math.floor(4294967296 / max) * max;
    var buffer = new Uint32Array(1);
    var value;
    do {
      crypto.getRandomValues(buffer);
      value = buffer[0];
    } while (value >= limit);
    return value % max;
  }

  function shuffle(array) {
    for (var i = array.length - 1; i > 0; i--) {
      var j = randomInt(i + 1);
      var tmp = array[i];
      array[i] = array[j];
      array[j] = tmp;
    }
    return array;
  }

  function activeSets() {
    var sets = [];
    if (lowerEl.checked) sets.push(SETS.lower);
    if (upperEl.checked) sets.push(SETS.upper);
    if (numbersEl.checked) sets.push(SETS.numbers);
    if (symbolsEl.checked) sets.push(SETS.symbols);
    if (excludeSimilar.checked) {
      sets = sets.map(function (set) { return set.replace(SIMILAR, ""); });
    }
    return sets;
  }

  function strengthFor(bits) {
    if (bits < 45) return { label: "Weak", color: "var(--danger)" };
    if (bits < 65) return { label: "Fair", color: "var(--amber)" };
    if (bits < 90) return { label: "Strong", color: "var(--ok)" };
    if (bits < 120) return { label: "Very strong", color: "var(--ok)" };
    return { label: "Excellent", color: "var(--ok)" };
  }

  function generate() {
    hideError();
    var sets = activeSets();
    var pool = sets.join("");
    var length = parseInt(lengthEl.value, 10) || 16;

    if (!pool.length) {
      output.value = "";
      showError("Select at least one character type.");
      return;
    }
    if (noRepeat.checked && length > pool.length) {
      output.value = "";
      showError("A " + length + "-character password with no repeated characters needs at least " + length + " available characters. You have " + pool.length + ". Add character types or shorten the password.");
      return;
    }

    var chars = [];

    if (noRepeat.checked) {
      var available = pool.split("");
      for (var i = 0; i < length; i++) {
        var index = randomInt(available.length);
        chars.push(available[index]);
        available.splice(index, 1);
      }
      shuffle(chars);
    } else {
      // Guarantee at least one character from each selected set where length allows.
      if (length >= sets.length * 2) {
        sets.forEach(function (set) {
          chars.push(set.charAt(randomInt(set.length)));
        });
      }
      while (chars.length < length) {
        chars.push(pool.charAt(randomInt(pool.length)));
      }
      shuffle(chars);
    }

    output.value = chars.join("");

    var bits = length * (Math.log(pool.length) / Math.log(2));
    var strength = strengthFor(bits);
    statEntropy.innerHTML = Math.round(bits) + "<small>bits</small>";
    statStrength.textContent = strength.label;
    statStrength.style.color = strength.color;
    statPool.textContent = pool.length;
    statLength.textContent = String(length);
  }

  function copyPassword() {
    if (!output.value) {
      TB.toast("Generate a password first", "error");
      return;
    }
    TB.copy(output.value);
  }

  lengthEl.addEventListener("input", function () {
    lengthOut.textContent = lengthEl.value;
    generate();
  });

  [lowerEl, upperEl, numbersEl, symbolsEl, excludeSimilar, noRepeat].forEach(function (el) {
    el.addEventListener("change", generate);
  });

  generateBtn.addEventListener("click", generate);
  copyBtn.addEventListener("click", copyPassword);
  copyBtn2.addEventListener("click", copyPassword);

  lengthOut.textContent = lengthEl.value;
  generate();
})();
