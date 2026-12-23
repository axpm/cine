#!/usr/bin/env python3
"""Divide una hoja de zine de ocho páginas y actualiza el índice del sitio."""

import argparse
import json
import re
import shutil
from datetime import date
from pathlib import Path

import pymupdf
from PIL import Image, ImageChops


ROOT = Path(__file__).resolve().parent.parent
WHITE_THRESHOLD = 245
DEFAULT_ORDER = (7, 6, 5, 4, 8, 1, 2, 3)


def parse_order(value):
    try:
        order = tuple(int(number.strip()) for number in value.split(","))
    except ValueError as error:
        raise argparse.ArgumentTypeError("El orden debe contener números separados por comas.") from error
    if sorted(order) != list(range(1, 9)):
        raise argparse.ArgumentTypeError("El orden debe incluir cada página del 1 al 8 una sola vez.")
    return order


def parse_date(filename):
    match = re.search(r"\d{4}-\d{2}-\d{2}", filename)
    if not match:
        raise ValueError("El nombre del PDF debe incluir una fecha AAAA-MM-DD.")
    return date.fromisoformat(match.group()).isoformat()


def split_pages(image, margin, order=DEFAULT_ORDER):
    if sorted(order) != list(range(1, 9)):
        raise ValueError("El orden debe incluir cada página del 1 al 8 una sola vez.")
    image = image.convert("RGB")
    if margin == "auto":
        # A pixel is white only when every channel is above the threshold.
        darkest = ImageChops.darker(ImageChops.darker(*image.split()[:2]), image.getchannel("B"))
        content = darkest.point(lambda value: 255 if value < WHITE_THRESHOLD else 0)
        bounds = content.getbbox()
        if not bounds:
            raise ValueError("La hoja parece estar completamente en blanco.")
        image = image.crop(bounds)

    width, height = image.size
    if width < 4 or height < 2:
        raise ValueError("La hoja es demasiado pequeña para dividirla en ocho páginas.")

    pages = [None] * 8
    for cell, number in enumerate(order):
        row, column = divmod(cell, 4)
        box = (round(column * width / 4), round(row * height / 2),
               round((column + 1) * width / 4), round((row + 1) * height / 2))
        page = image.crop(box)
        pages[number - 1] = page.transpose(Image.Transpose.ROTATE_180) if row == 0 else page
    return pages


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("pdf", type=Path, help="PDF de una hoja, con la fecha en el nombre")
    parser.add_argument("--title", required=True, help="Título visible del zine")
    parser.add_argument("--margin", choices=("auto", "none"), default="auto")
    parser.add_argument(
        "--order", type=parse_order, default=DEFAULT_ORDER,
        help="Páginas en la hoja, de izquierda a derecha: fila superior y luego inferior (por defecto 7,6,5,4,8,1,2,3)",
    )
    args = parser.parse_args()

    try:
        zine_date = parse_date(args.pdf.name)
        if not args.title.strip():
            raise ValueError("El título no puede estar vacío.")
        destination = ROOT / "zines" / zine_date
        index_path = ROOT / "data" / "zines.json"
        entries = json.loads(index_path.read_text(encoding="utf-8")) if index_path.exists() else []
        if not isinstance(entries, list):
            raise ValueError("data/zines.json debe contener un array.")
        if destination.exists() or any(entry.get("date") == zine_date for entry in entries):
            raise ValueError(f"Ya existe un zine para {zine_date}; no se sobrescribirá.")

        with pymupdf.open(args.pdf) as document:
            if len(document) != 1:
                raise ValueError("El PDF debe contener exactamente una hoja.")
            pixmap = document[0].get_pixmap(matrix=pymupdf.Matrix(2, 2), alpha=False)
            image = Image.frombytes("RGB", (pixmap.width, pixmap.height), pixmap.samples)
            pages = split_pages(image, args.margin, args.order)

        destination.mkdir(parents=True)
        for number, page in enumerate(pages, 1):
            page.save(destination / f"pagina-{number}.png", optimize=True)
        shutil.copyfile(args.pdf, destination / "zine.pdf")
        base = f"zines/{zine_date}"
        entries.append({
            "date": zine_date,
            "title": args.title.strip(),
            "pdf": f"{base}/zine.pdf",
            "pages": [f"{base}/pagina-{number}.png" for number in range(1, 9)],
            "layout": args.order,
        })
        entries.sort(key=lambda entry: entry["date"], reverse=True)
        index_path.write_text(json.dumps(entries, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        print(f"Zine creado en {destination}")
    except (OSError, ValueError, json.JSONDecodeError, pymupdf.FileDataError) as error:
        parser.exit(1, f"Error: {error}\n")


if __name__ == "__main__":
    main()
