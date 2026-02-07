/**
 * 판매리스크 타일 (Tile 2-1 ~ 2-4)
 */
window.SalesRisk = (function () {
  "use strict";
  var U = window.DashUtils;

  // ── Tile 2-1: 과잉 재고 ────────────────────────────
  function renderTile2_1(data) {
    U.scorecard("tile-2-1-score", "과잉 재고 (" + data.threshold + "일+)", data.count + "개", {
      color: data.count > 0 ? U.COLORS.warning : U.COLORS.safe,
    });

    U.table(
      "tile-2-1-table",
      [
        { label: "품목코드", key: "code", align: "text-left" },
        { label: "품목명", key: "name", align: "text-left" },
        {
          label: "재고일수",
          align: "text-right",
          render: function (r) {
            return '<span class="font-semibold">' + U.fmt(r.inventoryDays) + "일</span>";
          },
        },
        {
          label: "주문가능량",
          align: "text-right",
          render: function (r) {
            return U.fmt(r.availableQty);
          },
        },
        {
          label: "3개월평균",
          align: "text-right",
          render: function (r) {
            return U.fmt(r.avg3m);
          },
        },
        {
          label: "소진(개월)",
          align: "text-right",
          render: function (r) {
            if (r.monthsToDeplete >= 9999) return "∞";
            return r.monthsToDeplete.toFixed(1) + "개월";
          },
        },
      ],
      data.items,
      { maxRows: 30 }
    );
  }

  // ── Tile 2-2: 유효기간 소진 불가 ──────────────────
  function renderTile2_2(data) {
    var s = data.summary;

    // 3개 스코어카드
    var scoreEl = document.getElementById("tile-2-2-scores");
    if (scoreEl) {
      scoreEl.innerHTML =
        '<div class="score-row">' +
        '<div class="mini-score"><div class="mini-value" style="color:' +
        U.COLORS.danger +
        '">' +
        U.fmtAmt(s.totalRiskAmount) +
        '</div><div class="mini-label">리스크 금액</div></div>' +
        '<div class="mini-score"><div class="mini-value" style="color:' +
        U.COLORS.warning +
        '">' +
        U.fmt(s.totalUnconsumableQty) +
        '</div><div class="mini-label">소진불가 수량</div></div>' +
        '<div class="mini-score"><div class="mini-value" style="color:' +
        U.COLORS.info +
        '">' +
        s.riskItemCount +
        '</div><div class="mini-label">리스크 품목 수</div></div>' +
        "</div>";
    }

    U.table(
      "tile-2-2-table",
      [
        { label: "품목코드", key: "code", align: "text-left" },
        { label: "품목명", key: "name", align: "text-left" },
        { label: "배치", key: "batch", align: "text-left" },
        {
          label: "잔여일",
          align: "text-right",
          render: function (r) {
            var color = r.remainingDays < 180 ? U.COLORS.danger : U.COLORS.muted;
            return '<span style="color:' + color + '">' + r.remainingDays + "일</span>";
          },
        },
        {
          label: "재고",
          align: "text-right",
          render: function (r) {
            return U.fmt(r.qty);
          },
        },
        {
          label: "소진불가",
          align: "text-right",
          render: function (r) {
            if (r.unconsumableQty <= 0) return "-";
            return '<span style="color:' + U.COLORS.danger + '">' +
              U.fmt(r.unconsumableQty) + "</span>";
          },
        },
        {
          label: "SF소진",
          align: "text-center",
          render: function (r) {
            return r.canConsumeBySF
              ? '<span class="badge badge-safe">가능</span>'
              : '<span class="badge badge-danger">불가</span>';
          },
        },
      ],
      data.items,
      { maxRows: 30 }
    );
  }

  // ── Tile 2-3: 유효기간 초과 임박 ──────────────────
  function renderTile2_3(data) {
    // 요약
    var summaryEl = document.getElementById("tile-2-3-summary");
    if (summaryEl) {
      summaryEl.innerHTML =
        '<div class="score-row">' +
        '<div class="mini-score"><div class="mini-value" style="color:' +
        U.COLORS.danger +
        '">' +
        data.count +
        '</div><div class="mini-label">임박 품목 수</div></div>' +
        '<div class="mini-score"><div class="mini-value">' +
        U.fmt(data.totalQty) +
        '</div><div class="mini-label">총 수량</div></div>' +
        '<div class="mini-score"><div class="mini-value">' +
        U.fmtAmt(data.totalAmount) +
        '</div><div class="mini-label">총 금액</div></div>' +
        "</div>";
    }

    U.table(
      "tile-2-3-table",
      [
        { label: "품목코드", key: "code", align: "text-left" },
        { label: "품목명", key: "name", align: "text-left" },
        { label: "배치", key: "batch", align: "text-left" },
        {
          label: "유통가능일",
          align: "text-right",
          render: function (r) {
            var color = r.distributeDays <= 0 ? U.COLORS.danger : U.COLORS.warning;
            return '<span style="color:' + color + ';font-weight:600">' +
              r.distributeDays + "일</span>";
          },
        },
        {
          label: "수량",
          align: "text-right",
          render: function (r) {
            return U.fmt(r.qty);
          },
        },
        {
          label: "금액",
          align: "text-right",
          render: function (r) {
            return U.fmtAmt(r.amount);
          },
        },
        { label: "창고", key: "location", align: "text-left" },
      ],
      data.items,
      {
        maxRows: 40,
        rowStyle: function (row) {
          if (row.distributeDays <= 0) return "background:" + U.COLORS.dangerBg;
          return "";
        },
      }
    );
  }

  // ── Tile 2-4: 창고별 재고현황 (Pie) ────────────────
  function renderTile2_4(data) {
    var infoEl = document.getElementById("tile-2-4-info");
    if (infoEl) {
      infoEl.innerHTML =
        '<span class="text-sm text-gray-500">재고 부족 대상: ' +
        data.targetItemCount +
        "품목 / 총 " +
        U.fmt(data.totalQty) +
        "</span>";
    }

    var chartEl = document.getElementById("tile-2-4-chart");
    if (!chartEl || !window.echarts) return;

    var chart = echarts.init(chartEl);

    var pieData = data.warehouses.map(function (w) {
      return {
        name: w.location,
        value: w.qty,
        amount: w.amount,
        ratio: w.ratio,
      };
    });

    chart.setOption({
      tooltip: {
        formatter: function (p) {
          return (
            "<strong>" + p.data.name + "</strong><br/>" +
            "수량: " + U.fmt(p.data.value) + "<br/>" +
            "금액: " + U.fmtAmt(p.data.amount) + "<br/>" +
            "비율: " + U.fmtPct(p.data.ratio)
          );
        },
      },
      legend: {
        orient: "vertical",
        right: 10,
        top: "center",
        textStyle: { fontSize: 11 },
      },
      series: [
        {
          type: "pie",
          radius: ["35%", "65%"],
          center: ["35%", "50%"],
          avoidLabelOverlap: true,
          label: {
            formatter: function (p) {
              return p.data.name.substring(0, 6) + "\n" + U.fmtPct(p.data.ratio);
            },
            fontSize: 10,
          },
          data: pieData,
        },
      ],
    });

    window.addEventListener("resize", function () { chart.resize(); });
  }

  // ── 초기화 ──────────────────────────────────────────
  function init() {
    Promise.all([
      U.load("data/excess-inventory.json"),
      U.load("data/expiry-risk.json"),
      U.load("data/expiry-imminent.json"),
      U.load("data/warehouse-dist.json"),
    ]).then(function (results) {
      renderTile2_1(results[0]);
      renderTile2_2(results[1]);
      renderTile2_3(results[2]);
      renderTile2_4(results[3]);
    }).catch(function (err) {
      console.error("판매리스크 데이터 로드 실패:", err);
    });
  }

  return { init: init };
})();
