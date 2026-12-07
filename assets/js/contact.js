/* Contact page: builds a mailto message locally. No data is transmitted by this page. */
(function () {
  "use strict";
  var $ = TB.$;
  var toast = TB.toast;
  var form = $("#contact-form");
  if (!form) return;

  var nameEl = $("#name");
  var emailEl = $("#email");
  var topicEl = $("#topic");
  var messageEl = $("#message");
  var errorEl = $("#form-error");
  var resultEl = $("#contact-result");
  var copyPrefilled = $("#copy-prefilled");
  var copyMessageBtn = $("#copy-message");
  var MAILBOX = "hello@toolboxcentral.com";

  function bodyText() {
    var lines = [];
    lines.push(messageEl.value.trim());
    lines.push("");
    lines.push("—");
    lines.push("From: " + (nameEl.value.trim() || "(no name given)"));
    if (emailEl.value.trim()) lines.push("Reply to: " + emailEl.value.trim());
    lines.push("Topic: " + topicEl.value);
    lines.push("Sent from the ToolBox Central contact page");
    return lines.join("\n");
  }

  function showError(msg) {
    if (!errorEl) return;
    errorEl.textContent = msg;
    errorEl.hidden = !msg;
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    showError("");

    if (!nameEl.value.trim()) {
      showError("Please add your name.");
      nameEl.focus();
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailEl.value.trim())) {
      showError("Please add a valid email address so a reply can reach you.");
      emailEl.focus();
      return;
    }
    if (messageEl.value.trim().length < 10) {
      showError("Please write at least a sentence about what you need.");
      messageEl.focus();
      return;
    }

    var subject = "[ToolBox Central] " + topicEl.value + " — " + nameEl.value.trim();
    var href = "mailto:" + MAILBOX +
      "?subject=" + encodeURIComponent(subject) +
      "&body=" + encodeURIComponent(bodyText());

    window.location.href = href;

    if (resultEl) {
      resultEl.hidden = false;
      var text = $("#contact-result-text");
      if (text) {
        text.textContent = "Your email app should have opened with the message prepared. If nothing happened, copy the text below and send it to " + MAILBOX + ".";
      }
      resultEl.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  });

  if (copyMessageBtn) {
    copyMessageBtn.addEventListener("click", function () {
      if (!messageEl.value.trim()) {
        toast("Write your message first", "error");
        messageEl.focus();
        return;
      }
      TB.copy(bodyText());
    });
  }

  if (copyPrefilled) {
    copyPrefilled.addEventListener("click", function () {
      TB.copy(bodyText());
    });
  }
})();
