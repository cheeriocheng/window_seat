import { test } from "node:test";
import assert from "node:assert/strict";
import { createView, smoothFps, RESOLUTION_AT_LOAD, RESOLUTION_RANGE } from "../src/view.ts";

test("view: starts at the load resolution, inside the slider range", () => {
  const view = createView();
  assert.equal(view.resolution, RESOLUTION_AT_LOAD);
  assert.ok(view.resolution >= RESOLUTION_RANGE.min && view.resolution <= RESOLUTION_RANGE.max);
  assert.equal(view.fps, 0);
});

test("smoothFps: the first frame sets the reading, a steady rate holds it", () => {
  let fps = smoothFps(0, 1 / 60);
  assert.ok(Math.abs(fps - 60) < 1e-9);
  for (let i = 0; i < 100; i++) fps = smoothFps(fps, 1 / 60);
  assert.ok(Math.abs(fps - 60) < 1e-6);
});

test("smoothFps: moves toward a new rate, and ignores a frame with no time", () => {
  let fps = 60;
  assert.equal(smoothFps(fps, 0), 60);
  for (let i = 0; i < 200; i++) fps = smoothFps(fps, 1 / 30);
  assert.ok(Math.abs(fps - 30) < 0.01);
});
