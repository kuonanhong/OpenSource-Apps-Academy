#!/usr/bin/env bash
# 開啟學院（不需要 Python、不需要伺服器）/ Open the academy — no Python, no server.
# 也可以直接雙擊 index.html。想讓手機在同一 Wi-Fi 打開：bash academy.sh serve
exec bash "$(cd "$(dirname "$0")" && pwd -P)/academy.sh" open ${1+"$@"}
