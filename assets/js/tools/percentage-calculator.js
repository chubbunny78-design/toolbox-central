/* Percentage calculator — four local calculations, with the formula shown. */
(function () {
  "use strict";
  var $ = TB.$;

  function readValue(el) {
    var value = parseFloat(el.value);
    return isFinite(value) ? value : null;
  }

  function format(value) {
    if (!isFinite(value)) return "\u2014";
    var rounded = Math.round(value * 10000) / 10000;
    return rounded.toLocaleString(undefined, { maximumFractionDigits: 4 });
  }

  var p1x = $("#p1-x"), p1y = $("#p1-y"), p1out = $("#p1-out"), p1formula = $("#p1-formula");
  var p2x = $("#p2-x"), p2y = $("#p2-y"), p2out = $("#p2-out"), p2formula = $("#p2-formula");
  var p3a = $("#p3-a"), p3b = $("#p3-b"), p3out = $("#p3-out"), p3formula = $("#p3-formula"), p3dir = $("#p3-dir");
  var p4y = $("#p4-y"), p4x = $("#p4-x"), p4op = $("#p4-op"), p4out = $("#p4-out"), p4formula = $("#p4-formula");

  function calc1() {
    var x = readValue(p1x), y = readValue(p1y);
    if (x === null || y === null) {
      p1out.textContent = "\u2014";
      p1formula.textContent = "Enter both values.";
      return;
    }
    var result = (x / 100) * y;
    p1out.textContent = format(result);
    p1formula.textContent = format(x) + " \u00f7 100 \u00d7 " + format(y) + " = " + format(result);
  }

  function calc2() {
    var x = readValue(p2x), y = readValue(p2y);
    if (x === null || y === null) {
      p2out.textContent = "\u2014";
      p2formula.textContent = "Enter both values.";
      return;
    }
    if (y === 0) {
      p2out.textContent = "\u2014";
      p2formula.textContent = "The second value cannot be zero — you cannot divide by zero.";
      return;
    }
    var result = (x / y) * 100;
    p2out.textContent = format(result) + "%";
    p2formula.textContent = format(x) + " \u00f7 " + format(y) + " \u00d7 100 = " + format(result) + "%";
  }

  function calc3() {
    var a = readValue(p3a), b = readValue(p3b);
    if (a === null || b === null) {
      p3out.textContent = "\u2014";
      p3dir.textContent = "";
      p3formula.textContent = "Enter both values.";
      return;
    }
    if (a === 0) {
      p3out.textContent = "\u2014";
      p3dir.textContent = "";
      p3formula.textContent = "The starting value cannot be zero — percentage change is undefined.";
      return;
    }
    var change = ((b - a) / a) * 100;
    var sign = change > 0 ? "+" : "";
    p3out.textContent = sign + format(change) + "%";
    p3dir.textContent = change > 0 ? "increase" : change < 0 ? "decrease" : "no change";
    p3formula.textContent = "(" + format(b) + " \u2212 " + format(a) + ") \u00f7 " + format(a) + " \u00d7 100 = " + format(change) + "%";
  }

  function calc4() {
    var y = readValue(p4y), x = readValue(p4x);
    if (y === null || x === null) {
      p4out.textContent = "\u2014";
      p4formula.textContent = "Enter both values.";
      return;
    }
    var isAdd = p4op.value === "add";
    var amount = (x / 100) * y;
    var result = isAdd ? y + amount : y - amount;
    p4out.textContent = format(result);
    p4formula.textContent = isAdd
      ? format(y) + " + (" + format(x) + " \u00f7 100 \u00d7 " + format(y) + ") = " + format(result)
      : format(y) + " \u2212 (" + format(x) + " \u00f7 100 \u00d7 " + format(y) + ") = " + format(result);
  }

  [p1x, p1y].forEach(function (el) { el.addEventListener("input", calc1); });
  [p2x, p2y].forEach(function (el) { el.addEventListener("input", calc2); });
  [p3a, p3b].forEach(function (el) { el.addEventListener("input", calc3); });
  [p4x, p4y].forEach(function (el) { el.addEventListener("input", calc4); });
  p4op.addEventListener("change", calc4);

  calc1();
  calc2();
  calc3();
  calc4();
})();
