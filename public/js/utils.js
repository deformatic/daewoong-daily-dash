/**
 * 대시보드 공통 유틸리티
 */
window.DashUtils = (function () {
  "use strict";

  // ── 숫자 포맷 ──────────────────────────────────────
  function formatNumber(n) {
    if (n == null || isNaN(n)) return "0";
    return Number(n).toLocaleString("ko-KR");
  }

  function formatAmount(n) {
    if (n == null || isNaN(n)) return "₩0";
    var abs = Math.abs(n);
    if (abs >= 1e8) return "₩" + (n / 1e8).toFixed(1) + "억";
    if (abs >= 1e4) return "₩" + (n / 1e4).toFixed(0) + "만";
    return "₩" + formatNumber(n);
  }

  function formatPercent(n) {
    if (n == null || isNaN(n)) return "0%";
    return (n * 100).toFixed(1) + "%";
  }

  // ── 색상 ────────────────────────────────────────────
  var COLORS = {
    danger: "#ef4444",
    dangerBg: "#fef2f2",
    warning: "#f59e0b",
    warningBg: "#fffbeb",
    safe: "#10b981",
    safeBg: "#ecfdf5",
    info: "#3b82f6",
    infoBg: "#eff6ff",
    muted: "#6b7280",
    mutedBg: "#f9fafb",
    primary: "#2563eb",
    primaryDark: "#1d4ed8",
  };

  function inventoryDayColor(days) {
    if (days <= 0) return COLORS.danger;
    if (days < 10) return COLORS.danger;
    if (days < 20) return COLORS.warning;
    if (days < 30) return "#d97706";
    if (days < 60) return COLORS.info;
    return COLORS.safe;
  }

  function inventoryDayBg(days) {
    if (days <= 0) return COLORS.dangerBg;
    if (days < 10) return COLORS.dangerBg;
    if (days < 20) return COLORS.warningBg;
    if (days < 30) return "#fef9c3";
    return "transparent";
  }

  function statusBadge(status) {
    var map = {
      danger: '<span class="badge badge-danger">위험</span>',
      warning: '<span class="badge badge-warning">주의</span>',
      safe: '<span class="badge badge-safe">안정</span>',
      ahead: '<span class="badge badge-safe">초과</span>',
      behind: '<span class="badge badge-danger">부진</span>',
    };
    return map[status] || "";
  }

  // ── 데이터 로더 ─────────────────────────────────────
  function loadJSON(url) {
    return fetch(url).then(function (res) {
      if (!res.ok) throw new Error("Failed to load " + url);
      return res.json();
    });
  }

  // ── 테이블 생성 ─────────────────────────────────────
  function createTable(containerId, headers, rows, opts) {
    opts = opts || {};
    var el = document.getElementById(containerId);
    if (!el) return;

    var maxRows = opts.maxRows || 50;
    var displayed = rows.slice(0, maxRows);

    var html = '<div class="table-wrap"><table class="data-table">';
    html += "<thead><tr>";
    headers.forEach(function (h) {
      html += '<th class="' + (h.align || "") + '">' + h.label + "</th>";
    });
    html += "</tr></thead><tbody>";

    displayed.forEach(function (row, idx) {
      var rowStyle = opts.rowStyle ? opts.rowStyle(row, idx) : "";
      html += "<tr" + (rowStyle ? ' style="' + rowStyle + '"' : "") + ">";
      headers.forEach(function (h) {
        var val = h.render ? h.render(row) : row[h.key] || "";
        html +=
          '<td class="' + (h.align || "") + '">' + val + "</td>";
      });
      html += "</tr>";
    });

    html += "</tbody></table></div>";

    if (rows.length > maxRows) {
      html +=
        '<p class="text-xs text-gray-400 mt-2 text-center">외 ' +
        (rows.length - maxRows) +
        "건 더 있음</p>";
    }

    el.innerHTML = html;
  }

  // ── Scorecard ───────────────────────────────────────
  function renderScorecard(containerId, label, value, opts) {
    opts = opts || {};
    var el = document.getElementById(containerId);
    if (!el) return;

    var color = opts.color || COLORS.primary;
    el.innerHTML =
      '<div class="scorecard">' +
      '<div class="scorecard-value" style="color:' + color + '">' +
      value +
      "</div>" +
      '<div class="scorecard-label">' +
      label +
      "</div>" +
      "</div>";
  }

  // ── Progress Bar ────────────────────────────────────
  function renderProgressBar(containerId, items) {
    var el = document.getElementById(containerId);
    if (!el) return;

    var html = "";
    items.forEach(function (item) {
      var pct = Math.min(item.salesRate * 100, 100);
      var elapsed = item.monthElapsed * 100;
      var barColor = item.status === "ahead" ? COLORS.safe : COLORS.danger;

      html += '<div class="progress-item">';
      html +=
        '<div class="progress-label">' +
        '<span class="font-medium">' + item.name + '</span>' +
        '<span class="text-xs text-gray-500 ml-2">' + item.code + "</span>" +
        "</div>";
      html += '<div class="progress-bar-container">';
      html +=
        '<div class="progress-bar-fill" style="width:' +
        pct +
        "%;background:" +
        barColor +
        '"></div>';
      html +=
        '<div class="progress-marker" style="left:' +
        elapsed +
        '%"><div class="marker-line"></div><div class="marker-label">' +
        elapsed.toFixed(0) +
        "%</div></div>";
      html += "</div>";
      html += '<div class="progress-stats">';
      html +=
        "<span>실적: " +
        formatNumber(item.actual) +
        " / SF: " +
        formatNumber(item.sf || 0) +
        "</span>";
      html +=
        "<span>" + statusBadge(item.status) + " " + formatPercent(item.salesRate) + "</span>";
      html += "</div></div>";
    });

    el.innerHTML = html;
  }

  // ── 공개 API ────────────────────────────────────────
  return {
    fmt: formatNumber,
    fmtAmt: formatAmount,
    fmtPct: formatPercent,
    COLORS: COLORS,
    dayColor: inventoryDayColor,
    dayBg: inventoryDayBg,
    badge: statusBadge,
    load: loadJSON,
    table: createTable,
    scorecard: renderScorecard,
    progressBar: renderProgressBar,
  };
})();
