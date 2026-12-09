"""Validate the reviewed identity ledger before review or transfer."""
import json
from datetime import date
from decimal import Decimal
from pathlib import Path
import re
from urllib.parse import urlsplit
import uuid

LEDGER = Path(__file__).resolve().parents[2] / "data/reference-batches/v4-day1/approved-ledger.json"


def validate(path=LEDGER):
    records = json.loads(Path(path).read_text(encoding="utf-8"))
    if len(records) != 100:
        raise ValueError("The reviewed batch must contain exactly 100 records")
    refs, barcodes, identities = set(), set(), set()
    for row in records:
        ref, barcode = row["external_ref"], row["gtin"]
        identity = (row["brand_raw"].casefold().strip(), row["official_name"].casefold().strip())
        if not ref or ref in refs or barcode in barcodes or identity in identities:
            raise ValueError(f"Duplicate or missing identity: {ref}")
        refs.add(ref)
        barcodes.add(barcode)
        identities.add(identity)
        if not re.fullmatch(r"[0-9]{14}", barcode):
            raise ValueError(f"Invalid GTIN representation: {ref}")
        if sum(int(n) * (3 if i % 2 else 1) for i, n in enumerate(barcode[::-1])) % 10:
            raise ValueError(f"Invalid check digit: {ref}")
        if Decimal(str(row["size_value"])) <= 0 or row["size_unit"] not in {"mL", "g"}:
            raise ValueError(f"Missing measured package: {ref}")
        if row["market"] is not None and not re.fullmatch(r"[A-Z]{2}", row["market"]):
            raise ValueError(f"Invalid catalogue market: {ref}")
        uuid.UUID(row["approval_evidence_id"])
        date.fromisoformat(row["last_verified_at"])
        if not row["category_raw"] or not row["partial_note"].startswith("Reference Approved"):
            raise ValueError(f"Missing approval scope: {ref}")
        domains = set()
        manufacturer = False
        for source in row["sources"]:
            url = urlsplit(source["url"])
            if url.scheme != "https" or not url.hostname:
                raise ValueError(f"Invalid source URL: {ref}")
            domains.add(url.hostname)
            date.fromisoformat(source["verified_on"])
            digest = source.get("sha256")
            if digest is not None and not re.fullmatch(r"[a-f0-9]{64}", digest):
                raise ValueError(f"Invalid evidence digest: {ref}")
            manufacturer |= source["type"] == "الشركة المصنّعة"
        if len(domains) < 2 or not manufacturer:
            raise ValueError(f"Missing manufacturer and corroborating source: {ref}")
        if any(key in row for key in ("formula_versions", "ingredients", "review_status")):
            raise ValueError(f"Formula payload is outside this batch: {ref}")
    return len(records)


if __name__ == "__main__":
    print(f"Validated {validate()} unique scoped identity references")
