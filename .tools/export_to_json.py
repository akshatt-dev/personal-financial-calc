"""
Bootstrap dashboard_data.json from the existing Finance_Master.xlsx.
Run once to seed the web dashboard without reprocessing all PDFs.

Usage (from any directory):
    python ".tools/export_to_json.py"
"""
import os, json, datetime as dt
import pandas as pd

ROOT   = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MASTER = os.path.join(ROOT, "Finance_Master.xlsx")
OUT    = os.path.join(ROOT, "dashboard", "data", "dashboard_data.json")

def _s(v, default=""):
    if v is None:
        return default
    try:
        if pd.isna(v):
            return default
    except (TypeError, ValueError):
        pass
    return str(v)

def export():
    if not os.path.exists(MASTER):
        raise FileNotFoundError(f"Cannot find {MASTER}")

    os.makedirs(os.path.dirname(OUT), exist_ok=True)

    txns      = pd.read_excel(MASTER, "Transactions")
    daily     = pd.read_excel(MASTER, "Daily")
    weekly    = pd.read_excel(MASTER, "Weekly")
    monthly   = pd.read_excel(MASTER, "Monthly")
    cat_pivot = pd.read_excel(MASTER, "Categories")

    txns["Date"] = pd.to_datetime(txns["Date"]).dt.strftime("%Y-%m-%d")
    daily["Day"] = pd.to_datetime(daily["Day"]).dt.strftime("%Y-%m-%d")

    month_cols = [c for c in cat_pivot.columns if c not in ("Category", "TOTAL")]
    # Month column headers from Excel are timestamps; convert to "YYYY-MM" strings
    month_labels = []
    for m in month_cols:
        try:
            month_labels.append(pd.to_datetime(m).strftime("%Y-%m"))
        except Exception:
            month_labels.append(str(m))

    txn_list = []
    for _, r in txns.iterrows():
        txn_list.append({
            "date":           _s(r["Date"]),
            "source":         _s(r["Source"]),
            "rawRemark":      _s(r["RawRemark"]),
            "merchant":       _s(r["Merchant"]),
            "direction":      _s(r["Direction"]),
            "amount":         float(r["Amount"]),
            "category":       _s(r["Category"]),
            "includedInBurn": _s(r["IncludedInBurn"]),
            "exclusionReason":_s(r.get("ExclusionReason", "")),
            "txnKey":         _s(r["TxnKey"]),
        })

    daily_list = []
    for _, r in daily.iterrows():
        daily_list.append({
            "day":            _s(r["Day"]),
            "operatingSpend": float(r["OperatingSpend"]),
            "txns":           int(r["Txns"]),
            "vsTarget":       _s(r.get("VsTarget", "")),
        })

    weekly_list = []
    for _, r in weekly.iterrows():
        weekly_list.append({
            "isoWeek":        _s(r["ISOWeek"]),
            "operatingSpend": float(r["OperatingSpend"]),
            "txns":           int(r["Txns"]),
            "days":           int(r.get("Days", 7)),
            "dailyAvg":       float(r.get("DailyAvg", 0) or 0),
            "topCategory":    _s(r.get("TopCategory", "")),
        })

    monthly_list = []
    for _, r in monthly.iterrows():
        monthly_list.append({
            "month":          _s(r["Month"]),
            "operatingSpend": float(r["OperatingSpend"]),
            "txns":           int(r["Txns"]),
            "income":         float(r.get("Income", 0) or 0),
            "netCashFlow":    float(r.get("NetCashFlow", 0) or 0),
        })

    cat_list = []
    for _, r in cat_pivot.iterrows():
        months_map = {}
        for raw_col, label in zip(month_cols, month_labels):
            months_map[label] = float(r.get(raw_col, 0) or 0)
        cat_list.append({
            "category": _s(r["Category"]),
            "total":    float(r.get("TOTAL", 0) or 0),
            "months":   months_map,
        })

    payload = {
        "meta": {
            "lastUpdated": dt.date.today().isoformat(),
            "totalTxns":   len(txn_list),
        },
        "transactions": txn_list,
        "daily":        daily_list,
        "weekly":       weekly_list,
        "monthly":      monthly_list,
        "categories":   cat_list,
    }

    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(payload, f, indent=2, ensure_ascii=False)

    print(f"Exported {len(txn_list)} transactions -> {OUT}")

if __name__ == "__main__":
    export()
