#!/usr/bin/env python3
"""Build the local idiom fill-in bank from the attributed Wiktionary list.

The source contains idiom spellings, Han-character counts, Wiktionary page IDs,
and source URLs only. It does not contain definitions or pinyin. Difficulty
bands are reproducible heuristics (length, then character frequency), not an
official educational classification.
"""
from __future__ import annotations

import argparse
import json
import math
import os
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SOURCE_DEFAULT = ROOT / "data" / "idioms-wiktionary.json"
OUTPUT = ROOT / "src" / "data" / "idioms-full.json"
BAND_NAMES = ("成语·入门", "成语·进阶", "成语·挑战")


def main() -> None:
    parser = argparse.ArgumentParser(description="Build the offline idiom fill-in vocabulary.")
    parser.add_argument("--source", type=Path, default=SOURCE_DEFAULT, help="Attributed Wiktionary source JSON")
    args = parser.parse_args()

    with args.source.open("r", encoding="utf-8") as handle:
        source = json.load(handle)
    if not isinstance(source, list):
        raise ValueError("Source data must be a JSON array")

    records: list[dict[str, object]] = []
    seen: set[str] = set()
    filtered_count = 0
    for row in source:
        word = str(row.get("word", "")).strip()
        count = int(row.get("character_count", 0))
        page_id = int(row.get("source_page_id", 0))
        source_url = str(row.get("source_url", ""))
        if not word or count < 2 or page_id <= 0 or not source_url.startswith("https://en.wiktionary.org/"):
            raise ValueError(f"Invalid Wiktionary row: {row!r}")
        if len(word) != count or any(not ("\u3400" <= char <= "\u9fff") for char in word):
            filtered_count += 1
            continue
        if word in seen:
            raise ValueError(f"Duplicate word: {word}")
        seen.add(word)
        records.append({"word": word, "count": count, "page_id": page_id})

    if len(source) != 12_760:
        raise ValueError(f"Unexpected category snapshot size: {len(source):,}; expected 12,760")
    if len(records) != 12_588 or filtered_count != 172:
        raise ValueError(
            f"Unexpected Han-only list: {len(records):,} retained, {filtered_count:,} filtered; "
            "expected 12,588 retained and 172 filtered"
        )

    char_counts = Counter(char for row in records for char in str(row["word"]))

    def ordering(row: dict[str, object]) -> tuple[int, float, str]:
        word = str(row["word"])
        rarity = sum(1 / math.sqrt(char_counts[char]) for char in word) / len(word)
        return (int(row["count"]), rarity, word)

    records.sort(key=ordering)
    band_size = math.ceil(len(records) / 3)
    bank = [
        [str(row["word"]), int(row["count"]), int(row["page_id"]), BAND_NAMES[min(2, index // band_size)]]
        for index, row in enumerate(records)
    ]

    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    with OUTPUT.open("w", encoding="utf-8") as handle:
        json.dump(bank, handle, ensure_ascii=False, separators=(",", ":"))
        handle.write("\n")

    print(
        f"Wrote {OUTPUT}: {len(bank):,} unique spellings; "
        f"lengths {min(row[1] for row in bank)}–{max(row[1] for row in bank)} Han characters; "
        f"{OUTPUT.stat().st_size / 1024:.1f} KiB"
    )
    print(f"Filtered {filtered_count:,} non-Han category titles from {len(source):,} candidates.")
    assert len({row[0] for row in bank}) == len(bank)
    assert all(len(row[0]) == row[1] == sum(1 for char in row[0] if "\u3400" <= char <= "\u9fff") for row in bank)
    assert all(row[3] in BAND_NAMES for row in bank)


if __name__ == "__main__":
    main()
