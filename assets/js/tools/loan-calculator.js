/* Loan payment calculator with amortization schedule. Local arithmetic only. */
(function () {
  "use strict";
  var $ = TB.$;
  var amountEl = $("#amount");
  var rateEl = $("#rate");
  var termEl = $("#term");
  var unitEl = $("#term-unit");
  var extraEl = $("#extra");
  var currencyEl = $("#currency");
  var errorBox = $("#error-box");
  var monthlyEl = $("#monthly-payment");
  var formulaEl = $("#payment-formula");
  var interestEl = $("#total-interest");
  var paidEl = $("#total-paid");
  var countEl = $("#payment-count");
  var payoffEl = $("#payoff-date");
  var extraNote = $("#extra-note");
  var scheduleBody = $("#schedule-body");
  var toggleBtn = $("#toggle-schedule");
  var copyBtn = $("#copy-summary");

  var expanded = false;
  var lastResult = null;

  function showError(message) {
    errorBox.textContent = message;
    errorBox.hidden = false;
  }
  function hideError() {
    errorBox.hidden = true;
    errorBox.textContent = "";
  }

  function monthLabel(offset) {
    var d = new Date();
    d.setDate(1);
    d.setMonth(d.getMonth() + offset);
    return d.toLocaleDateString(undefined, { month: "short", year: "numeric" });
  }

  function payoffLabel(months) {
    var d = new Date();
    d.setDate(1);
    d.setMonth(d.getMonth() + months);
    return d.toLocaleDateString(undefined, { month: "short", year: "numeric" });
  }

  function calculate() {
    hideError();

    var amount = parseFloat(amountEl.value);
    var rate = parseFloat(rateEl.value);
    var term = parseFloat(termEl.value);
    var extra = parseFloat(extraEl.value);
    var currency = currencyEl.value;

    if (!isFinite(amount) || amount <= 0) { showError("Enter a loan amount greater than zero."); return; }
    if (!isFinite(rate) || rate < 0) { showError("Enter an annual interest rate of zero or more."); return; }
    if (!isFinite(term) || term <= 0) { showError("Enter a loan term greater than zero."); return; }
    if (!isFinite(extra) || extra < 0) extra = 0;

    var months = unitEl.value === "years" ? Math.round(term * 12) : Math.round(term);
    if (months < 1) { showError("The term must be at least one monthly payment."); return; }

    var monthlyRate = rate / 100 / 12;
    var basePayment = monthlyRate === 0
      ? amount / months
      : (amount * monthlyRate) / (1 - Math.pow(1 + monthlyRate, -months));

    if (!isFinite(basePayment) || basePayment <= 0) {
      showError("Those figures do not produce a valid payment. Check the amount, rate and term.");
      return;
    }

    var balance = amount;
    var totalInterest = 0;
    var totalPaid = 0;
    var schedule = [];
    var guard = months + 1200;

    while (balance > 0.005 && schedule.length < guard) {
      var interest = balance * monthlyRate;
      var principal = basePayment - interest + extra;

      if (principal <= 0) {
        showError("The payment does not cover the monthly interest. Increase the term or the extra payment.");
        return;
      }

      var paid = basePayment + extra;
      if (principal > balance) {
        principal = balance;
        paid = principal + interest;
      }

      balance = balance - principal;
      if (balance < 0.005) balance = 0;
      totalInterest += interest;
      totalPaid += paid;

      schedule.push({
        number: schedule.length + 1,
        month: monthLabel(schedule.length),
        payment: paid,
        interest: interest,
        principal: principal,
        balance: balance
      });
    }

    lastResult = {
      amount: amount,
      rate: rate,
      basePayment: basePayment,
      extra: extra,
      months: schedule.length,
      totalInterest: totalInterest,
      totalPaid: totalPaid,
      currency: currency,
      schedule: schedule
    };

    reveal(lastResult);
  }

  function reveal(result) {
    if (!result || !result.schedule) {
      monthlyEl.textContent = "\u2014";
      formulaEl.textContent = "";
      interestEl.textContent = "\u2014";
      paidEl.textContent = "\u2014";
      countEl.textContent = "\u2014";
      payoffEl.textContent = "\u2014";
      extraNote.textContent = "";
      scheduleBody.innerHTML = "";
      return;
    }

    var currency = result.currency;
    monthlyEl.textContent = TB.formatMoney(result.basePayment, currency);
    formulaEl.textContent = "Principal " + TB.formatMoney(result.amount, currency) +
      " \u00b7 " + result.rate + "% annual \u00b7 " + result.months + " payments";

    interestEl.textContent = TB.formatMoney(result.totalInterest, currency);
    paidEl.textContent = TB.formatMoney(result.totalPaid, currency);
    countEl.textContent = result.months + " payments";
    payoffEl.textContent = payoffLabel(result.months);

    if (result.extra > 0) {
      var extraTotal = result.basePayment + result.extra;
      extraNote.textContent = "Paying " + TB.formatMoney(extraTotal, currency) +
        " each month (" + TB.formatMoney(result.basePayment, currency) + " required plus " +
        TB.formatMoney(result.extra, currency) + " extra) clears the balance in " + result.months + " payments.";
    } else {
      extraNote.textContent = "No extra payment added. Try an extra 50 a month to see the effect on total interest.";
    }

    expanded = false;
    toggleBtn.textContent = "Show full schedule";
    renderSchedule(result);
  }

  function renderSchedule(result) {
    var rows = expanded ? result.schedule : result.schedule.slice(0, 12);
    scheduleBody.innerHTML = rows.map(function (row) {
      return "<tr>" +
        "<td>" + row.number + "</td>" +
        "<td>" + row.month + "</td>" +
        '<td class="num">' + TB.formatMoney(row.payment, result.currency) + "</td>" +
        '<td class="num">' + TB.formatMoney(row.interest, result.currency) + "</td>" +
        '<td class="num">' + TB.formatMoney(row.principal, result.currency) + "</td>" +
        '<td class="num">' + TB.formatMoney(row.balance, result.currency) + "</td>" +
        "</tr>";
    }).join("");

    toggleBtn.hidden = result.schedule.length <= 12;
  }

  toggleBtn.addEventListener("click", function () {
    if (!lastResult) return;
    expanded = !expanded;
    toggleBtn.textContent = expanded ? "Show first 12 payments" : "Show full schedule";
    renderSchedule(lastResult);
  });

  copyBtn.addEventListener("click", function () {
    if (!lastResult) {
      TB.toast("Enter loan details first", "error");
      return;
    }
    var r = lastResult;
    var lines = [
      "Loan summary",
      "Amount: " + TB.formatMoney(r.amount, r.currency),
      "Annual rate: " + r.rate + "%",
      "Monthly payment: " + TB.formatMoney(r.basePayment, r.currency),
      r.extra > 0 ? "Extra payment: " + TB.formatMoney(r.extra, r.currency) : null,
      "Total interest: " + TB.formatMoney(r.totalInterest, r.currency),
      "Total paid: " + TB.formatMoney(r.totalPaid, r.currency),
      "Payments: " + r.months,
      "Debt-free by: " + payoffLabel(r.months),
      "",
      "Estimated with ToolBox Central. Excludes fees, insurance and rate changes."
    ].filter(Boolean);
    TB.copy(lines.join("\n"));
  });

  var recalc = TB.debounce(calculate, 180);
  [amountEl, rateEl, termEl, extraEl].forEach(function (el) {
    el.addEventListener("input", recalc);
  });
  unitEl.addEventListener("change", calculate);
  currencyEl.addEventListener("change", calculate);

  calculate();
})();
