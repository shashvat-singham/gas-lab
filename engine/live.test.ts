import {describe, expect, it} from "vitest";
import {runAllExperiments, measureLoop, measureArray, measureMemoryOffset} from "./experiments";

describe("live re-measurement — what the sliders call", () => {
  it("loop gas scales with iterations and stays correctly ordered", async () => {
    const {lab} = await runAllExperiments();
    const small = await measureLoop(lab, 20);
    const big = await measureLoop(lab, 400);
    expect(small.unchecked).toBeLessThan(small.checked);
    expect(big.unchecked).toBeLessThan(big.checked);
    expect(big.checked).toBeGreaterThan(small.checked * 5);
  });

  it("array gas scales with length and calldata stays cheaper", async () => {
    const {lab} = await runAllExperiments();
    const small = await measureArray(lab, 8);
    const big = await measureArray(lab, 256);
    expect(small.calldata).toBeLessThan(small.memory);
    expect(big.calldata).toBeLessThan(big.memory);
    expect(big.memory).toBeGreaterThan(small.memory);
  });

  it("a custom memory offset lands on the measured curve", async () => {
    const report = await runAllExperiments();
    const at256 = report.memoryCurve.find(p => p.offsetKb === 256)!.gas;
    const remeasured = await measureMemoryOffset(report.lab, 256);
    expect(remeasured).toBe(at256);
  });
});
