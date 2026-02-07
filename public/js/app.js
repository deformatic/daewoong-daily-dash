/**
 * 대시보드 앱 메인 (초기화, 메타, 필터)
 */
(function () {
  "use strict";
  var U = window.DashUtils;

  // ── 메타 정보 표시 ──────────────────────────────────
  function loadMeta() {
    U.load("data/meta.json")
      .then(function (meta) {
        var dateEl = document.getElementById("build-date");
        if (dateEl) {
          var d = new Date(meta.buildDate);
          dateEl.textContent =
            "데이터 기준: " +
            meta.referenceDate +
            " | 빌드: " +
            d.toLocaleDateString("ko-KR") +
            " " +
            d.toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit" });
        }
      })
      .catch(function () {
        /* ignore */
      });
  }

  // ── 검색 필터 ───────────────────────────────────────
  function initSearch() {
    var input = document.getElementById("search-input");
    if (!input) return;

    input.addEventListener("input", function () {
      var query = this.value.toLowerCase().trim();
      var tables = document.querySelectorAll(".data-table tbody");

      tables.forEach(function (tbody) {
        var rows = tbody.querySelectorAll("tr");
        rows.forEach(function (tr) {
          if (!query) {
            tr.style.display = "";
            return;
          }
          var text = tr.textContent.toLowerCase();
          tr.style.display = text.indexOf(query) >= 0 ? "" : "none";
        });
      });
    });
  }

  // ── 섹션 토글 ───────────────────────────────────────
  function initSectionToggle() {
    document.querySelectorAll(".section-toggle").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var target = document.getElementById(this.dataset.target);
        if (!target) return;
        var isHidden = target.classList.toggle("collapsed");
        this.querySelector(".toggle-icon").textContent = isHidden ? "+" : "−";
      });
    });
  }

  // ── 초기화 ──────────────────────────────────────────
  function init() {
    loadMeta();
    initSearch();
    initSectionToggle();

    // 타일 초기화
    if (window.SupplyRisk) window.SupplyRisk.init();
    if (window.SalesRisk) window.SalesRisk.init();
  }

  // DOM 로드 후 실행
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
