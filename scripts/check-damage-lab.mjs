import assert from "node:assert/strict";
import "../public/damage-lab/damage-model.js";

const {compute, preset, transfer, scale} = globalThis.DamageLab;

const extra = compute(preset("extra"));
assert.deepEqual(extra.total, [245,245]);
assert.deepEqual(extra.final.physical, [200,200]);
assert.deepEqual(extra.final.fire, [45,45]);

const twoStages = preset("conversion");
assert.deepEqual(compute(twoStages).total, [106,106]);
assert.deepEqual(compute(twoStages).final.fire, [6,6]);
twoStages.transfers[1].stage = "skill";
assert.deepEqual(compute(twoStages).final.fire, [30,30]);
twoStages.transfers.push(transfer("conversion", "fire", "chaos", 100));
assert.deepEqual(compute(twoStages).final.chaos, [30,30]);

const overConversion = preset("base");
overConversion.transfers.push(transfer("conversion", "physical", "cold", 100), transfer("conversion", "physical", "fire", 50));
const normalized = compute(overConversion);
assert.deepEqual(normalized.capped, ["physical"]);
assert.ok(Math.abs(normalized.final.cold[0] - 200/3) < 1e-8);
assert.ok(Math.abs(normalized.final.fire[0] - 100/3) < 1e-8);
assert.deepEqual(normalized.final.physical, [0,0]);

const compounded = preset("base");
compounded.damage.physical = [80,160,20,40];
compounded.baseEffect = 150;
compounded.flatEffect = 50;
compounded.scales.push(scale("increased", "all", 100), scale("reduced", "physical", 50), scale("more", "all", 100),
  scale("more", "physical", 100), scale("less", "all", 50), scale("increased", "elemental", 100));
assert.deepEqual(compute(compounded).initial.physical, [130,260]);
assert.deepEqual(compute(compounded).total, [390,780]);
compounded.scales.push(scale("less", "all", 100));
assert.deepEqual(compute(compounded).total, [0,0]);

for (const [inc, old, updated] of [[0,200,200],[100,300,400],[500,700,1200]]) {
  const state = preset("infusion");
  state.scales[0].value = inc;
  assert.equal(compute({...state, scales:[...state.scales, scale("increased", "all", 100)]}).total[0], old);
  assert.equal(compute({...state, scales:[...state.scales, scale("more", "all", 100)]}).total[0], updated);
}

const scopes = preset("base");
scopes.damage.fire = [50,70,0,0];
scopes.damage.cold = [10,30,0,0];
scopes.transfers.push(transfer("extra", "elemental", "chaos", 50));
assert.deepEqual(compute(scopes).final.chaos, [30,50]);

console.log("Damage Lab: verified ranges, all modifier classes, stage order, scope, gain, overconversion and infusion comparisons.");
