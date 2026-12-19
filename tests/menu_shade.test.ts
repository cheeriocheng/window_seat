import { test } from "node:test";
import assert from "node:assert/strict";
import { clampPulled, isTap, afterTap, afterResize, TAP_DISTANCE } from "../src/menu_shade.ts";

test("clampPulled: stays between up and fully down", () => {
  assert.equal(clampPulled(-50, 400), 0);
  assert.equal(clampPulled(150, 400), 150);
  assert.equal(clampPulled(900, 400), 400);
  assert.equal(clampPulled(10, -5), 0);
});

test("isTap: under the tap distance is a tap, at or over it is a drag", () => {
  assert.equal(isTap(0), true);
  assert.equal(isTap(TAP_DISTANCE - 0.1), true);
  assert.equal(isTap(TAP_DISTANCE), false);
  assert.equal(isTap(200), false);
});

test("afterTap: up goes fully down, anything else goes up", () => {
  assert.equal(afterTap(0, 400), 400);
  assert.equal(afterTap(400, 400), 0);
  assert.equal(afterTap(120, 400), 0);
});

test("afterResize: fully down stays fully down, up stays up, part way is kept or clamped", () => {
  assert.equal(afterResize(400, 400, 600), 600);
  assert.equal(afterResize(400, 400, 250), 250);
  assert.equal(afterResize(0, 0, 400), 0);
  assert.equal(afterResize(0, 400, 600), 0);
  assert.equal(afterResize(120, 400, 600), 120);
  assert.equal(afterResize(300, 400, 250), 250);
});
