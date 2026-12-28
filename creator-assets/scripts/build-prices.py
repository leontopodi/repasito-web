#!/usr/bin/env python3
"""Builds data/prices.json: for every App Store country, the prices the drawn plans screen shows.

  python3 scripts/build-prices.py --plan <section-3.1-apply-plan.csv>

Two sources, both Apple's:

- Monthly and yearly come from the app's public App Store page of each country ("In-App Purchases"), as Apple
  writes them there: "CHF 74.00", "69,99 €", "¥7,200".
- The first-year price with a creator code is not on that page. It comes from --plan, the pricing tool's applied
  plan for the creator product (tools/pricing in the app repository; columns territory, currency, yearly_regular,
  first_year). It is written the way Apple writes that country's yearly price.

A country is kept only when the page's yearly price is the plan's, so every number shown is one the store
charges. Needs Python 3.10+ and `pip install pycountry`. The result is committed; the plan is not (the app
repository is private).
"""
from __future__ import annotations

import argparse
import csv
import datetime
import html
import json
import pathlib
import re
import sys
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from decimal import Decimal

import pycountry

APP_ID = "6787456464"
PAIR = re.compile(r'class="text-pair[^"]*"><span>([^<]*)</span>\s*<span>([^<]*)</span>')
NUMBER = re.compile(r"\d(?:[\d.,'\u00a0\u202f ]*\d)?")
OUT = pathlib.Path(__file__).resolve().parent.parent / "data" / "prices.json"


def alpha2(territory: str) -> str | None:
    if territory == "XKS":  # Apple's code for Kosovo
        return "XK"
    country = pycountry.countries.get(alpha_3=territory)
    return country.alpha_2 if country else None


def listed_prices(country: str) -> dict[str, str]:
    """Product name to price text, from the country's App Store page."""
    request = urllib.request.Request(f"https://apps.apple.com/{country.lower()}/app/id{APP_ID}", headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(request, timeout=40) as response:
        page = response.read().decode("utf-8", "replace")
    return {html.unescape(name).strip(): html.unescape(price).strip() for name, price in PAIR.findall(page)}


class Written:
    """How Apple writes one price: the digits' place in the text, the separators, the decimals."""

    def __init__(self, text: str):
        match = NUMBER.search(text)
        if not match:
            raise ValueError(f"no number in {text!r}")
        self.before, self.digits, self.after = text[:match.start()], match.group(), text[match.end():]
        decimal = re.search(r"([.,])(\d{2})$", self.digits)
        self.decimal_mark = decimal.group(1) if decimal else ""
        whole = self.digits[:decimal.start()] if decimal else self.digits
        marks = {char for char in whole if not char.isdigit()}
        if len(marks) > 1:
            raise ValueError(f"cannot read {text!r}")
        self.group_mark = marks.pop() if marks else ""
        self.value = Decimal(re.sub(r"\D", "", whole) + ("." + decimal.group(2) if decimal else ""))

    def write(self, value: Decimal) -> str:
        """Another amount in the same form."""
        quantized = value.quantize(Decimal("0.01") if self.decimal_mark else Decimal("1"))
        if quantized != value:
            raise ValueError(f"{value} has decimals this form does not show")
        whole, _, cents = f"{quantized:f}".partition(".")
        grouped = re.sub(r"(?<=\d)(?=(?:\d{3})+$)", self.group_mark or "", whole) if self.group_mark else whole
        return f"{self.before}{grouped}{self.decimal_mark + cents if self.decimal_mark else ''}{self.after}"


def entry(row: dict[str, str], listed: dict[str, str]) -> dict[str, str]:
    yearly = Written(listed["Pro Yearly"])
    Written(listed["Pro Monthly"])  # must be readable as a price
    plan_yearly, first_year = Decimal(row["yearly_regular"]), Decimal(row["first_year"])
    # Indonesia's page counts in thousands ("Rp 439ribu").
    scale = next((factor for factor in (1, 1000) if yearly.value * factor == plan_yearly), None)
    if scale is None:
        raise ValueError(f"the page says {listed['Pro Yearly']!r}, the plan {row['yearly_regular']} {row['currency']}")
    percent = int(((plan_yearly - first_year) / plan_yearly * 100).to_integral_value(rounding="ROUND_HALF_UP"))
    return {"currency": row["currency"], "monthly": listed["Pro Monthly"], "yearly": listed["Pro Yearly"],
            "creatorFirstYear": yearly.write(first_year / scale), "discountPercent": percent}


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("--plan", required=True, type=pathlib.Path)
    args = parser.parse_args()
    with args.plan.open(newline="") as file:
        rows = {alpha2(row["territory"]): row for row in csv.DictReader(file)}
    rows.pop(None, None)
    with ThreadPoolExecutor(8) as pool:
        pages = dict(zip(rows, pool.map(lambda country: _try(listed_prices, country), rows)))
    countries, skipped = {}, {}
    for country in sorted(rows):
        try:
            if isinstance(pages[country], Exception):
                raise pages[country]
            countries[country] = entry(rows[country], pages[country])
        except (KeyError, ValueError, OSError) as problem:
            skipped[country] = f"{type(problem).__name__}: {problem}"
    if "US" not in countries:
        print(f"The United States, the default, could not be read: {skipped.get('US')}", file=sys.stderr)
        return 1
    OUT.write_text(json.dumps({
        "note": "What the drawn plans screen shows per App Store country: prices as Apple writes them, and the rounded discount the app shows. Built by scripts/build-prices.py; do not edit by hand.",
        "read": datetime.date.today().isoformat(), "default": "US", "countries": countries}, ensure_ascii=False, indent=1) + "\n")
    print(f"{len(countries)} countries written to {OUT.name}; {len(skipped)} left out")
    for country, why in skipped.items():
        print(f"  {country}: {why}")
    return 0


def _try(function, argument):
    try:
        return function(argument)
    except Exception as problem:  # reported per country by the caller
        return problem


if __name__ == "__main__":
    sys.exit(main())
