import { test } from "node:test";
import assert from "node:assert/strict";
import { wrap, advance, createScroll, slotOffset, cloudX, didWrap, WRAP_SPAN, MAX_FRAME_GAP, SCROLL_SPEED } from "../src/scroll.ts";

const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-9, `${a} is not ${b}`);

test("wrap: x inside the span is unchanged", () => {
  near(wrap(0, 24), 0);
  near(wrap(-11.9, 24), -11.9);
  near(wrap(11.9, 24), 11.9);
});

test("wrap: past the left end, x comes back in at the right end", () => {
  near(wrap(-12.5, 24), 11.5);
  near(wrap(-36.5, 24), 11.5);
  near(wrap(12.5, 24), -11.5);
});

test("wrap: x never leaves the span", () => {
  for (let x = -100; x <= 100; x += 0.37) {
    const wrapped = wrap(x, 24);
    assert.ok(wrapped >= -12 && wrapped < 12, `${x} wrapped to ${wrapped}`);
  }
});

test("advance: moves left by speed × time", () => {
  near(advance(0, 0.5, 0.016), -0.008);
  near(advance(3, 2, 0.05), 2.9);
});

test("advance: speed 0 or no time changes nothing", () => {
  near(advance(1.5, 0, 0.016), 1.5);
  near(advance(1.5, 0.5, 0), 1.5);
});

test("advance: a long frame gap is capped", () => {
  near(advance(0, 1, 60), -MAX_FRAME_GAP);
});

test("advance: the same total time gives the same place at any frame rate", () => {
  let at30 = 0;
  let at120 = 0;
  for (let i = 0; i < 30 * 100; i++) at30 = advance(at30, 0.5, 1 / 30);
  for (let i = 0; i < 120 * 100; i++) at120 = advance(at120, 0.5, 1 / 120);
  assert.ok(Math.abs(at30 - at120) < 1e-6, `${at30} vs ${at120}`);
  assert.ok(Math.abs(at30 - wrap(-50, WRAP_SPAN)) < 1e-6);
});

test("scroll: starts at x 0 and freezes while off", () => {
  const scroll = createScroll();
  near(scroll.x, 0);
  scroll.on = false;
  scroll.update(0.05);
  near(scroll.x, 0);
  scroll.on = true;
  scroll.update(0.05);
  near(scroll.x, -SCROLL_SPEED * 0.05);
});

test("slots: 4 clouds start a quarter span apart", () => {
  near(slotOffset(0, 4, 32), 0);
  near(slotOffset(1, 4, 32), 8);
  near(slotOffset(3, 4, 32), 24);
});

test("slots: clouds keep their gap while scrolling, and each wraps once per span", () => {
  const slots = [0, 1, 2, 3].map((i) => slotOffset(i, 4));
  const wraps = [0, 0, 0, 0];
  let scrollX = 0;
  let before = slots.map((slot) => cloudX(scrollX, slot));
  for (let i = 0; i < 6400; i++) {
    scrollX = advance(scrollX, 0.5, 0.01);
    const after = slots.map((slot) => cloudX(scrollX, slot));
    after.forEach((x, c) => {
      if (didWrap(before[c]!, x)) wraps[c]!++;
      const gap = wrap(x - after[0]! - slots[c]!, WRAP_SPAN);
      assert.ok(Math.abs(gap) < 1e-6 || Math.abs(Math.abs(gap) - WRAP_SPAN / 2) > 1, `cloud ${c} drifted by ${gap}`);
    });
    before = after;
  }
  assert.deepEqual(wraps, [1, 1, 1, 1]);
});

test("didWrap: false while still or moving left", () => {
  assert.ok(!didWrap(3, 3));
  assert.ok(!didWrap(3, 2.9));
  assert.ok(didWrap(-15.99, 15.99));
});

test("slots: 8 clouds are 4 units apart and each wraps once per lap", () => {
  const slots = Array.from({ length: 8 }, (_, i) => slotOffset(i, 8));
  near(slots[1]! - slots[0]!, 4);
  const wraps = slots.map(() => 0);
  let scrollX = 0;
  let before = slots.map((slot) => cloudX(scrollX, slot));
  for (let i = 0; i < 6400; i++) {
    scrollX = advance(scrollX, 0.5, 0.01);
    const after = slots.map((slot) => cloudX(scrollX, slot));
    after.forEach((x, c) => { if (didWrap(before[c]!, x)) wraps[c]!++; });
    before = after;
  }
  assert.deepEqual(wraps, slots.map(() => 1));
});
