"""
Finance Tracker — ledger builder.

UPI apps (SuperMoney, PhonePe, ...) are the PRIMARY and ONLY source for the
spend ledger (Transactions/Daily/Weekly/Monthly/Categories/Excluded) — all
day-to-day spending happens through a UPI app, never directly via the bank.

The ICICI bank statement is used ONLY for the NetWorth sheet: the running
balance gives cash-on-hand, and ICICI-tagged "Investments" rows (Zerodha/
INDstocks/etc., which move via bank transfer, not UPI) give cumulative
invested capital. ICICI rows never appear in the Transactions ledger and are
never counted as burn (avoids any double-counting with the UPI feed).

Idempotent: each transaction gets a stable TxnKey; re-processing the same file
adds no duplicate rows.

Usage:
    python build_ledger.py <icici_pdf> <supermoney_pdf> [phonepe_pdf] [te_xlsx]
Run from anywhere; paths are taken as given (absolute or relative to CWD).
"""
import sys, re, os, hashlib, datetime as dt, json
import fitz
import pandas as pd

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))  # Finance Tracker/
MASTER = os.path.join(ROOT, "Finance_Master.xlsx")

MONEY = re.compile(r"^\d[\d,]*\.\d{2}$")
ICICI_DATE = re.compile(r"^\d{2}\.\d{2}\.\d{4}$")

# ------------------------------------------------------------------ categories
# (merchant/remark keyword -> category). First match wins, evaluated in order.
INVESTMENT_KW = ["zerodha", "iccl", "indstocks", "indmoney", "groww", "eba",
                 "gullak", "smallcase", "icicidirect", "icici direct", "nextbillion",
                 "mirae", "sip", "mutual"]
TRANSFER_KW   = ["varun choudhary", "bhawna choudhary", "varun", "bhawna"]
INCOME_KW     = ["visage lines", "visage", "salary", "stipend", "rfnd", "refund"]
FOOD_KW       = ["zomato", "swiggy", "blue tokai", "cafe", "tropical", "hunger cycle",
                 "rasaananda", "dhaba", "bakery", "bakers", "fuel zone", "charm cuisine",
                 "shuddh desi", "tuck shop", "restaurant", "food", "eat", "kitchen",
                 "chai", "coffee", "cofee", "district", "dominos", "kfc", "mcdonald",
                 "pizza", "eternal limited", "eazydiner", "subko", "burgrill",
                 "snacks", "wines", "brewery", "bar "]
GROCERY_KW    = ["blinkit", "zepto", "instamart", "bigbasket", "grocery", "mart",
                 "nimity", "pawan enterprises", "store", "kirana", "dmart"]
CAMPUS_KW     = ["ashoka", "nimity stuff", "pawan enterprises", "stationery", "xerox",
                 "print", "laundry"]
TRANSPORT_KW  = ["uber", "ola", "rapido", "yatra", "easy trip", "easemytrip", "irctc",
                 "redbus", "makemytrip", "petrol", "fuel", "metro", "cab", "travel",
                 "indigo", "flight", "railway", "airbnb", "transport dept"]
CASH_KW       = ["atm", "cash withdrawal", "cash@pos"]

# ------------------------------------------------------------------ manual exclusions
# Date ranges (inclusive) of transactions to drop from burn entirely, e.g. a
# reimbursed work trip. Add (start_date, end_date, reason) tuples as needed.
EXCLUDE_DATE_RANGES = [
    (dt.date(2026, 6, 6), dt.date(2026, 6, 8), "Reimbursed work travel (per user)"),
]

def apply_manual_exclusions(rows):
    for r in rows:
        d = r["Date"]
        if not isinstance(d, dt.date) or isinstance(d, dt.datetime):
            d = pd.to_datetime(d).date()
        for start, end, reason in EXCLUDE_DATE_RANGES:
            if start <= d <= end and r["IncludedInBurn"] == "Y":
                r["IncludedInBurn"] = "N"
                r["ExclusionReason"] = reason
                break
    return rows

def categorize(text):
    t = text.lower()
    def has(kws): return any(k in t for k in kws)
    if has(INVESTMENT_KW):            return "Investments", False, "Investment outflow"
    if has(TRANSFER_KW):              return "Transfers", False, "Internal family transfer"
    if has(INCOME_KW):                return "Income", False, "Income / inbound"
    if has(CASH_KW):                  return "Cash Withdrawal", True, ""
    if has(GROCERY_KW):               return "Groceries", True, ""
    if has(FOOD_KW):                  return "Food & Dining", True, ""
    if has(TRANSPORT_KW):             return "Transport/Travel", True, ""
    if has(CAMPUS_KW):                return "Campus", True, ""
    return "Misc", True, ""

def txnkey(*parts):
    return hashlib.md5("|".join(str(p) for p in parts).encode()).hexdigest()[:12]

# --------------------------------------------------------------------- parsers
def parse_icici(path):
    """Parse the ICICI bank statement. Used ONLY for NetWorth (cash balance +
    invested capital) — these rows are never added to the Transactions ledger."""
    doc = fitz.open(path)
    tokens = []
    for pg in doc:
        for ln in pg.get_text().splitlines():
            s = ln.strip()
            if s:
                tokens.append(s)
    rows = []
    i, n = 0, len(tokens)
    while i < n:
        # record start: an integer S.No immediately followed by an ICICI date
        if tokens[i].isdigit() and i + 1 < n and ICICI_DATE.match(tokens[i+1]):
            sno = tokens[i]; date = tokens[i+1]
            j = i + 2
            remark, monies = [], []
            while j < n:
                tk = tokens[j]
                if MONEY.match(tk):
                    monies.append(tk)
                    if len(monies) == 2:    # amount, balance -> record complete
                        j += 1; break
                elif tokens[j].isdigit() and j + 1 < n and ICICI_DATE.match(tokens[j+1]):
                    break                   # next record began (defensive)
                else:
                    remark.append(tk)
                j += 1
            if len(monies) == 2:
                amount = float(monies[0].replace(",", ""))
                balance = float(monies[1].replace(",", ""))
                rows.append({"sno": int(sno), "date": date,
                             "remark": " ".join(remark), "amount": amount,
                             "balance": balance})
            i = j
        else:
            i += 1
    # direction via running-balance delta
    out = []
    prev = None
    for r in rows:
        if prev is None:
            # first row: infer from keyword (refund/credit) else assume Debit
            direction = "Credit" if any(k in r["remark"].lower()
                        for k in ["rfnd", "refund", "neft", "deposit", "cms"]) else "Debit"
        else:
            direction = "Credit" if r["balance"] > prev else "Debit"
        prev = r["balance"]
        d = dt.datetime.strptime(r["date"], "%d.%m.%Y").date()
        cat, inburn, excl = categorize(r["remark"])
        if direction == "Credit":
            inburn, excl = False, excl or "Inbound (not spend)"
        out.append({
            "Date": d, "Source": "ICICI", "RawRemark": r["remark"],
            "Merchant": clean_icici_merchant(r["remark"]),
            "Direction": direction, "Amount": r["amount"], "Balance": r["balance"],
            "Category": cat,
            "IncludedInBurn": "Y" if inburn else "N",
            "ExclusionReason": "" if inburn else excl,
            "TxnKey": txnkey("ICICI", d, r["amount"], r["balance"], r["sno"]),
        })
    return out

def clean_icici_merchant(remark):
    # UPI/<merchant>/<vpa>/... -> merchant; NEFT-...-<NAME>-... -> name-ish
    parts = remark.split("/")
    if parts[0].upper().startswith("UPI") and len(parts) > 1:
        return parts[1].strip()
    return remark.split()[0] if remark else ""

MONTHS = {m: i for i, m in enumerate(
    ["January","February","March","April","May","June","July","August",
     "September","October","November","December"], 1)}

def parse_supermoney(path):
    """Parse a SuperMoney UPI Transaction History PDF. This (and other UPI app
    exports) form the PRIMARY spend ledger."""
    doc = fitz.open(path)
    tokens = []
    for pg in doc:
        for ln in pg.get_text().splitlines():
            s = ln.strip()
            if s:
                tokens.append(s)
    # find rows: <Name> <ICICI ...> <±amount> <D Month YYYY> SUCCESS
    out = []
    i, n = 0, len(tokens)
    amt_re = re.compile(r"^[+-]\d[\d,]*\.\d{2}$")
    date_re = re.compile(r"^(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})$")
    from collections import Counter
    seen = Counter()
    while i < n:
        if i + 4 < n and tokens[i+1].startswith("ICICI") and amt_re.match(tokens[i+2]) \
           and date_re.match(tokens[i+3]) and tokens[i+4].upper() == "SUCCESS":
            name = tokens[i]
            amt = float(tokens[i+2].replace(",", ""))
            dm = date_re.match(tokens[i+3])
            d = dt.date(int(dm.group(3)), MONTHS[dm.group(2).capitalize()], int(dm.group(1)))
            direction = "Credit" if amt > 0 else "Debit"
            is_lite = name.strip().lower() == "upi lite"
            cat, inburn, excl = categorize(name)
            if direction == "Credit":
                inburn, excl = False, "Inbound (not spend)"
            if is_lite:
                inburn, cat, excl = False, "UPI Lite (top-up)", "UPI Lite wallet top-up — not spend itself"
            dupkey = (d, amt, name)
            idx = seen[dupkey]
            seen[dupkey] += 1
            out.append({
                "Date": d, "Source": "SuperMoney", "RawRemark": name,
                "Merchant": name, "Direction": direction, "Amount": abs(amt),
                "Category": cat,
                "IncludedInBurn": "Y" if inburn else "N",
                "ExclusionReason": "" if inburn else excl,
                "TxnKey": txnkey("SM", d, amt, name, idx),
            })
            i += 5
        else:
            i += 1
    return out

# ------------------------------------------------------------------ aggregation
def build_networth(icici_txns):
    """Cash balance (latest ICICI running balance) + cumulative invested capital
    (net signed flow into Investment-category ICICI rows). Cost-basis proxy, not
    live portfolio value."""
    if not icici_txns:
        return pd.DataFrame(columns=["Date", "CashBalance", "CumInvestedCapital", "NetWorth"])
    icici = pd.DataFrame(icici_txns).sort_values("Date").reset_index(drop=True)
    icici["Date"] = pd.to_datetime(icici["Date"])

    inv = icici[icici.Category == "Investments"].copy().sort_values("Date")
    inv["SignedFlow"] = inv.apply(
        lambda r: r["Amount"] if r["Direction"] == "Debit" else -r["Amount"], axis=1)
    inv["CumInvested"] = inv["SignedFlow"].cumsum()

    bal_by_day = icici.groupby(icici["Date"].dt.date).Balance.last()
    inv_cum_by_day = inv.groupby(inv["Date"].dt.date).CumInvested.last()

    nw_rows = []
    last_bal, last_inv = None, 0.0
    for day in sorted(bal_by_day.index):
        last_bal = bal_by_day.loc[day]
        if day in inv_cum_by_day.index:
            last_inv = inv_cum_by_day.loc[day]
        nw_rows.append({"Date": day, "CashBalance": last_bal,
                        "CumInvestedCapital": last_inv,
                        "NetWorth": last_bal + last_inv})
    return pd.DataFrame(nw_rows)

def build_workbook(txns, networth):
    df = pd.DataFrame(txns).sort_values("Date").reset_index(drop=True)
    df["Date"] = pd.to_datetime(df["Date"])

    burn = df[(df.IncludedInBurn == "Y") & (df.Direction == "Debit")].copy()

    # Daily
    daily = burn.groupby(df["Date"].dt.date).agg(
        OperatingSpend=("Amount", "sum"), Txns=("Amount", "size")).reset_index()
    daily.rename(columns={"Date": "Day"}, inplace=True)
    daily["VsTarget"] = daily["OperatingSpend"].apply(
        lambda x: "OVER" if x > 600 else ("under" if x < 550 else "on-target"))

    # Weekly (ISO)
    burn["ISOWeek"] = burn["Date"].dt.strftime("%G-W%V")
    weekly = burn.groupby("ISOWeek").agg(
        OperatingSpend=("Amount", "sum"), Txns=("Amount", "size"),
        Days=("Date", lambda s: s.dt.date.nunique())).reset_index()
    weekly["DailyAvg"] = (weekly.OperatingSpend / weekly.Days).round(0)
    weekly["TopCategory"] = weekly["ISOWeek"].map(
        lambda w: burn[burn.ISOWeek == w].groupby("Category").Amount.sum().idxmax()
        if not burn[burn.ISOWeek == w].empty else "")

    # Monthly
    df["Month"] = df["Date"].dt.strftime("%Y-%m")
    burn["Month"] = burn["Date"].dt.strftime("%Y-%m")
    income = df[df.Category == "Income"].groupby("Month").Amount.sum()
    monthly = burn.groupby("Month").agg(OperatingSpend=("Amount", "sum"),
                                        Txns=("Amount", "size")).reset_index()
    monthly["Income"] = monthly["Month"].map(income).fillna(0)
    monthly["NetCashFlow"] = monthly["Income"] - monthly["OperatingSpend"]

    # Categories pivot (burn only)
    cats = burn.groupby(["Category", "Month"]).agg(
        Amount=("Amount", "sum"), Count=("Amount", "size")).reset_index()
    cat_pivot = cats.pivot_table(index="Category", columns="Month",
                                 values="Amount", aggfunc="sum", fill_value=0)
    cat_pivot["TOTAL"] = cat_pivot.sum(axis=1)
    cat_pivot = cat_pivot.sort_values("TOTAL", ascending=False).reset_index()

    excluded = df[df.IncludedInBurn == "N"][
        ["Date", "Source", "Merchant", "Direction", "Amount",
         "Category", "ExclusionReason"]].copy()

    out_txns = df[["Date", "Source", "RawRemark", "Merchant", "Direction",
                   "Amount", "Category", "IncludedInBurn",
                   "ExclusionReason", "TxnKey"]].copy()
    out_txns["Date"] = out_txns["Date"].dt.date

    with pd.ExcelWriter(MASTER, engine="openpyxl") as xl:
        out_txns.to_excel(xl, sheet_name="Transactions", index=False)
        daily.to_excel(xl, sheet_name="Daily", index=False)
        weekly.to_excel(xl, sheet_name="Weekly", index=False)
        monthly.to_excel(xl, sheet_name="Monthly", index=False)
        cat_pivot.to_excel(xl, sheet_name="Categories", index=False)
        networth.to_excel(xl, sheet_name="NetWorth", index=False)
        excluded.to_excel(xl, sheet_name="Excluded", index=False)
    return df, daily, weekly, monthly, cat_pivot, networth

def export_json(df, daily, weekly, monthly, cats, nw):
    """Write dashboard_data.json for the web UI alongside Finance_Master.xlsx."""
    data_dir = os.path.join(ROOT, "dashboard", "data")
    os.makedirs(data_dir, exist_ok=True)
    out = os.path.join(data_dir, "dashboard_data.json")

    month_cols = [c for c in cats.columns if c not in ("Category", "TOTAL")]

    def _s(v, default=""):
        if v is None:
            return default
        try:
            if pd.isna(v):
                return default
        except (TypeError, ValueError):
            pass
        return str(v)

    txn_list = []
    for _, r in df.iterrows():
        d = r["Date"]
        date_str = d.strftime("%Y-%m-%d") if hasattr(d, "strftime") else str(d)[:10]
        txn_list.append({
            "date": date_str,
            "source": _s(r["Source"]),
            "rawRemark": _s(r["RawRemark"]),
            "merchant": _s(r["Merchant"]),
            "direction": _s(r["Direction"]),
            "amount": float(r["Amount"]),
            "category": _s(r["Category"]),
            "includedInBurn": _s(r["IncludedInBurn"]),
            "exclusionReason": _s(r["ExclusionReason"]),
            "txnKey": _s(r["TxnKey"]),
        })

    daily_list = []
    for _, r in daily.iterrows():
        d = r["Day"]
        day_str = d.isoformat() if hasattr(d, "isoformat") else str(d)[:10]
        daily_list.append({
            "day": day_str,
            "operatingSpend": float(r["OperatingSpend"]),
            "txns": int(r["Txns"]),
            "vsTarget": _s(r.get("VsTarget", "")),
        })

    weekly_list = []
    for _, r in weekly.iterrows():
        weekly_list.append({
            "isoWeek": _s(r["ISOWeek"]),
            "operatingSpend": float(r["OperatingSpend"]),
            "txns": int(r["Txns"]),
            "days": int(r.get("Days", 7)),
            "dailyAvg": float(r.get("DailyAvg", 0)),
            "topCategory": _s(r.get("TopCategory", "")),
        })

    monthly_list = []
    for _, r in monthly.iterrows():
        monthly_list.append({
            "month": _s(r["Month"]),
            "operatingSpend": float(r["OperatingSpend"]),
            "txns": int(r["Txns"]),
            "income": float(r.get("Income", 0) or 0),
            "netCashFlow": float(r.get("NetCashFlow", 0) or 0),
        })

    cat_list = []
    for _, r in cats.iterrows():
        cat_list.append({
            "category": _s(r["Category"]),
            "total": float(r.get("TOTAL", 0) or 0),
            "months": {m: float(r.get(m, 0) or 0) for m in month_cols},
        })

    payload = {
        "meta": {
            "lastUpdated": dt.date.today().isoformat(),
            "totalTxns": len(txn_list),
        },
        "transactions": txn_list,
        "daily": daily_list,
        "weekly": weekly_list,
        "monthly": monthly_list,
        "categories": cat_list,
    }

    with open(out, "w", encoding="utf-8") as f:
        json.dump(payload, f, indent=2, ensure_ascii=False)
    print(f"JSON exported -> {out}")


def load_existing_keys():
    if not os.path.exists(MASTER):
        return set(), []
    try:
        ex = pd.read_excel(MASTER, "Transactions")
        ex = ex[ex["Source"] != "ICICI"]  # ICICI rows are no longer part of the ledger
        return set(ex["TxnKey"]), ex.to_dict("records")
    except Exception:
        return set(), []

def main():
    args = sys.argv[1:]
    icici = next((a for a in args if a.lower().endswith(".pdf") and "icici" in a.lower()), None)
    sm    = next((a for a in args if a.lower().endswith(".pdf") and "icici" not in a.lower()), None)

    new = []
    if sm: new += parse_supermoney(sm)

    networth = build_networth(parse_icici(icici) if icici else [])

    existing_keys, existing_rows = load_existing_keys()
    fresh = [t for t in new if t["TxnKey"] not in existing_keys]
    combined = existing_rows + fresh
    seen, merged = set(), []
    for r in combined:
        k = r["TxnKey"]
        if k in seen: continue
        seen.add(k); merged.append(r)
    for r in merged:
        d = r["Date"]
        if not isinstance(d, dt.date) or isinstance(d, dt.datetime):
            r["Date"] = pd.to_datetime(d).date()
    merged = apply_manual_exclusions(merged)

    df, daily, weekly, monthly, cats, nw = build_workbook(merged, networth)
    export_json(df, daily, weekly, monthly, cats, nw)
    print(f"Parsed new: {len(new)} | added fresh: {len(fresh)} | total ledger: {len(merged)}")
    print(f"Date range: {df['Date'].min().date()} -> {df['Date'].max().date()}")
    burn = df[(df.IncludedInBurn=='Y')&(df.Direction=='Debit')]
    print(f"Operating spend total: Rs {burn.Amount.sum():,.0f}  across {len(burn)} txns")
    miscpct = 100 * burn[burn.Category=='Misc'].Amount.sum() / burn.Amount.sum() if len(burn) else 0
    print(f"[categ] Misc share of burn: {miscpct:.0f}%")
    if not nw.empty:
        print(f"Latest cash balance: Rs {nw.iloc[-1].CashBalance:,.2f}")
        print(f"Cumulative invested: Rs {nw.iloc[-1].CumInvestedCapital:,.2f}")
        print(f"Net worth (proxy):   Rs {nw.iloc[-1].NetWorth:,.2f}")

if __name__ == "__main__":
    main()
