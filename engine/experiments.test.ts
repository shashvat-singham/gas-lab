import {describe, expect, it} from "vitest";
import {createEVM} from "@ethereumjs/evm";
import {deployLab, deploy, call, GUARDS} from "./evm";
import {runAllExperiments} from "./experiments";

describe("the EVM sandbox measures real gas", () => {
  it("deploys the forge-built bytecode and answers correctly", async () => {
    const lab = await deployLab();
    expect(lab.runtimeBytes).toBeGreaterThan(1000);
    const sum = await call(lab, "sumCalldata", [[1n, 2n, 3n]]);
    expect(sum.reverted).toBe(false);
    expect(sum.decode<bigint>()).toBe(6n);
  });

  it("both guard contracts behave identically", async () => {
    const evm = await createEVM();
    const withError = await deploy(evm, GUARDS.withError);
    const withString = await deploy(evm, GUARDS.withString);
    // Same happy path…
    expect((await call(withError, "check", [11n])).decode<bigint>()).toBe(11n);
    expect((await call(withString, "check", [11n])).decode<bigint>()).toBe(11n);
    // …and both revert below the bound.
    expect((await call(withError, "check", [1n])).reverted).toBe(true);
    expect((await call(withString, "check", [1n])).reverted).toBe(true);
  });

  it("every experiment's cheap side is actually cheaper", async () => {
    const report = await runAllExperiments();
    expect(report.experiments.length).toBe(7);
    for (const e of report.experiments) {
      expect(e.cheap.gas, e.id).toBeLessThan(e.costly.gas);
      expect(e.cheap.gas).toBeGreaterThan(0);
    }
  });

  it("the cold/warm gap is one EIP-2929 surcharge, to the gas", async () => {
    const report = await runAllExperiments();
    const cw = report.experiments.find(e => e.id === "coldwarm");
    expect(cw).toBeDefined();
    // 2100 cold vs 100 warm, plus 1 gas because pushing the second slot's
    // constant costs marginally more than repeating the first. If this ever
    // collapses to ~1, the access-list journal is leaking warmth between
    // measurements and every number on the page is wrong.
    expect(cw!.costly.gas - cw!.cheap.gas).toBeGreaterThanOrEqual(2000);
    expect(cw!.costly.gas - cw!.cheap.gas).toBeLessThanOrEqual(2003);
  });

  it("memory expansion grows superlinearly", async () => {
    const {memoryCurve} = await runAllExperiments();
    const at = (kb: number) => memoryCurve.find(p => p.offsetKb === kb)!.gas;
    expect(at(64)).toBeGreaterThan(at(1));
    expect(at(1024)).toBeGreaterThan(at(64));
    // Quadratic term dominates: 16× the offset must cost far more than 16× the gas.
    const growSmall = at(64) - at(1);
    const growBig = at(1024) - at(64);
    expect(growBig).toBeGreaterThan(growSmall * 10);
  });
});
