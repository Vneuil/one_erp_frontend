#!/usr/bin/env python3
"""Buat deck before-after dari <ronde>/items.json memakai assets/template.pptx. Hanya pustaka standar."""
import argparse, html, json, pathlib, re, shutil, struct, subprocess, sys, zipfile

SKILL = pathlib.Path(__file__).resolve().parent.parent
ap = argparse.ArgumentParser()
ap.add_argument("round", help="folder berisi items.json, before/, after/")
ap.add_argument("--out", required=True)
ap.add_argument("--pdf", action="store_true")
a = ap.parse_args()
rnd = pathlib.Path(a.round)
data = json.loads((rnd / "items.json").read_text())
items = data["items"]
COLOUR = {"Selesai": "15803D", "Dijawab": "1D4ED8", "Sebagian": "B45309", "Perlu perbaikan": "B91C1C", "Saran": "B45309"}

with zipfile.ZipFile(SKILL / "assets/template.pptx") as z:
    files = {n: z.read(n) for n in z.namelist()}
slide = lambda i: files[f"ppt/slides/slide{i}.xml"].decode()
rels = lambda i: files[f"ppt/slides/_rels/slide{i}.xml.rels"].decode()
esc = lambda s: html.escape(str(s), quote=False)

def texts(x, new):
    it = iter(new)
    return re.sub(r"<a:t>[^<]*</a:t>", lambda m: f"<a:t>{esc(next(it, ''))}</a:t>", x)

def size(b):
    if b[:8] == b"\x89PNG\r\n\x1a\n":
        return struct.unpack(">II", b[16:24])
    i = 2
    while i < len(b) - 9:
        marker, length = b[i + 1], struct.unpack(">H", b[i + 2 : i + 4])[0]
        if marker in (0xC0, 0xC1, 0xC2):
            h, w = struct.unpack(">HH", b[i + 5 : i + 9])
            return w, h
        i += 2 + length
    sys.exit("gambar harus PNG atau JPEG")

slides, media = [], {}
slides.append((texts(slide(1), ["Before & After Fixing", data.get("subtitle") or f"Tindak lanjut feedback client ({len(items)} poin)",
                                f"Dicek di {data['url']}, {data['date']}"]), rels(1)))

def tables(title, header, rows):
    base = slide(2)
    trs = re.findall(r"<a:tr .*?</a:tr>", base, re.S)
    head, body = trs[0], trs[1:]
    start, end = base.index(trs[0]), base.rindex("</a:tr>") + len("</a:tr>")
    for k in range(0, len(rows), 10):
        out = []
        for i, (no, text, status) in enumerate(rows[k : k + 10]):
            r = texts(body[i % 2], [no, text, status])
            r = re.sub(r'(srgbClr val=")\w+("/></a:solidFill><a:latin(?:(?!<a:t>).)*<a:t>%s</a:t>)' % re.escape(esc(status)),
                       lambda m: m[1] + COLOUR.get(status, "B45309") + m[2], r)
            out.append(r)
        x = base[:start] + texts(head, header) + "".join(out) + base[end:]
        name = title if k == 0 else title + " (lanjutan)"
        first = re.search(r"<a:t>[^<]*</a:t>", x)
        x = x[: first.start()] + f"<a:t>{esc(name)}</a:t>" + x[first.end() :]
        last = list(re.finditer(r"<a:t>[^<]*</a:t>", x))[-1]
        slides.append((x[: last.start()] + f"<a:t>{len(slides) + 1}</a:t>" + x[last.end() :], rels(2)))

done = sum(i.get("status", "Selesai") == "Selesai" for i in items)
tables(f"Ringkasan: {done} dari {len(items)} poin selesai", ["No", data.get("column", "Permintaan client"), "Status"],
       [(i["no"], i["title"], i.get("status", "Selesai")) for i in items])

FRAME_Y, FRAME_H, IMG_W = 1179576, 2834640, 3931920
for n, item in enumerate(items):
    status = item.get("status", "Selesai")
    labels = item.get("labels", ["BEFORE (KELUHAN)", "AFTER FIXING"])
    x = texts(slide(3), [f"{item['no']}. {item['title']}", *labels, "Sebelum: " + item["was"], f"\"{item['quote']}\"" if item.get("quote") else item.get("note", ""),
                         status.upper(), item["now"], len(slides) + 1])
    r = rels(3)
    for kind, left in (("before", 502920), ("after", 4709160)):
        src = rnd / item[kind]
        if not src.is_file():
            sys.exit(f"poin {item['no']}: {src} tidak ada")
        blob = src.read_bytes()
        name = f"{n}-{kind}{src.suffix.lower()}"
        media["ppt/media/" + name] = blob
        w, h = size(blob)
        x0, y0, x1, y1 = item.get(kind + "_crop") or (0, 0, w, h)
        x0, y0, x1, y1 = max(0, x0), max(0, y0), min(w, x1), min(h, y1)
        cw, ch, maxh = x1 - x0, y1 - y0, FRAME_H - 91440
        cx, cy = IMG_W, int(IMG_W * ch / cw)
        if cy > maxh:
            cx, cy = int(maxh * cw / ch), maxh
        off = (left + (IMG_W - cx) // 2, FRAME_Y + (FRAME_H - cy) // 2)
        r = re.sub(rf'(Id="rId{kind}"[^>]*Target="\.\./media/)[^"]+', rf"\g<1>{name}", r)
        src_rect = f'<a:srcRect l="{x0 * 100000 // w}" t="{y0 * 100000 // h}" r="{(w - x1) * 100000 // w}" b="{(h - y1) * 100000 // h}"/>'

        def place(m):
            pic = re.sub(r"<a:srcRect[^>]*/>", "", m[0])
            pic = re.sub(r'(<a:blip r:embed="\w+"\s*(?:/>|>.*?</a:blip>))', lambda b: b[1] + src_rect, pic, flags=re.S)
            return re.sub(r"<a:off [^>]*/><a:ext [^>]*/>", f'<a:off x="{off[0]}" y="{off[1]}"/><a:ext cx="{cx}" cy="{cy}"/>', pic)

        x = re.sub(rf'<p:pic>(?:(?!</p:pic>).)*r:embed="rId{kind}"(?:(?!</p:pic>).)*</p:pic>', place, x, flags=re.S)
    if status != "Selesai":
        x = x.replace('cx="1371600" cy="237744"', 'cx="2011680" cy="237744"')
        i = x.index(f"<a:t>{esc(status.upper())}</a:t>")
        k = x.rindex("<p:sp>", 0, x.rindex("<p:sp>", 0, i))
        seg = re.search(r"<p:sp>.*?</p:sp>", x[k:], re.S)[0]
        x = x[:k] + re.sub(r'srgbClr val="(?!FFFFFF)\w+"', f'srgbClr val="{COLOUR.get(status, "B45309")}"', seg) + x[k + len(seg) :]
    slides.append((x, r))

if data.get("suggestions"):
    tables("Bagian lain dengan pola mirip", ["No", "Lokasi dan temuan", "Status"],
           [(s["no"], f"{s['area']}: {s['note']}", s.get("status", "Saran")) for s in data["suggestions"]])

# rakit ulang paket dengan slide baru saja
keep = {n: d for n, d in files.items() if not re.match(r"ppt/slides/|ppt/media/(?!logo)", n)}
keep.update(media)
pres, prels, ct = (keep[n].decode() for n in ("ppt/presentation.xml", "ppt/_rels/presentation.xml.rels", "[Content_Types].xml"))
prels = re.sub(r'<Relationship [^>]*Target="slides/[^>]*/>', "", prels)
ct = re.sub(r'<Override PartName="/ppt/slides/[^>]*/>', "", ct)
ids = ""
for i, (x, r) in enumerate(slides, 1):
    keep[f"ppt/slides/slide{i}.xml"] = x.encode()
    keep[f"ppt/slides/_rels/slide{i}.xml.rels"] = r.encode()
    ids += f'<p:sldId id="{255 + i}" r:id="rIdS{i}"/>'
    prels = prels.replace("</Relationships>", f'<Relationship Id="rIdS{i}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide{i}.xml"/></Relationships>')
    ct = ct.replace("</Types>", f'<Override PartName="/ppt/slides/slide{i}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/></Types>')
pres = re.sub(r"<p:sldIdLst>.*?</p:sldIdLst>", f"<p:sldIdLst>{ids}</p:sldIdLst>", pres, flags=re.S)
for ext, mime in (("png", "image/png"), ("jpg", "image/jpeg"), ("jpeg", "image/jpeg")):
    if f'Extension="{ext}"' not in ct:
        ct = ct.replace("</Types>", f'<Default Extension="{ext}" ContentType="{mime}"/></Types>')
keep.update({"ppt/presentation.xml": pres.encode(), "ppt/_rels/presentation.xml.rels": prels.encode(), "[Content_Types].xml": ct.encode()})
out = pathlib.Path(a.out)
with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
    for n, d in keep.items():
        z.writestr(n, d)
print(f"{len(slides)} slide -> {out}")
if a.pdf:
    office = shutil.which("soffice") or shutil.which("libreoffice")
    if not office:
        sys.exit("PPTX jadi, tapi LibreOffice tidak ada: ekspor PDF dari Keynote/PowerPoint")
    subprocess.run([office, "--headless", "--convert-to", "pdf", "--outdir", str(out.parent or "."), str(out)], check=True, capture_output=True)
    print(out.with_suffix(".pdf"))
