"""Printable airplane window frame for US Letter, laid over an iPad Pro 11-inch (3rd gen).

Run: python tools/window_frame.py [out.pdf]
Print at 100% scale (no "fit to page"). All lengths in mm.
"""
import math
import sys
from dataclasses import dataclass

from reportlab.lib.units import mm
from reportlab.pdfgen import canvas

# --- tunables -------------------------------------------------------------
PAGE_W, PAGE_H = 215.9, 279.4        # US Letter, portrait
BODY_W, BODY_H = 178.5, 247.6        # iPad Pro 11-inch 3rd gen body
BODY_R = 10.0                        # body corner radius used for the cover check (real one is larger)
SCREEN_W, SCREEN_H = 160.5, 229.8    # active screen area (2388 x 1668 px at 264 ppi)
OPEN_W, OPEN_H = 150.0, 215.0        # cutout opening, bounding box
ROUNDNESS = 2.6                      # opening shape: 2 = ellipse, higher = boxier
PRINT_MARGIN = 6.0                   # unprinted border
OUTER_ROUNDNESS = 6.0                # outer cut shape, fills the printable area; below 5.8 the iPad corners show
BEZEL = 18.0                         # bezel width around the opening
BEZEL_STEPS = 48                     # shading steps across the bezel
WALL = (0.86, 0.87, 0.88)            # cabin wall
BEZEL_STOPS = [                      # (position 0 = wall edge .. 1 = opening edge, color)
    (0.00, (0.95, 0.955, 0.96)),     # bezel at the wall edge
    (0.45, (0.87, 0.875, 0.885)),    # bezel face
    (1.00, (0.60, 0.62, 0.65)),      # bezel at the opening edge
]
CUT_LINE = (0.15, 0.15, 0.15)        # cut line color
CUT_LINE_W = 0.2                     # cut line width
# ---------------------------------------------------------------------------

CX, CY = PAGE_W / 2, PAGE_H / 2


@dataclass(frozen=True)
class Rect:
    x: float
    y: float
    w: float
    h: float

    @property
    def x2(self):
        return self.x + self.w

    @property
    def y2(self):
        return self.y + self.h

    def contains(self, other: "Rect") -> bool:
        return (self.x <= other.x and self.y <= other.y
                and self.x2 >= other.x2 and self.y2 >= other.y2)


def centered(w: float, h: float) -> Rect:
    return Rect((PAGE_W - w) / 2, (PAGE_H - h) / 2, w, h)


def superellipse(a: float, b: float, roundness: float, n: int = 360) -> list:
    e = 2.0 / roundness
    pts = []
    for i in range(n):
        t = 2 * math.pi * i / n
        c, s = math.cos(t), math.sin(t)
        pts.append((CX + a * math.copysign(abs(c) ** e, c),
                    CY + b * math.copysign(abs(s) ** e, s)))
    return pts


def oval(inset: float = 0.0) -> list:
    """Points of the opening's oval, grown outward by `inset` mm."""
    return superellipse(OPEN_W / 2 + inset, OPEN_H / 2 + inset, ROUNDNESS)


def outer_points() -> list:
    """The outer outline to cut: an oval filling the printable area."""
    return superellipse(PAGE_W / 2 - PRINT_MARGIN, PAGE_H / 2 - PRINT_MARGIN, OUTER_ROUNDNESS)


def outer_covers(x: float, y: float) -> bool:
    a, b = PAGE_W / 2 - PRINT_MARGIN, PAGE_H / 2 - PRINT_MARGIN
    return (abs(x - CX) / a) ** OUTER_ROUNDNESS + (abs(y - CY) / b) ** OUTER_ROUNDNESS <= 1.0


def body_outline(grow: float = 0.0, n: int = 90) -> list:
    """Points of the iPad body's rounded-rectangle outline, grown outward by `grow` mm."""
    pts = []
    for sx, sy in ((1, 1), (-1, 1), (-1, -1), (1, -1)):
        for k in range(n + 1):
            t = math.pi / 2 * k / n
            pts.append((CX + sx * (BODY_W / 2 - BODY_R + (BODY_R + grow) * math.cos(t)),
                        CY + sy * (BODY_H / 2 - BODY_R + (BODY_R + grow) * math.sin(t))))
    return pts


def cutout_points() -> list:
    """The outline to cut: the oval."""
    return oval()


def geometry() -> dict:
    """All rectangles, in mm, origin at the page's bottom-left."""
    pts = cutout_points()
    xs, ys = [p[0] for p in pts], [p[1] for p in pts]
    return {
        "page": Rect(0, 0, PAGE_W, PAGE_H),
        "printable": centered(PAGE_W - 2 * PRINT_MARGIN, PAGE_H - 2 * PRINT_MARGIN),
        "body": centered(BODY_W, BODY_H),
        "screen": centered(SCREEN_W, SCREEN_H),
        "opening": centered(OPEN_W, OPEN_H),
        "cutout": Rect(min(xs), min(ys), max(xs) - min(xs), max(ys) - min(ys)),
        "bezel": centered(OPEN_W + 2 * BEZEL, OPEN_H + 2 * BEZEL),
    }


def bezel_color(t: float) -> tuple:
    for (t0, c0), (t1, c1) in zip(BEZEL_STOPS, BEZEL_STOPS[1:]):
        if t <= t1:
            u = (t - t0) / (t1 - t0)
            return tuple(c0[i] + (c1[i] - c0[i]) * u for i in range(3))
    return BEZEL_STOPS[-1][1]


def _path(c, pts):
    p = c.beginPath()
    p.moveTo(pts[0][0] * mm, pts[0][1] * mm)
    for x, y in pts[1:]:
        p.lineTo(x * mm, y * mm)
    p.close()
    return p


def draw(path: str) -> None:
    c = canvas.Canvas(path, pagesize=(PAGE_W * mm, PAGE_H * mm))
    c.setTitle("Window Seat frame - print at 100%")

    # cabin wall: outer oval, with cut line
    c.setFillColorRGB(*WALL)
    c.setStrokeColorRGB(*CUT_LINE)
    c.setLineWidth(CUT_LINE_W * mm)
    c.drawPath(_path(c, outer_points()), stroke=1, fill=1)

    # bezel: concentric ovals from the wall edge in to the opening
    for i in range(BEZEL_STEPS):
        t = i / (BEZEL_STEPS - 1)
        c.setFillColorRGB(*bezel_color(t))
        c.drawPath(_path(c, oval(BEZEL * (1 - t))), stroke=0, fill=1)

    # cutout (white, gets cut out) with cut line
    c.setFillColorRGB(1, 1, 1)
    c.setStrokeColorRGB(*CUT_LINE)
    c.setLineWidth(CUT_LINE_W * mm)
    c.drawPath(_path(c, cutout_points()), stroke=1, fill=1)

    c.showPage()
    c.save()


if __name__ == "__main__":
    draw(sys.argv[1] if len(sys.argv) > 1 else "print/window_frame.pdf")
