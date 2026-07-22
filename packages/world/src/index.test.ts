import assert from "node:assert/strict";
import test from "node:test";
import {
  generateDistrictRegions,
  generateRepositoryPlot,
  generateStarterLayout,
  getDistrictUnlockOrder,
  nextEligibleDistrict,
} from "./index.js";

test("world generation is deterministic", () => {
  assert.deepEqual(generateStarterLayout(42), generateStarterLayout(42));
  assert.deepEqual(generateDistrictRegions(42), generateDistrictRegions(42));
});

test("repository plots are stable and unique by repository id", () => {
  const first = generateRepositoryPlot(42, "1001", 0);
  assert.deepEqual(first, generateRepositoryPlot(42, "1001", 0));
  assert.notEqual(first.id, generateRepositoryPlot(42, "1002", 1).id);
});

test("district milestones follow configured level order", () => {
  assert.deepEqual(getDistrictUnlockOrder().slice(0, 4), [
    "starter_town",
    "downtown",
    "harbor",
    "industrial",
  ]);
  assert.equal(nextEligibleDistrict(["starter_town", "downtown"], 7), null);
  assert.equal(nextEligibleDistrict(["starter_town", "downtown"], 8), "harbor");
  assert.equal(
    nextEligibleDistrict(["starter_town", "downtown", "harbor"], 10),
    "industrial",
  );
});
