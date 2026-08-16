/**
 * The eight experiments. Each one calls a pair of functions that differ in
 * exactly one decision and reports the measured gas of both sides — plus the
 * explanation of *why*, priced by the EIP that sets the numbers.
 *
 * Everything below is measured at page load in the visitor's browser; nothing
 * is hard-coded. If a future hardfork changes an opcode price, the page
 * changes with it — that is the point.
 */
import {deployLab, deploy, call, GUARDS, type LabInstance} from "./evm";
import {createEVM} from "@ethereumjs/evm";

export type Experiment = {
  id: string;
  title: string;
  belief: string;
  /** What the two numbers measure — most are per call, one is per deploy. */
  unit: string;
  cheap: {label: string; gas: number};
  costly: {label: string; gas: number};
  mechanism: string;
  verdict: string;
};

export type MemoryPoint = {offsetKb: number; gas: number};

export type LabReport = {
  deployGas: number;
  runtimeBytes: number;
  experiments: Experiment[];
  memoryCurve: MemoryPoint[];
  /** The live EVM the report was measured on — the UI keeps it and re-runs
      individual experiments against it as the visitor drags a slider. */
  lab: LabInstance;
};

const ARR64 = Array.from({length: 64}, (_, i) => BigInt(i * i));

export async function runAllExperiments(onProgress?: (label: string) => void): Promise<LabReport> {
  const lab: LabInstance = await deployLab();
  const g = async (fn: string, args: unknown[] = []) => Number((await call(lab, fn, args)).gas);

  const experiments: Experiment[] = [];
  const add = async (
    id: string,
    title: string,
    belief: string,
    cheapFn: [string, string, unknown[]],
    costlyFn: [string, string, unknown[]],
    mechanism: string,
    verdict: string
  ) => {
    onProgress?.(title);
    experiments.push({
      id,
      title,
      belief,
      unit: "gas per call",
      cheap: {label: cheapFn[0], gas: await g(cheapFn[1], cheapFn[2])},
      costly: {label: costlyFn[0], gas: await g(costlyFn[1], costlyFn[2])},
      mechanism,
      verdict
    });
  };

  await add(
    "packing",
    "Storage packing",
    "Two uint128s in one slot beat two uint256s in two.",
    ["packed — one slot", "writePacked", [7n, 9n]],
    ["unpacked — two slots", "writeUnpacked", [7n, 9n]],
    "Both fields written in one transaction: the packed pair costs one cold SSTORE (22,100 to a fresh slot) plus a warm update; the unpacked pair pays the cold SSTORE twice. Packing only pays when the fields are actually written or read together — packed fields accessed separately cost extra masking work instead.",
    "Pack fields you write together in the same struct/slot; don't pack fields with unrelated lifecycles."
  );

  await add(
    "coldwarm",
    "Cold vs warm storage (EIP-2929)",
    "The second read of a slot in a transaction is 21× cheaper.",
    ["same slot twice — cold then warm", "readSameSlotTwice", []],
    ["two different slots — both cold", "readTwoColdSlots", []],
    "Since Berlin, the first touch of a storage slot in a transaction costs 2,100 gas and every later touch 100. The two functions execute identical assembly except for which slot the second SLOAD hits — the difference you see is precisely one cold surcharge (2,000 gas).",
    "Cache storage in memory across a function; batch operations that touch the same slots into one transaction."
  );

  /* The errors experiment is the one that surprised us: at revert time the two
     guards cost almost the same. The real, permanent cost is the string sitting
     in deployed bytecode, so this pair is measured at deploy, not per call. */
  onProgress?.("require(string) vs custom error");
  const guardEvm = await createEVM();
  const withError = await deploy(guardEvm, GUARDS.withError);
  const withString = await deploy(guardEvm, GUARDS.withString);
  experiments.push({
    id: "errors",
    title: "require(string) vs custom error",
    belief: "Custom errors are cheaper — but not where the folklore says.",
    unit: "gas to deploy",
    cheap: {label: "custom error contract", gas: Number(withError.deployGas)},
    costly: {label: "revert-string contract", gas: Number(withString.deployGas)},
    mechanism:
      "Two identical guards deployed side by side. At revert time these two cost nearly the same — the widely repeated claim that a string revert is dramatically more expensive per call does not survive measurement at this string length. What the string really costs is bytecode: every character is stored on-chain at 200 gas per byte, paid once at deploy and carried forever, whether or not the revert ever fires.",
    verdict:
      "Use custom errors — for the deploy cost, the typed args, and the ABI, not for a per-revert saving you probably won't see."
  });

  await add(
    "unchecked",
    "Checked vs unchecked arithmetic",
    "Solidity ≥0.8 overflow checks cost real gas in hot loops.",
    ["unchecked loop, 200 iterations", "sumUnchecked", [200n]],
    ["checked loop, 200 iterations", "sumChecked", [200n]],
    "Every checked add and increment compiles to the operation plus an overflow branch. In a 200-iteration loop that branch runs 400 times. unchecked removes it where overflow is provably impossible — here the counter is bounded by n.",
    "unchecked only where a bound makes overflow impossible, with the bound stated in a comment. The check is cheap insurance everywhere else."
  );

  await add(
    "calldata",
    "calldata vs memory arrays",
    "Reading an argument in place beats copying it first.",
    ["uint256[64] as calldata", "sumCalldata", [ARR64]],
    ["uint256[64] as memory", "sumMemory", [ARR64]],
    "A memory parameter forces the ABI decoder to copy all 64 words into memory (paying memory expansion) before the loop starts. calldata is read in place, one CALLDATALOAD per element. Same loop, same answer.",
    "External function array/string/bytes params default to calldata; memory only when you must mutate."
  );

  await add(
    "events",
    "Event payload size",
    "Logs are cheap until you put a paragraph in them.",
    ["2 indexed topics, no data", "emitSlim", [1n]],
    ["string + dynamic array in data", "emitFat", [1n]],
    "LOG costs 375 per topic plus 8 gas per byte of data, plus the memory to build that data. The fat event ABI-encodes a string and an 8-element array on every emission — and indexers must store it forever.",
    "Index what you filter by; emit ids and look the rest up. Events are an API, not a debug printf."
  );

  await add(
    "immutable",
    "immutable vs storage config",
    "Config read from code costs nothing; config read from storage costs 2,100.",
    ["immutable — embedded in code", "readConfigImmutable", []],
    ["storage — SLOAD every call", "readConfigStorage", []],
    "An immutable is inlined into the runtime bytecode at deploy time — reading it is a PUSH. The storage variant pays a cold SLOAD on every transaction that touches it. Same value, same constructor.",
    "immutable for anything fixed at deploy (owner, token addresses, parameters); storage only for values that must change."
  );

  onProgress?.("Memory expansion sweep");
  const memoryCurve: MemoryPoint[] = [];
  for (const kb of [0, 1, 4, 16, 64, 128, 256, 512, 1024]) {
    memoryCurve.push({offsetKb: kb, gas: await g("touchMemory", [BigInt(kb * 1024)])});
  }

  return {
    deployGas: Number(lab.deployGas),
    runtimeBytes: lab.runtimeBytes,
    experiments,
    memoryCurve,
    lab
  };
}

/* ------------------------------------------------- live re-measurement */

/** Re-run the parameterizable pairs at a visitor-chosen size. Same EVM, same
    fresh-transaction semantics — only the argument changes. */
export async function measureLoop(lab: LabInstance, iterations: number) {
  const unchecked = Number((await call(lab, "sumUnchecked", [BigInt(iterations)])).gas);
  const checked = Number((await call(lab, "sumChecked", [BigInt(iterations)])).gas);
  return {unchecked, checked};
}

export async function measureArray(lab: LabInstance, length: number) {
  const xs = Array.from({length}, (_, i) => BigInt(i * i));
  const calldata = Number((await call(lab, "sumCalldata", [xs])).gas);
  const memory = Number((await call(lab, "sumMemory", [xs])).gas);
  return {calldata, memory};
}

export async function measureMemoryOffset(lab: LabInstance, offsetKb: number) {
  return Number((await call(lab, "touchMemory", [BigInt(Math.round(offsetKb * 1024))])).gas);
}
