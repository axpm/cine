import unittest

from PIL import Image, ImageDraw

from scripts.procesar_zine import parse_date, split_pages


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

    def test_filename_date(self):
        self.assertEqual(parse_date("zine-2026-12-13.pdf"), "2026-12-13")
        with self.assertRaises(ValueError):
            parse_date("zine-2026-02-30.pdf")
        with self.assertRaises(ValueError):
            parse_date("zine.pdf")


if __name__ == "__main__":
    unittest.main()
