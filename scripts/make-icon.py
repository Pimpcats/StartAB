"""Generates build/startab.ico — the teal window-pane StartAB mark."""
from PIL import Image, ImageDraw


def logo(size: int) -> Image.Image:
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    # teal rounded-square background (the app accent, #0a7c6f)
    d.rounded_rectangle([0, 0, size - 1, size - 1], radius=max(2, size // 6),
                        fill=(10, 124, 111, 255))
    # white 2x2 window-pane grid
    pad = size * 0.22
    gap = max(1, size // 16)
    cell = (size - 2 * pad - gap) / 2
    for row in range(2):
        for col in range(2):
            x0 = pad + col * (cell + gap)
            y0 = pad + row * (cell + gap)
            d.rounded_rectangle([x0, y0, x0 + cell, y0 + cell],
                                radius=max(1, size // 32),
                                fill=(255, 255, 255, 255))
    return img


sizes = [16, 24, 32, 48, 64, 128, 256]
imgs = [logo(s) for s in sizes]
imgs[-1].save("build/startab.ico", sizes=[(s, s) for s in sizes],
              append_images=imgs[:-1])
print("wrote build/startab.ico")
