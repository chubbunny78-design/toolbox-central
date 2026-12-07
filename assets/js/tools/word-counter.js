/* Word and character counter — all analysis happens locally as you type. */
(function () {
  "use strict";
  var $ = TB.$;
  var textEl = $("#text");
  var copyBtn = $("#copy-text");
  var pasteBtn = $("#paste-btn");
  var clearBtn = $("#clear-btn");
  var wordsEl = $("#stat-words");
  var charsEl = $("#stat-chars");
  var charsNoSpaceEl = $("#stat-chars-nospace");
  var sentencesEl = $("#stat-sentences");
  var paragraphsEl = $("#stat-paragraphs");
  var linesEl = $("#stat-lines");
  var readingEl = $("#stat-reading");
  var speakingEl = $("#stat-speaking");
  var keywordsWrap = $("#keywords-wrap");
  var keywordsBody = $("#keywords-body");

  var STOPWORDS = {};
  ("a about above after again against all am an and any are as at be because been before being below " +
    "between both but by can could did do does doing down during each few for from further had has have " +
    "having he her here hers herself him himself his how i if in into is it its itself just me more most " +
    "my myself no nor not now of off on once only or other our ours ourselves out over own same she should " +
    "so some such than that the their theirs them themselves then there these they this those through to " +
    "too under until up very was we were what when where which while who whom why will with would you your " +
    "yours yourself yourselves also may might must shall s t don didn doesn isn aren wasn weren won").split(" ")
    .forEach(function (word) { STOPWORDS[word] = true; });

  function countSentences(text) {
    if (!text) return 0;
    var cleaned = text
      .replace(/\b(Mr|Mrs|Ms|Dr|Prof|Sr|Jr|St|vs|etc|Inc|Ltd|Co|No)\./g, "$1")
      .replace(/\b(e\.g|i\.e|a\.m|p\.m)\./gi, "$1");
    var parts = cleaned.split(/[.!?\u2026]+(?=\s|$)/).filter(function (part) {
      return part.trim().length > 0;
    });
    return parts.length;
  }

  function formatMinutes(minutes) {
    if (minutes <= 0) return "0<small>min</small>";
    if (minutes < 1) return "<1<small>min</small>";
    return (Math.round(minutes * 10) / 10) + "<small>min</small>";
  }

  function analyze() {
    var value = textEl.value;
    var trimmed = value.trim();
    var words = trimmed ? trimmed.split(/\s+/) : [];

    charsEl.textContent = value.length;
    charsNoSpaceEl.textContent = value.replace(/\s/g, "").length;
    wordsEl.textContent = words.length;
    sentencesEl.textContent = countSentences(trimmed);
    paragraphsEl.textContent = trimmed ? trimmed.split(/\n\s*\n/).filter(function (p) { return p.trim(); }).length : 0;
    linesEl.textContent = value ? value.split(/\n/).length : 0;
    readingEl.innerHTML = formatMinutes(words.length / 200);
    speakingEl.innerHTML = formatMinutes(words.length / 130);

    // Keyword density
    if (!words.length) {
      keywordsWrap.hidden = true;
      keywordsBody.innerHTML = "";
      return;
    }

    var counts = {};
    words.forEach(function (raw) {
      var word = raw.toLowerCase().replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");
      if (word.length < 3 || STOPWORDS[word]) return;
      counts[word] = (counts[word] || 0) + 1;
    });

    var sorted = Object.keys(counts).map(function (word) {
      return { word: word, count: counts[word] };
    }).sort(function (a, b) {
      return b.count - a.count || a.word.localeCompare(b.word);
    }).slice(0, 8);

    if (!sorted.length) {
      keywordsWrap.hidden = true;
      keywordsBody.innerHTML = "";
      return;
    }

    keywordsBody.innerHTML = sorted.map(function (item) {
      var share = ((item.count / words.length) * 100).toFixed(1);
      return "<tr><td>" + TB.escapeHtml(item.word) + "</td><td class=\"num\">" + item.count + "</td><td class=\"num\">" + share + "%</td></tr>";
    }).join("");
    keywordsWrap.hidden = false;
  }

  var update = TB.debounce(analyze, 90);

  textEl.addEventListener("input", update);

  copyBtn.addEventListener("click", function () {
    if (!textEl.value) {
      TB.toast("There is no text to copy", "error");
      return;
    }
    TB.copy(textEl.value);
  });

  pasteBtn.addEventListener("click", function () {
    if (!navigator.clipboard || !navigator.clipboard.readText) {
      TB.toast("Use your keyboard or long-press to paste instead", "error");
      textEl.focus();
      return;
    }
    navigator.clipboard.readText().then(function (value) {
      if (!value) {
        TB.toast("The clipboard is empty");
        return;
      }
      textEl.value = value;
      analyze();
      TB.toast("Pasted from clipboard");
    }).catch(function () {
      TB.toast("Clipboard access was blocked — paste with Ctrl+V or long-press", "error");
      textEl.focus();
    });
  });

  clearBtn.addEventListener("click", function () {
    textEl.value = "";
    analyze();
    textEl.focus();
  });

  analyze();
})();
