"""Headless size checks for the printable window frame. Run: pytest tools/"""
import math

import pytest
from pypdf import PdfReader

import window_frame as wf

TOL = 0.1  # mm
MM_PER_PT = 25.4 / 72


@pytest.fixture(scope="module")
def g():
    return wf.geometry()


def test_page_is_letter(tmp_path):
    out = tmp_path / "f.pdf"
    wf.draw(str(out))
    box = PdfReader(str(out)).pages[0].mediabox
    assert math.isclose(float(box.width), 8.5 * 72, abs_tol=TOL / MM_PER_PT)
    assert math.isclose(float(box.height), 11 * 72, abs_tol=TOL / MM_PER_PT)


def test_opening_size_and_center(g):
    o = g["opening"]
    assert (o.w, o.h) == (150.0, 215.0)
    assert math.isclose(o.x + o.w / 2, wf.PAGE_W / 2, abs_tol=TOL)
    assert math.isclose(o.y + o.h / 2, wf.PAGE_H / 2, abs_tol=TOL)


def test_only_screen_shows(g):
    assert g["screen"].contains(g["opening"])
    assert g["opening"].x - g["screen"].x >= 5.0
    assert g["opening"].y - g["screen"].y >= 7.0


def test_page_covers_body(g):
    assert g["page"].contains(g["body"])
    assert g["body"].contains(g["screen"])


def test_body_matches_ipad(g):
    assert (g["body"].w, g["body"].h) == (178.5, 247.6)
    assert math.isclose(g["screen"].w, 1668 / 264 * 25.4, abs_tol=TOL)
    assert math.isclose(g["screen"].h, 2388 / 264 * 25.4, abs_tol=TOL)


def test_art_inside_printable(g):
    assert g["printable"].contains(g["bezel"])
    assert g["printable"].contains(g["body"])


def test_cutout_inside_opening_and_screen(g):
    assert g["opening"].contains(g["cutout"])
    assert g["screen"].contains(g["cutout"])
    assert math.isclose(g["cutout"].w, wf.OPEN_W, abs_tol=TOL)
    assert math.isclose(g["cutout"].h, wf.OPEN_H, abs_tol=TOL)


def test_cutout_points_inside_screen(g):
    s = g["screen"]
    assert all(s.x < x < s.x2 and s.y < y < s.y2 for x, y in wf.cutout_points())


def test_outer_oval_covers_ipad_body():
    # body outline grown by 1.5 mm of placement slack must stay under the outer oval
    assert all(wf.outer_covers(x, y) for x, y in wf.body_outline(grow=1.5))


def test_outer_oval_inside_printable(g):
    p = g["printable"]
    assert all(p.x - 1e-6 <= x <= p.x2 + 1e-6 and p.y - 1e-6 <= y <= p.y2 + 1e-6
               for x, y in wf.outer_points())
