"""Generate synthetic financial datasets for FINBLACKBOX AI."""
import csv
import random
from datetime import date, timedelta
from pathlib import Path

OUT_DIR = Path(__file__).resolve().parent

REVENUE_CATS = ["SaaS Subscriptions", "Enterprise Licensing", "Consulting Services", "API Usage"]
EXPENSE_CATS = ["Cloud Infrastructure", "Payroll", "Marketing & Ads", "Software & Tools", "Office & Travel", "Legal & Compliance"]
PAYMENT_METHODS = ["Stripe", "Wire Transfer", "ACH", "Corporate Card"]
CUSTOMERS = ["Acme Corp", "Globex Inc", "Initech", "Umbrella Corp", "Stark Industries", "Wayne Enterprises", "Cyberdyne"]
VENDORS = ["AWS", "Google Cloud", "Gusto Payroll", "Meta Ads", "Figma", "Datadog", "Deloitte Legal"]


def _generate_rows(
    count: int,
    seed: int,
    pending_rev_ratio: float = 0.12,
    refund_ratio: float = 0.04,
    inject_anomalies: bool = True,
):
    rng = random.Random(seed)
    start = date.today() - timedelta(days=180)
    rows = []

    for i in range(1, count + 1):
        tx_date = start + timedelta(days=rng.randint(0, 180))
        roll = rng.random()

        if roll < 0.52:
            tx_type = "REVENUE"
            cat = rng.choice(REVENUE_CATS)
            amt = round(rng.uniform(450, 8500), 2)
            status = "PENDING" if rng.random() < pending_rev_ratio else "SETTLED"
            party = rng.choice(CUSTOMERS)
            desc = f"{cat} invoice - {party}"
        elif roll < 0.52 + refund_ratio:
            tx_type = "REFUND"
            cat = "Customer Refund"
            amt = round(rng.uniform(120, 1900), 2)
            status = "SETTLED"
            party = rng.choice(CUSTOMERS)
            desc = f"Refund issued to {party}"
        else:
            tx_type = "EXPENSE"
            cat = rng.choice(EXPENSE_CATS)
            base = 4200 if cat == "Payroll" else 950
            amt = round(rng.uniform(base * 0.4, base * 1.6), 2)
            status = "SETTLED" if rng.random() > 0.08 else "PENDING"
            party = rng.choice(VENDORS)
            desc = f"{cat} - {party}"

        if inject_anomalies and i in (15, 42, 88, 130):
            tx_type = "EXPENSE"
            cat = "Marketing & Ads" if i % 2 == 0 else "Cloud Infrastructure"
            amt = round(rng.uniform(14500, 28000), 2)
            status = "SETTLED"
            party = "Unverified Ad Agency" if i % 2 == 0 else "AWS"
            desc = f"ANOMALOUS SPIKE: {cat} emergency charge"

        rows.append(
            {
                "external_id": f"TXN-{seed}-{i:05d}",
                "date": tx_date.isoformat(),
                "description": desc,
                "category": cat,
                "amount": f"{amt:.2f}",
                "transaction_type": tx_type,
                "status": status,
                "vendor_or_customer": party,
                "payment_method": rng.choice(PAYMENT_METHODS),
            }
        )
    return rows


def _write_csv(filename: str, rows: list[dict]):
    path = OUT_DIR / filename
    fieldnames = [
        "external_id",
        "date",
        "description",
        "category",
        "amount",
        "transaction_type",
        "status",
        "vendor_or_customer",
        "payment_method",
    ]
    with open(path, "w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(rows)
    print(f"Wrote {len(rows)} rows to {path}")


def main():
    _write_csv("finblackbox_5000_transactions.csv", _generate_rows(5000, seed=101, pending_rev_ratio=0.15, refund_ratio=0.05))
    _write_csv("scenario_healthy.csv", _generate_rows(180, seed=202, pending_rev_ratio=0.05, refund_ratio=0.02, inject_anomalies=False))
    _write_csv("scenario_cashflow_problem.csv", _generate_rows(220, seed=303, pending_rev_ratio=0.48, refund_ratio=0.06, inject_anomalies=True))
    _write_csv("scenario_refund_problem.csv", _generate_rows(200, seed=404, pending_rev_ratio=0.10, refund_ratio=0.22, inject_anomalies=True))


if __name__ == "__main__":
    main()
