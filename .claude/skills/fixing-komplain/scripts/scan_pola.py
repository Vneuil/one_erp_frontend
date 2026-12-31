#!/usr/bin/env python3
"""Sisir pola bug berulang (lihat references/pola.md). Heuristik: baca tiap temuan sebelum dilaporkan."""
import argparse, pathlib, re, sys

ap = argparse.ArgumentParser()
ap.add_argument("root", nargs="?", default=".", help="folder MannaERP")
ap.add_argument("--pola", help="mis. P01,P04")
ap.add_argument("--max", type=int, default=15, help="temuan ditampilkan per pola")
a = ap.parse_args()
root = pathlib.Path(a.root)
fe, be = root / "one_erp_frontend", root / "one_erp_backend"
if not fe.is_dir() or not be.is_dir():
    sys.exit(f"{root.resolve()} tidak berisi one_erp_frontend dan one_erp_backend")

def load(base, subs, ext):
    return {p: p.read_text(errors="ignore") for s in subs for p in sorted((base / s).rglob(f"*{ext}"))}

tsx = load(fe, ["app", "components"], ".tsx")
go = {p: t for p, t in load(be, ["internal"], ".go").items() if not p.name.endswith("_test.go")}
line = lambda t, i: t.count("\n", 0, i) + 1
pages = {p: t for p, t in tsx.items() if p.name == "page.tsx"}
in_dirs = lambda p, *d: any(f"/{x}/" in p.as_posix() for x in d)
hit = lambda p, t, m, note="": (p, line(t, m.start()), note or t.splitlines()[line(t, m.start()) - 1].strip()[:90])

def p01():
    for p, t in tsx.items():
        for m in re.finditer(r"<select\b.*?</select>", t, re.S):
            maps = re.findall(r"([\w.?]+)\.map\(", m[0])
            if any(not re.fullmatch(r"[A-Z0-9_]+", x) and not x.startswith("Object") for x in maps):
                yield hit(p, t, m, "select berisi data: " + ", ".join(maps)[:60])

def p02():
    for p, t in tsx.items():
        if not re.search(r"setNotice|setError\b|setErrorMsg", t):
            continue
        for m in re.finditer(r"<(GlobalModal|DialogContent)\b.*?</\1>", t, re.S):
            if "onSubmit" in m[0] and not re.search(r"\{\s*!?\w*([Nn]otice|[Ee]rror)\w*(\?\.\w+)?\s*(&&|\?|===)|role=\"alert\"", m[0]):
                yield hit(p, t, m, "form di popup tanpa tempat pesan error")

def p03():
    # modul yang field NIP-nya tanpa tag column: kolom aslinya "n_ip"
    mods = {p.parts[p.parts.index("modules") + 1] for p, t in go.items()
            if "/domain/" in p.as_posix() and re.search(r"^\s*NIP\s+string\s+`gorm:\"(?![^\"]*column:)", t, re.M)}
    for p, t in go.items():
        if p.parts[p.parts.index("modules") + 1 if "modules" in p.parts else 0] not in mods:
            continue
        for m in re.finditer(r"\.(Where|Order|Pluck|Group|Select)\(\"[^\"]*\bnip\b[^\"]*\"", t):
            yield hit(p, t, m)

def p04():
    for p, t in tsx.items():
        for m in re.finditer(r"^.*(?:\?\?|\|\|)\s*12\b.*$", t, re.M):
            if re.search(r"vat|tax|ppn", m[0], re.I):
                yield hit(p, t, m)

def p05():
    for p, t in pages.items():
        m = re.search(r"Menunggu Approval|Pending Approval|pending_approval|PENDING_APPROVAL", t)
        if m and not re.search(r"ApprovalBy|ApprovalTimeline|approverNames", t):
            yield hit(p, t, m)

def p06():
    for p, t in pages.items():
        m = re.search(r"<DataTable\b", t)
        if m and in_dirs(p, "sales", "procurement", "finance", "manufacturing", "inventory") and not re.search(r"createdBy|CreatedBy", t):
            yield hit(p, t, m, "daftar tanpa kolom pembuat")

def p07():
    for p, t in pages.items():
        m = re.search(r"<DataTable\b", t)
        if m and not re.search(r"TableReportDialog|PrintPortal|window\.print|[Ee]xport|Cetak", t):
            yield hit(p, t, m, "daftar tanpa cetak/ekspor")

def p08():
    for p, t in pages.items():
        for m in re.finditer(r"const \[(\w*[Dd]ate|\w*[Tt]anggal),[^\n]*useState(?:<string>)?\(\"\"\)", t):
            if not re.search(r"due|expir|expected|required|edit|end|from|to|delivery|birth|filter|start", m[1], re.I):
                yield hit(p, t, m)

def p09():
    for p, t in tsx.items():
        for m in re.finditer(r"^.*(create|update|save|delete|submit|approve)\w*\(.*\.catch\(\(\)\s*=>\s*(\{\s*\}|null|undefined)\).*$", t, re.M | re.I):
            yield hit(p, t, m)

wanted = set(a.pola.upper().split(",")) if a.pola else None
titles = ["Dropdown tanpa pencarian", "Error tersembunyi di belakang popup", "Nama kolom SQL ditulis tangan", "Default PPN 12",
          "Approval tanpa nama", "Tanpa Dibuat Oleh", "Daftar tanpa cetak", "Tanggal dokumen kosong", "Gagal diam-diam"]
for n, (title, fn) in enumerate(zip(titles, [p01, p02, p03, p04, p05, p06, p07, p08, p09]), 1):
    pid = f"P{n:02d}"
    if wanted and pid not in wanted:
        continue
    found = list(fn())
    print(f"\n== {pid} {title}: {len(found)} temuan")
    for p, ln, note in found[: a.max]:
        print(f"  {p.relative_to(root)}:{ln}  {note}")
    if len(found) > a.max:
        print(f"  ... {len(found) - a.max} lagi (--pola {pid} --max {len(found)})")
