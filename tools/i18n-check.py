# -*- coding: utf-8 -*-
"""Validate a UI translation: python3 tools/i18n-check.py <code> [<code>...]
Checks research/i18n/out/<code>.ui.json and <code>.subs.json against research/i18n/source.json:
same keys, every {placeholder} kept, non-empty strings, not left in English (heuristic). Python 3.8+."""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = json.loads((ROOT / "research/i18n/source.json").read_text(encoding="utf-8"))
PH = re.compile(r"\{[a-zA-Z]+\}")


def check(code):
    errs, warn = [], []
    out = ROOT / "research/i18n/out"
    for part in ("ui", "subs"):
        p = out / "{}.{}.json".format(code, part)
        if not p.exists():
            errs.append("missing file " + p.name)
            continue
        try:
            d = json.loads(p.read_text(encoding="utf-8"))
        except Exception as e:  # noqa: BLE001
            errs.append("{}: invalid JSON: {}".format(p.name, e))
            continue
        src = SRC[part]
        missing = [k for k in src if k not in d]
        extra = [k for k in d if k not in src]
        if missing:
            errs.append("{}: {} missing keys, e.g. {}".format(p.name, len(missing), missing[:8]))
        if extra:
            errs.append("{}: {} unknown keys, e.g. {}".format(p.name, len(extra), extra[:8]))
        same = 0
        for k, v in d.items():
            if k not in src:
                continue
            en = src[k]["en"] if part == "ui" else src[k]
            if not isinstance(v, str) or not v.strip():
                errs.append("{}: empty value for {}".format(p.name, k))
                continue
            if sorted(PH.findall(en)) != sorted(PH.findall(v)):
                errs.append("{}: placeholders differ for {}: {} vs {}".format(p.name, k, PH.findall(en), PH.findall(v)))
            if v == en and len(en) > 12 and code not in ("en",):
                same += 1
        if same > (25 if part == "ui" else 40):
            warn.append("{}: {} values identical to English — translate them (product names alone are fine)".format(p.name, same))
    return errs, warn


if __name__ == "__main__":
    bad = 0
    for c in sys.argv[1:]:
        e, w = check(c)
        print("{}: {}".format(c, "OK" if not e else "FAIL"))
        for x in e[:30]:
            print("  ✖", x)
        for x in w:
            print("  ⚠", x)
        bad += bool(e)
    sys.exit(1 if bad else 0)
