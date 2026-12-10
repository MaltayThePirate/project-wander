import test from "node:test";
import assert from "node:assert/strict";
import { clampPanelWidth, computeResizedWidth, DEFAULT_PANEL_WIDTH, MIN_PANEL_WIDTH, MAX_PANEL_WIDTH } from "./panelResize.js";

test("clampPanelWidth clamps values within min and max bounds", () => {
  assert.equal(clampPanelWidth(340), 340);
  assert.equal(clampPanelWidth(100), MIN_PANEL_WIDTH);
  assert.equal(clampPanelWidth(900), MAX_PANEL_WIDTH);
  assert.equal(clampPanelWidth(Number.NaN), DEFAULT_PANEL_WIDTH);
});

test("computeResizedWidth applies horizontal drag delta and clamps", () => {
  assert.equal(
    computeResizedWidth({ startX: 340, startWidth: 340, currentX: 440 }),
    440
  );
  assert.equal(
    computeResizedWidth({ startX: 340, startWidth: 340, currentX: 50 }),
    MIN_PANEL_WIDTH
  );
  assert.equal(
    computeResizedWidth({ startX: 340, startWidth: 340, currentX: 1000 }),
    MAX_PANEL_WIDTH
  );
});
