# -*- coding: utf-8 -*-
"""
Test reproducible untuk membuktikan temuan analisis (lihat PROGRESS.md).
Jalankan:  venv/Scripts/python.exe tests_findings.py
Setiap test mencetak STATUS: OK / BUG sesuai ekspektasi temuan.
"""
import json
from converter import parse_html_to_bricks, parse_html_to_elementor
from app import app

c = app.test_client()
fails = []

def check(name, condition_ok, detail=""):
    print(f"[{'OK ' if condition_ok else 'BUG'}] {name} {('- ' + detail) if detail else ''}")
    if not condition_ok:
        fails.append(name)

# BUG #1: Bricks kosong untuk HTML fragmen (tanpa <body>)
frag = "<section><h1>Hi</h1><p>x</p></section>"
b = parse_html_to_bricks(frag)
# ekspektasi BENAR: harus > 1 node (section + heading + p). Saat ini cuma 1 (bug).
check("Bricks fragmen menghasilkan isi", len(b["nodes"]) > 1,
      f"jumlah nodes = {len(b['nodes'])} (harusnya >1)")

# Pembanding: dengan <body> eksplisit Bricks jalan
full = "<html><body>" + frag + "</body></html>"
b2 = parse_html_to_bricks(full)
check("Bricks dgn <body> jalan", len(b2["nodes"]) > 1, f"nodes = {len(b2['nodes'])}")

# BUG #2: JSON Elementor -> Bricks tidak benar-benar konversi struktur
elem = [{"elType": "widget", "widgetType": "heading", "settings": {"title": "Halo"}}]
r = c.post("/api/convert", json={"type": "json", "input": json.dumps(elem), "outputFormat": "both"})
body = r.get_json()
bricks_str = json.dumps(body.get("bricks", {}))
check("JSON->Bricks mempertahankan teks 'Halo'", "Halo" in bricks_str,
      "teks judul hilang -> JSON hanya dibungkus sbg string, bukan dikonversi")

# BUG #3: font-size non-px -> 500 error
r = c.post("/api/convert", json={"type": "html", "input": '<p style="font-size:1.5em">x</p>', "outputFormat": "elementor"})
check("font-size '1.5em' tidak crash", r.status_code == 200, f"status={r.status_code} -> {r.get_json()}")

# BUG #4: <section> dikenali sebagai section, bukan 'block'
el = parse_html_to_elementor(full)
# cari node terluar
top = el[0] if el else {}
check("<section> -> elType section", top.get("elType") == "section",
      f"elType={top.get('elType')}, widgetType={top.get('widgetType')}")

print("\n" + "="*50)
print(f"RINGKASAN: {len(fails)} temuan masih BUG: {fails}")
print("="*50)
