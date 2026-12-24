import argparse
import contextlib
import io
import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import pymupdf
from PIL import Image, ImageDraw

from scripts import procesar_zine
from scripts.procesar_zine import get_zine_folder, parse_date, parse_order, split_pages


class ZineProcessingTests(unittest.TestCase):
    def test_order_and_top_row_rotation(self):
        image = Image.new("RGB", (40, 20), "white")
        draw = ImageDraw.Draw(image)
        for row in range(2):
            for column in range(4):
                color = (20 + column * 30, 20 + row * 100, 30)
                draw.rectangle((column * 10, row * 10, column * 10 + 9, row * 10 + 9), fill=color)
                image.putpixel((column * 10, row * 10), (0, 0, 0))
        pages = split_pages(image, "none")
        self.assertEqual(
            [page.getpixel((5, 5)) for page in pages],
            [(50, 120, 30), (80, 120, 30), (110, 120, 30), (110, 20, 30),
             (80, 20, 30), (50, 20, 30), (20, 20, 30), (20, 120, 30)],
        )
        self.assertEqual(pages[0].getpixel((0, 0)), (0, 0, 0))
        self.assertEqual(pages[3].getpixel((9, 9)), (0, 0, 0))

    def test_auto_margin_and_blank_sheet(self):
        image = Image.new("RGB", (48, 28), "white")
        ImageDraw.Draw(image).rectangle((4, 4, 43, 23), fill=(240, 240, 240))
        self.assertEqual(split_pages(image, "auto")[0].size, (10, 10))
        self.assertEqual(split_pages(image, "none")[0].size, (12, 14))
        with self.assertRaises(ValueError):
            split_pages(Image.new("RGB", (40, 20), "white"), "auto")

    def test_custom_order_and_validation(self):
        image = Image.new("RGB", (40, 20))
        draw = ImageDraw.Draw(image)
        for index in range(8):
            row, column = divmod(index, 4)
            draw.rectangle((column * 10, row * 10, column * 10 + 9, row * 10 + 9),
                           fill=(index * 20, 0, 0))
        order = parse_order("1,2,3,4,5,6,7,8")
        self.assertEqual([page.getpixel((5, 5))[0] for page in split_pages(image, "none", order)],
                         list(range(0, 160, 20)))
        for invalid in ("1,2,3,4,5,6,7,7", "1,2,3", "1,2,3,4,5,6,7,x"):
            with self.assertRaises(argparse.ArgumentTypeError):
                parse_order(invalid)

    def test_filename_date(self):
        self.assertEqual(parse_date("zine-2026-12-13.pdf"), "2026-12-13")
        with self.assertRaises(ValueError):
            parse_date("zine-2026-02-30.pdf")
        with self.assertRaises(ValueError):
            parse_date("zine.pdf")

    def test_zine_folder_uses_year_month_and_normalized_event_title(self):
        self.assertEqual(
            get_zine_folder("2026-12-13", "Diciembre 2026"),
            Path("zines/2026/12-diciembre"),
        )
        self.assertEqual(
            get_zine_folder("2026-03-13", "Sesión especial: Bogotá 2026"),
            Path("zines/2026/03-sesion-especial-bogota"),
        )

    def test_command_saves_custom_layout_and_numbered_pages(self):
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            (root / "data").mkdir()
            pdf = root / "zine-2026-01-02.pdf"
            with pymupdf.open() as document:
                sheet = document.new_page(width=40, height=20)
                for index in range(8):
                    row, column = divmod(index, 4)
                    sheet.draw_rect(
                        pymupdf.Rect(column * 10, row * 10, (column + 1) * 10, (row + 1) * 10),
                        color=None, fill=(index / 8, 0, 0),
                    )
                document.save(pdf)
            argv = ["procesar_zine.py", str(pdf), "--title", "Prueba", "--margin", "none",
                    "--order", "1,2,3,4,5,6,7,8"]
            with patch.object(procesar_zine, "ROOT", root), patch("sys.argv", argv), \
                    contextlib.redirect_stdout(io.StringIO()):
                procesar_zine.main()
            entry = json.loads((root / "data" / "zines.json").read_text(encoding="utf-8"))[0]
            self.assertEqual(entry["layout"], list(range(1, 9)))
            self.assertEqual(entry["pdf"], "zines/2026/01-prueba/zine.pdf")
            with Image.open(root / entry["pages"][0]) as first:
                self.assertEqual(first.getpixel((10, 10)), (0, 0, 0))
            with Image.open(root / entry["pages"][7]) as last:
                self.assertGreater(last.getpixel((10, 10))[0], 200)

    def test_command_accepts_image_sources(self):
        for extension in ("png", "jpg", "jpeg"):
            with self.subTest(extension=extension), tempfile.TemporaryDirectory() as temporary:
                root = Path(temporary)
                (root / "data").mkdir()
                source = root / f"hoja.{extension}"
                image = Image.new("RGB", (80, 40))
                draw = ImageDraw.Draw(image)
                for cell in range(8):
                    row, column = divmod(cell, 4)
                    draw.rectangle((column * 20, row * 20, (column + 1) * 20 - 1, (row + 1) * 20 - 1),
                                   fill=(cell * 30, 0, 0))
                image.save(source)
                argv = ["procesar_zine.py", str(source), "--title", "Prueba", "--date", "2026-11-01",
                        "--margin", "none", "--order", "5,4,3,2,6,7,8,1"]
                with patch.object(procesar_zine, "ROOT", root), patch("sys.argv", argv), \
                        contextlib.redirect_stdout(io.StringIO()):
                    procesar_zine.main()
                entry = json.loads((root / "data" / "zines.json").read_text(encoding="utf-8"))[0]
                self.assertEqual(entry["layout"], [5, 4, 3, 2, 6, 7, 8, 1])
                self.assertEqual(entry["image"], f"zines/2026/11-prueba/zine.{extension}")
                self.assertEqual((root / entry["image"]).read_bytes(), source.read_bytes())
                with Image.open(root / entry["pages"][0]) as cover:
                    self.assertAlmostEqual(cover.getpixel((10, 10))[0], 210, delta=5)

    def test_transparent_image_is_composited_over_white(self):
        with tempfile.TemporaryDirectory() as temporary:
            source = Path(temporary) / "sheet.png"
            Image.new("RGBA", (40, 20), (0, 0, 0, 0)).save(source)
            self.assertEqual(procesar_zine.load_image(source).getpixel((0, 0)), (255, 255, 255))


if __name__ == "__main__":
    unittest.main()
