#!/usr/bin/env python3
"""
빌드 스크립트: ref-docs/ CSV 데이터를 대시보드용 정적 JSON으로 변환.
Usage: python build.py
"""

import json
import sys
from datetime import datetime, date
from pathlib import Path

import numpy as np
import pandas as pd

# ── 경로 ────────────────────────────────────────────────
BASE = Path(__file__).parent
REF = BASE / "ref-docs"
OUT = BASE / "public" / "data"

# ── 설정 ────────────────────────────────────────────────
REF_DATE = date(2026, 1, 16)           # 데이터 스냅샷 기준일
MONTH_DAYS = 31                        # 2026년 1월 총 일수
DAY_OF_MONTH = REF_DATE.day            # 기준일의 일(day)
EXCESS_DAYS = 180                      # 과잉 재고 기준 일수 (Tile 2-1)
EXPIRY_RISK_MONTHS = 6                 # 유효기간 리스크 기준 월 (Tile 2-2/2-3)
SF_MONTH_COL = "2026.01"               # SF 당월 컬럼명


# ═══════════════════════════════════════════════════════
#  데이터 로드
# ═══════════════════════════════════════════════════════

def _num(series):
    """시리즈를 숫자로 변환, 실패 시 0"""
    return pd.to_numeric(series, errors="coerce").fillna(0)


def load_inventory():
    """품절현황조회(실시간 판매,재고) 로드"""
    path = REF / "품절현황조회(실시간 판매,재고)_20260116_083501.csv"
    df = pd.read_csv(path, skiprows=1)
    df = df.dropna(how="all")

    num_cols = [
        "주문가능량(이동포함)", "3개월 평균출하", "전전월출하", "전월출하",
        "당월출하", "현재고", "가용재고", "품질재고", "재공",
        "이동중 재고", "회수중 재고", "보류재고", "주문가능량", "재고일수",
    ]
    for c in num_cols:
        if c in df.columns:
            df[c] = _num(df[c])

    # 자재 코드를 문자열로 (float의 .0 제거)
    df["자재"] = df["자재"].apply(_clean_code)
    return df


def _clean_code(val):
    """자재코드 정리: float의 .0 제거, nan 제거"""
    s = str(val).strip()
    if s in ("nan", "None", ""):
        return ""
    if s.endswith(".0"):
        s = s[:-2]
    return s


def load_batch():
    """배치별 창고재고 로드"""
    path = REF / "배치별 창고재고_20260116_151021.csv"
    df = pd.read_csv(path, skiprows=2)
    df = df.dropna(how="all")

    num_cols = [
        "가용", "가용재고 금액", "보류 재고", "보류재고 금액",
        "잔여일", "잔여월", "유통가능일", "유통가능월",
    ]
    for c in num_cols:
        if c in df.columns:
            df[c] = _num(df[c])

    df["자재"] = df["자재"].apply(_clean_code)
    # nan/빈 자재코드 행 제거
    df = df[df["자재"] != ""]
    return df


def load_billing():
    """청구실적현황(과거실적) raw 로드"""
    path = REF / "청구실적현황(과거실적)_2025_0101~1231_raw.csv"
    df = pd.read_csv(path)
    df = df.dropna(how="all")

    num_cols = ["매출액", "순매출", "매출수량", "순매출수량"]
    for c in num_cols:
        if c in df.columns:
            df[c] = _num(df[c])

    df["자재코드"] = df["자재코드"].apply(_clean_code)
    df["년월"] = df["년월"].astype(str).str.strip()
    # 빈 코드 제거
    df = df[df["자재코드"] != ""]
    return df


def load_sf():
    """SF (Sales Forecast) 로드"""
    path = REF / "SF (2026.01).csv"
    df = pd.read_csv(path, skiprows=3)
    df = df.dropna(how="all")

    # 코드 컬럼 정리 (float .0 제거)
    if "코드" in df.columns:
        df["코드"] = df["코드"].apply(_clean_code)
    df = df[df.get("코드", pd.Series([""])) != ""]

    # SF 수량 컬럼 숫자화
    sf_cols = ["2026.01", "2026.02", "2026.03", "2026.04", "2026.05", "2026.06"]
    for c in sf_cols:
        if c in df.columns:
            df[c] = _num(df[c])

    return df


# ═══════════════════════════════════════════════════════
#  타일 빌더 함수
# ═══════════════════════════════════════════════════════

def build_tile_1_1(inv):
    """Tile 1-1: 재고회전일 30일 미만 품목 (공급 위험)"""
    mask = (inv["전월출하"] > 0) & (inv["재고일수"] > 0) & (inv["재고일수"] < 30)
    df = inv[mask].sort_values("재고일수", ascending=True).copy()

    items = []
    for _, r in df.iterrows():
        items.append({
            "code": str(r["자재"]),
            "name": str(r["자재명"]),
            "inventoryDays": int(r["재고일수"]),
            "availableQty": int(r["주문가능량"]),
            "avg3m": int(r["3개월 평균출하"]),
            "lastMonth": int(r["전월출하"]),
            "thisMonth": int(r["당월출하"]),
        })

    return {"count": len(items), "items": items}


def build_tile_1_2(inv):
    """Tile 1-2: 재고회전일 30~60일 미만 품목"""
    mask = (inv["전월출하"] > 0) & (inv["재고일수"] >= 30) & (inv["재고일수"] < 60)
    df = inv[mask].sort_values("재고일수", ascending=True).copy()

    items = []
    for _, r in df.iterrows():
        # 매출액 대용: 전월출하 (수량 기반)
        items.append({
            "code": str(r["자재"]),
            "name": str(r["자재명"]),
            "inventoryDays": int(r["재고일수"]),
            "availableQty": int(r["주문가능량"]),
            "avg3m": int(r["3개월 평균출하"]),
            "lastMonth": int(r["전월출하"]),
            "thisMonth": int(r["당월출하"]),
        })

    return {"count": len(items), "items": items}


def build_tile_1_3(inv):
    """Tile 1-3: 매출 A품목군 (전월출하 상위 20%)"""
    active = inv[inv["전월출하"] > 0].copy()
    threshold = active["전월출하"].quantile(0.8)
    a_class = active[active["전월출하"] >= threshold].copy()

    items = []
    for _, r in a_class.iterrows():
        days = int(r["재고일수"])
        if days <= 0 or days < 30:
            status = "danger"
        elif days < 60:
            status = "warning"
        else:
            status = "safe"

        items.append({
            "code": str(r["자재"]),
            "name": str(r["자재명"]),
            "salesQty": int(r["전월출하"]),
            "inventoryDays": days,
            "availableQty": int(r["주문가능량"]),
            "avg3m": int(r["3개월 평균출하"]),
            "status": status,
        })

    return {"count": len(items), "items": items}


def build_tile_1_4(inv, sf):
    """Tile 1-4: SF 대비 당월 누적판매율"""
    month_elapsed = DAY_OF_MONTH / MONTH_DAYS

    items = []
    for _, s in sf.iterrows():
        code = str(s.get("코드", "")).strip()
        name = str(s.get("제품명", "")).strip()
        sf_qty = float(s.get(SF_MONTH_COL, 0))

        if not code or sf_qty <= 0:
            continue

        # 품절현황에서 당월출하 찾기
        match = inv[inv["자재"] == code]
        actual = float(match["당월출하"].sum()) if len(match) > 0 else 0

        sales_rate = actual / sf_qty if sf_qty > 0 else 0
        gap = sales_rate - month_elapsed

        items.append({
            "code": code,
            "name": name,
            "sf": int(sf_qty),
            "actual": int(actual),
            "salesRate": round(sales_rate, 4),
            "monthElapsed": round(month_elapsed, 4),
            "gap": round(gap, 4),
            "status": "ahead" if gap > 0 else "behind",
        })

    return {
        "referenceDate": REF_DATE.isoformat(),
        "monthElapsedRate": round(month_elapsed, 4),
        "dayOfMonth": DAY_OF_MONTH,
        "totalDays": MONTH_DAYS,
        "items": items,
    }


def build_tile_1_5_6(inv, billing):
    """Tile 1-5: 과거실적 대비 당월 누적판매율 + Tile 1-6: 과거실적 현황"""
    month_elapsed = DAY_OF_MONTH / MONTH_DAYS

    # 청구실적에서 품목별 월별 매출수량 피벗
    billing_pivot = billing.pivot_table(
        index=["자재코드", "자재코드명"],
        columns="년월",
        values="매출수량",
        aggfunc="sum",
    ).fillna(0)

    # 월 컬럼 정렬
    month_cols = sorted([c for c in billing_pivot.columns if str(c).isdigit()])

    items = []
    for (code, name), row in billing_pivot.iterrows():
        code = str(code).strip()

        # 월별 데이터
        monthly = {}
        for mc in month_cols:
            monthly[str(mc)] = int(row.get(mc, 0))

        # 직전 N개월 평균 계산 (최근 → 과거 순)
        sorted_months = sorted(month_cols, reverse=True)
        vals = [int(row.get(m, 0)) for m in sorted_months]

        avg3m = np.mean(vals[:3]) if len(vals) >= 3 else np.mean(vals)
        avg6m = np.mean(vals[:6]) if len(vals) >= 6 else np.mean(vals)
        avg12m = np.mean(vals[:12]) if len(vals) >= 12 else np.mean(vals)

        # 당월 출하 (품절현황에서)
        match = inv[inv["자재"] == code]
        this_month = float(match["당월출하"].sum()) if len(match) > 0 else 0

        # 과거 대비 판매율 (3/6/12개월)
        rate_3m = this_month / (avg3m * month_elapsed) if avg3m > 0 and month_elapsed > 0 else 0
        rate_6m = this_month / (avg6m * month_elapsed) if avg6m > 0 and month_elapsed > 0 else 0
        rate_12m = this_month / (avg12m * month_elapsed) if avg12m > 0 and month_elapsed > 0 else 0

        items.append({
            "code": code,
            "name": name,
            "monthly": monthly,
            "avg3m": round(avg3m, 1),
            "avg6m": round(avg6m, 1),
            "avg12m": round(avg12m, 1),
            "thisMonth": int(this_month),
            "salesRateVsAvg3m": round(rate_3m, 4),
            "salesRateVsAvg6m": round(rate_6m, 4),
            "salesRateVsAvg12m": round(rate_12m, 4),
        })

    return {
        "referenceDate": REF_DATE.isoformat(),
        "monthElapsedRate": round(month_elapsed, 4),
        "items": items,
    }


def build_tile_2_1(inv):
    """Tile 2-1: 재고회전일 과잉 품목"""
    mask = inv["재고일수"] > EXCESS_DAYS
    df = inv[mask].sort_values("재고일수", ascending=False).copy()

    items = []
    for _, r in df.iterrows():
        avg = float(r["3개월 평균출하"])
        avail = float(r["주문가능량"])
        months_to_deplete = avail / avg if avg > 0 else 9999

        items.append({
            "code": str(r["자재"]),
            "name": str(r["자재명"]),
            "inventoryDays": int(r["재고일수"]),
            "availableQty": int(avail),
            "avg3m": int(avg),
            "lastMonth": int(r["전월출하"]),
            "monthsToDeplete": round(months_to_deplete, 1),
        })

    return {"count": len(items), "threshold": EXCESS_DAYS, "items": items}


def build_tile_2_2(inv, batch, billing, sf):
    """Tile 2-2: 유효기간 내 소진 불가 예상 재고"""
    # 품목별 월평균 실적 (청구실적 기반)
    avg_by_item = billing.groupby("자재코드")["매출수량"].mean().to_dict()

    # 품목별 월 SF (현재월)
    sf_by_item = {}
    for _, s in sf.iterrows():
        code = str(s.get("코드", "")).strip()
        if code:
            sf_by_item[code] = float(s.get(SF_MONTH_COL, 0))

    items = []
    total_risk_amount = 0
    total_unconsumable_qty = 0

    for _, r in batch.iterrows():
        code = str(r["자재"]).strip()
        if not code or code == "nan":
            continue
        remaining_months = float(r["유통가능월"])
        qty = float(r["가용"]) + float(r["보류 재고"])
        amount = float(r["가용재고 금액"]) + float(r["보류재고 금액"])
        batch_id = str(r.get("배치", ""))

        if qty <= 0:
            continue

        # 1차 판단: 실적 기준
        monthly_avg = avg_by_item.get(code, 0)
        consumable_by_actual = monthly_avg * max(remaining_months, 0) if monthly_avg > 0 else 0
        risk_by_actual = qty > consumable_by_actual if monthly_avg > 0 else True

        # 2차 판단: SF 기준
        monthly_sf = sf_by_item.get(code, 0)
        consumable_by_sf = monthly_sf * max(remaining_months, 0) if monthly_sf > 0 else 0
        can_consume_by_sf = qty <= consumable_by_sf if monthly_sf > 0 else False

        unconsumable_qty = max(0, qty - consumable_by_actual) if risk_by_actual else 0
        unconsumable_amount = (unconsumable_qty / qty * amount) if qty > 0 and unconsumable_qty > 0 else 0

        if risk_by_actual:
            total_risk_amount += unconsumable_amount
            total_unconsumable_qty += unconsumable_qty

            items.append({
                "code": code,
                "name": str(r.get("자재 내역", "")).replace("nan", ""),
                "batch": batch_id,
                "remainingDays": int(r["잔여일"]),
                "remainingMonths": round(remaining_months, 1),
                "qty": int(qty),
                "amount": int(amount),
                "monthlyAvgActual": round(monthly_avg, 1),
                "consumableByActual": int(consumable_by_actual),
                "unconsumableQty": int(unconsumable_qty),
                "unconsumableAmount": int(unconsumable_amount),
                "canConsumeBySF": can_consume_by_sf,
            })

    return {
        "summary": {
            "totalRiskAmount": int(total_risk_amount),
            "totalUnconsumableQty": int(total_unconsumable_qty),
            "riskItemCount": len(items),
        },
        "items": sorted(items, key=lambda x: x["remainingDays"]),
    }


def build_tile_2_3(batch):
    """Tile 2-3: 유효기간 초과 임박 재고 (유통가능월 < 6개월)"""
    mask = batch["유통가능월"] < EXPIRY_RISK_MONTHS
    df = batch[mask].copy()

    # 수량/금액이 있는 것만
    df = df[(df["가용"] + df["보류 재고"]) > 0]
    df = df.sort_values("유통가능월", ascending=True)

    total_qty = 0
    total_amount = 0
    items = []

    for _, r in df.iterrows():
        qty = int(r["가용"]) + int(r["보류 재고"])
        amount = int(r["가용재고 금액"]) + int(r["보류재고 금액"])
        total_qty += qty
        total_amount += amount

        items.append({
            "code": str(r["자재"]).strip(),
            "name": str(r.get("자재 내역", "")).replace("nan", ""),
            "batch": str(r.get("배치", "")).replace("nan", ""),
            "remainingDays": int(r["잔여일"]),
            "remainingMonths": round(float(r["잔여월"]), 1),
            "distributeDays": int(r["유통가능일"]),
            "distributeMonths": round(float(r["유통가능월"]), 1),
            "qty": qty,
            "amount": amount,
            "location": str(r.get("저장 위치 내역", "")).replace("nan", ""),
        })

    return {
        "totalQty": total_qty,
        "totalAmount": total_amount,
        "count": len(items),
        "items": items,
    }


def build_tile_2_4(inv, batch):
    """Tile 2-4: 창고별 재고현황 (재고일수 30일 미만 품목의 거점 분산)"""
    # 재고일수 30일 미만 품목 코드 목록
    low_inv_codes = set(
        inv[(inv["전월출하"] > 0) & (inv["재고일수"] > 0) & (inv["재고일수"] < 30)]["자재"]
        .astype(str)
        .str.strip()
    )

    # 해당 품목의 배치별 창고재고에서 거점별 집계
    bat_filtered = batch[batch["자재"].isin(low_inv_codes)].copy()

    if len(bat_filtered) == 0:
        # 30일 미만이 없으면 전체 재고의 거점 분포
        bat_filtered = batch.copy()

    warehouse_agg = (
        bat_filtered.groupby("저장 위치 내역")
        .agg(totalQty=("가용", "sum"), totalAmount=("가용재고 금액", "sum"))
        .reset_index()
    )
    warehouse_agg = warehouse_agg[warehouse_agg["totalQty"] > 0]
    grand_total = warehouse_agg["totalQty"].sum()

    warehouses = []
    for _, r in warehouse_agg.sort_values("totalQty", ascending=False).iterrows():
        qty = int(r["totalQty"])
        warehouses.append({
            "location": str(r["저장 위치 내역"]),
            "qty": qty,
            "amount": int(r["totalAmount"]),
            "ratio": round(qty / grand_total, 4) if grand_total > 0 else 0,
        })

    return {
        "totalQty": int(grand_total),
        "targetItemCount": len(low_inv_codes),
        "warehouses": warehouses,
    }


# ═══════════════════════════════════════════════════════
#  메인
# ═══════════════════════════════════════════════════════

def save_json(data, filename):
    """JSON 파일 저장"""
    OUT.mkdir(parents=True, exist_ok=True)
    path = OUT / filename
    with open(path, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
    print(f"  ✓ {filename} ({path.stat().st_size:,} bytes)")


def main():
    print("=" * 60)
    print("대시보드 데이터 빌드 시작")
    print(f"기준일: {REF_DATE}")
    print("=" * 60)

    # 데이터 로드
    print("\n[1/3] 데이터 로드 중...")
    inv = load_inventory()
    print(f"  품절현황조회: {len(inv):,}행")

    batch = load_batch()
    print(f"  배치별 창고재고: {len(batch):,}행")

    billing = load_billing()
    print(f"  청구실적현황: {len(billing):,}행")

    sf = load_sf()
    print(f"  SF: {len(sf):,}행")

    # 타일별 JSON 생성
    print("\n[2/3] 타일별 JSON 생성 중...")

    tile_1_1 = build_tile_1_1(inv)
    save_json(tile_1_1, "inventory-under30.json")

    tile_1_2 = build_tile_1_2(inv)
    save_json(tile_1_2, "inventory-30to60.json")

    tile_1_3 = build_tile_1_3(inv)
    save_json(tile_1_3, "a-class-items.json")

    tile_1_4 = build_tile_1_4(inv, sf)
    save_json(tile_1_4, "sf-progress.json")

    tile_1_5_6 = build_tile_1_5_6(inv, billing)
    save_json(tile_1_5_6, "historical-sales.json")

    tile_2_1 = build_tile_2_1(inv)
    save_json(tile_2_1, "excess-inventory.json")

    tile_2_2 = build_tile_2_2(inv, batch, billing, sf)
    save_json(tile_2_2, "expiry-risk.json")

    tile_2_3 = build_tile_2_3(batch)
    save_json(tile_2_3, "expiry-imminent.json")

    tile_2_4 = build_tile_2_4(inv, batch)
    save_json(tile_2_4, "warehouse-dist.json")

    # 메타데이터 저장
    meta = {
        "buildDate": datetime.now().isoformat(),
        "referenceDate": REF_DATE.isoformat(),
        "dataFiles": {
            "inventory": "품절현황조회(실시간 판매,재고)_20260116_083501",
            "batch": "배치별 창고재고_20260116_151021",
            "billing": "청구실적현황(과거실적)_2025_0101~1231",
            "sf": "SF (2026.01)",
        },
        "config": {
            "excessDays": EXCESS_DAYS,
            "expiryRiskMonths": EXPIRY_RISK_MONTHS,
        },
    }
    save_json(meta, "meta.json")

    print("\n[3/3] 빌드 완료!")
    print("=" * 60)
    print(f"출력 경로: {OUT}")
    print("다음 명령으로 배포: firebase deploy")


if __name__ == "__main__":
    main()
