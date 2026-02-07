/**
 * 공급리스크 타일 (Tile 1-1 ~ 1-6)
 */
window.SupplyRisk = (function () {
  "use strict";
  var U = window.DashUtils;

  // ── Tile 1-1: 재고회전일 30일 미만 ─────────────────
  function renderTile1_1(data) {
    // Scorecard
    U.scorecard("tile-1-1-score", "재고 30일 미만 품목", data.count + "개", {
      color: data.count > 0 ? U.COLORS.danger : U.COLORS.safe,
    });

    // Table
    U.table(
      "tile-1-1-table",
      [
        { label: "품목코드", key: "code", align: "text-left" },
        { label: "품목명", key: "name", align: "text-left" },
        {
          label: "재고일수",
          align: "text-right",
          render: function (r) {
            return (
              '<span style="color:' +
              U.dayColor(r.inventoryDays) +
              ";font-weight:600\">" +
              r.inventoryDays +
              "일</span>"
            );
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
          label: "전월출하",
          align: "text-right",
          render: function (r) {
            return U.fmt(r.lastMonth);
          },
        },
        {
          label: "당월출하",
          align: "text-right",
          render: function (r) {
            return U.fmt(r.thisMonth);
          },
        },
      ],
      data.items,
      {
        rowStyle: function (row) {
          return "background:" + U.dayBg(row.inventoryDays);
        },
      }
    );
  }

  // ── Tile 1-2: 재고회전일 30~60일 (Scatter) ─────────
  function renderTile1_2(data) {
    U.scorecard("tile-1-2-score", "재고 30~60일 품목", data.count + "개", {
      color: U.COLORS.warning,
    });

    var chartEl = document.getElementById("tile-1-2-chart");
    if (!chartEl || !window.echarts) return;

    var chart = echarts.init(chartEl);
    var scatterData = data.items.map(function (d) {
      return {
        value: [d.inventoryDays, d.lastMonth],
        name: d.name,
        code: d.code,
      };
    });

    chart.setOption({
      tooltip: {
        formatter: function (p) {
          return (
            "<strong>" + p.data.name + "</strong><br/>" +
            "품목코드: " + p.data.code + "<br/>" +
            "재고일수: " + p.data.value[0] + "일<br/>" +
            "전월출하: " + U.fmt(p.data.value[1])
          );
        },
      },
      grid: { left: 60, right: 20, top: 20, bottom: 40 },
      xAxis: {
        name: "재고일수",
        nameLocation: "center",
        nameGap: 25,
        min: 30,
        max: 60,
      },
      yAxis: {
        name: "전월출하",
        nameLocation: "center",
        nameGap: 45,
        axisLabel: {
          formatter: function (v) {
            return v >= 1000 ? (v / 1000).toFixed(0) + "K" : v;
          },
        },
      },
      series: [
        {
          type: "scatter",
          data: scatterData,
          symbolSize: 8,
          itemStyle: {
            color: function (p) {
              return p.data.value[0] < 40 ? U.COLORS.warning : U.COLORS.info;
            },
          },
        },
      ],
    });

    window.addEventListener("resize", function () { chart.resize(); });
  }

  // ── Tile 1-3: 매출 A품목군 (Treemap) ───────────────
  function renderTile1_3(data) {
    U.scorecard("tile-1-3-score", "A품목군 (상위 20%)", data.count + "개", {
      color: U.COLORS.primary,
    });

    var chartEl = document.getElementById("tile-1-3-chart");
    if (!chartEl || !window.echarts) return;

    var chart = echarts.init(chartEl);
    var treemapData = data.items.map(function (d) {
      var colorMap = {
        danger: U.COLORS.danger,
        warning: U.COLORS.warning,
        safe: U.COLORS.safe,
      };
      return {
        name: d.name,
        value: d.salesQty,
        code: d.code,
        days: d.inventoryDays,
        status: d.status,
        itemStyle: { color: colorMap[d.status] || U.COLORS.muted },
      };
    });

    chart.setOption({
      tooltip: {
        formatter: function (p) {
          return (
            "<strong>" + p.data.name + "</strong><br/>" +
            "전월출하: " + U.fmt(p.data.value) + "<br/>" +
            "재고일수: " + p.data.days + "일<br/>" +
            "상태: " + U.badge(p.data.status)
          );
        },
      },
      series: [
        {
          type: "treemap",
          roam: false,
          nodeClick: false,
          breadcrumb: { show: false },
          label: {
            show: true,
            formatter: function (p) {
              return p.data.name.substring(0, 8) + "\n" + p.data.days + "일";
            },
            fontSize: 10,
            color: "#fff",
          },
          itemStyle: { borderColor: "#fff", borderWidth: 1, gapWidth: 1 },
          data: treemapData,
        },
      ],
    });

    window.addEventListener("resize", function () { chart.resize(); });
  }

  // ── Tile 1-4: SF 대비 당월 누적판매율 ──────────────
  function renderTile1_4(data) {
    if (!data.items || data.items.length === 0) {
      document.getElementById("tile-1-4-content").innerHTML =
        '<p class="text-gray-400 text-center py-8">데이터 없음</p>';
      return;
    }
    U.progressBar("tile-1-4-content", data.items);
  }

  // ── Tile 1-5: 과거실적 대비 당월 누적판매율 ────────
  function renderTile1_5(data) {
    var el = document.getElementById("tile-1-5-content");
    if (!el || !data.items || data.items.length === 0) return;

    // 탭 기반 3/6/12개월
    var tabs = [
      { key: "salesRateVsAvg3m", label: "3개월", avg: "avg3m" },
      { key: "salesRateVsAvg6m", label: "6개월", avg: "avg6m" },
      { key: "salesRateVsAvg12m", label: "12개월", avg: "avg12m" },
    ];

    var html = '<div class="tab-group">';
    tabs.forEach(function (t, i) {
      html +=
        '<button class="tab-btn' +
        (i === 0 ? " active" : "") +
        '" data-tab="tab15-' +
        t.key +
        '">' +
        t.label +
        "</button>";
    });
    html += "</div>";

    tabs.forEach(function (t, i) {
      html +=
        '<div class="tab-panel' +
        (i === 0 ? " active" : "") +
        '" id="tab15-' +
        t.key +
        '">';

      var items = data.items.map(function (d) {
        var rate = d[t.key] || 0;
        return {
          code: d.code,
          name: d.name,
          sf: Math.round(d[t.avg] || 0),
          actual: d.thisMonth,
          salesRate: rate,
          monthElapsed: data.monthElapsedRate,
          status: rate >= 1 ? "ahead" : "behind",
        };
      });

      items.forEach(function (item) {
        var pct = Math.min(item.salesRate * 100, 150);
        var elapsed = item.monthElapsed * 100;
        var barColor = item.status === "ahead" ? U.COLORS.safe : U.COLORS.danger;

        html += '<div class="progress-item">';
        html +=
          '<div class="progress-label"><span class="font-medium">' +
          item.name + '</span></div>';
        html += '<div class="progress-bar-container">';
        html +=
          '<div class="progress-bar-fill" style="width:' +
          Math.min(pct, 100) + "%;background:" + barColor + '"></div>';
        html +=
          '<div class="progress-marker" style="left:' + elapsed +
          '%"><div class="marker-line"></div></div>';
        html += "</div>";
        html += '<div class="progress-stats">';
        html +=
          "<span>당월: " + U.fmt(item.actual) +
          " / 평균: " + U.fmt(item.sf) + "</span>";
        html +=
          "<span>" + U.badge(item.status) + " " + U.fmtPct(item.salesRate) + "</span>";
        html += "</div></div>";
      });
      html += "</div>";
    });

    el.innerHTML = html;

    // 탭 이벤트
    el.querySelectorAll(".tab-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        el.querySelectorAll(".tab-btn").forEach(function (b) {
          b.classList.remove("active");
        });
        el.querySelectorAll(".tab-panel").forEach(function (p) {
          p.classList.remove("active");
        });
        btn.classList.add("active");
        document.getElementById(btn.dataset.tab).classList.add("active");
      });
    });
  }

  // ── Tile 1-6: 과거실적 현황 (Bar + Line) ──────────
  function renderTile1_6(data) {
    var chartEl = document.getElementById("tile-1-6-chart");
    if (!chartEl || !window.echarts || !data.items || data.items.length === 0) return;

    var chart = echarts.init(chartEl);

    // 드롭다운으로 품목 선택
    var selectEl = document.getElementById("tile-1-6-select");
    if (selectEl) {
      data.items.forEach(function (item, idx) {
        var opt = document.createElement("option");
        opt.value = idx;
        opt.textContent = item.name;
        selectEl.appendChild(opt);
      });
      selectEl.addEventListener("change", function () {
        updateChart(data.items[parseInt(this.value)]);
      });
    }

    function updateChart(item) {
      var months = Object.keys(item.monthly).sort();
      var values = months.map(function (m) {
        return item.monthly[m];
      });
      var labels = months.map(function (m) {
        return m.substring(4) + "월";
      });

      // 평균선 데이터
      var avg3 = new Array(values.length).fill(item.avg3m);
      var avg6 = new Array(values.length).fill(item.avg6m);
      var avg12 = new Array(values.length).fill(item.avg12m);

      chart.setOption({
        tooltip: { trigger: "axis" },
        legend: {
          data: ["월별 실적", "3개월 평균", "6개월 평균", "12개월 평균"],
          bottom: 0,
          textStyle: { fontSize: 11 },
        },
        grid: { left: 60, right: 20, top: 20, bottom: 50 },
        xAxis: { type: "category", data: labels },
        yAxis: {
          type: "value",
          axisLabel: {
            formatter: function (v) {
              return v >= 1000 ? (v / 1000).toFixed(0) + "K" : v;
            },
          },
        },
        series: [
          {
            name: "월별 실적",
            type: "bar",
            data: values,
            itemStyle: { color: U.COLORS.primary, borderRadius: [3, 3, 0, 0] },
          },
          {
            name: "3개월 평균",
            type: "line",
            data: avg3,
            lineStyle: { type: "dashed", width: 1.5 },
            itemStyle: { color: U.COLORS.danger },
            symbol: "none",
          },
          {
            name: "6개월 평균",
            type: "line",
            data: avg6,
            lineStyle: { type: "dashed", width: 1.5 },
            itemStyle: { color: U.COLORS.warning },
            symbol: "none",
          },
          {
            name: "12개월 평균",
            type: "line",
            data: avg12,
            lineStyle: { type: "dashed", width: 1.5 },
            itemStyle: { color: U.COLORS.safe },
            symbol: "none",
          },
        ],
      });
    }

    // 첫 번째 품목으로 초기화
    updateChart(data.items[0]);
    window.addEventListener("resize", function () { chart.resize(); });
  }

  // ── 초기화 ──────────────────────────────────────────
  function init() {
    Promise.all([
      U.load("data/inventory-under30.json"),
      U.load("data/inventory-30to60.json"),
      U.load("data/a-class-items.json"),
      U.load("data/sf-progress.json"),
      U.load("data/historical-sales.json"),
    ]).then(function (results) {
      renderTile1_1(results[0]);
      renderTile1_2(results[1]);
      renderTile1_3(results[2]);
      renderTile1_4(results[3]);
      renderTile1_5(results[4]);
      renderTile1_6(results[4]);
    }).catch(function (err) {
      console.error("공급리스크 데이터 로드 실패:", err);
    });
  }

  return { init: init };
})();
