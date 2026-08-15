# Gas Lab

**Eight beliefs about EVM gas, measured instead of quoted.**

▶ **Live: https://evm-gas-lab.vercel.app**

---

## What it is

Every Solidity team carries gas folklore — pack your structs, custom errors are cheaper, mark it
`unchecked` — mostly inherited from posts written for other compiler versions and other hardforks.
This repo replaces the folklore with measurements:

- `src/GasLab.sol` — paired implementations of the same task, each pair differing in **exactly one
  decision**: storage packing, cold vs warm access (EIP-2929), revert strings vs custom errors,
  checked vs unchecked arithmetic, calldata vs memory arrays, event payload size, immutable vs
  storage config, and the quadratic memory-expansion curve.
- The web page loads the **exact bytecode `forge build` produced** into an in-browser EVM
  (`@ethereumjs/evm`) and charges real gas, one fresh transaction per measurement — so EIP-2929
  warmth never leaks between the two sides of a comparison.
- Each experiment ships with the mechanism (which EIP prices it), a verdict (use when / skip when),
  and a **dollar figure at your own gas price and ETH price** — both are inputs, because 2,000 gas
  is dust at 1 gwei and an architecture decision at 100M operations.

## The result that came back against the premise

The revert-string experiment was written expecting the folklore: `require(x, "message")` should
cost far more per call than a custom error. It doesn't — at this string length the two revert
paths cost nearly the same, and an early version of this suite only *appeared* to confirm the
folklore because the first call in the test paid the cold-account surcharge.

What a revert string actually costs is **bytecode**: every character is stored on-chain at 200 gas
per byte, paid once at deploy and carried forever whether or not the revert ever fires. So that
experiment now deploys two identical guard contracts (`src/Guards.sol`) and compares deploy cost,
labelled `gas to deploy` on the card — and the dollar column says "once, at deploy" rather than
multiplying a one-time cost by a million operations.

## Why the numbers can be trusted

- **Correctness before comparison**: the Foundry suite asserts both sides of every pair agree on
  the answer (unit + fuzz) before asserting the cheaper side is cheaper — a gas comparison between
  functions that compute different things measures nothing.
- **The orderings are CI assertions**, not hard-coded claims — a compiler upgrade that flips a
  verdict fails the build instead of the reader.
- **The cold/warm trap, twice.** In Foundry, measuring both sides back-to-back inside one
  transaction silently *inverts* the comparison, because the first call warms the account and slot
  for the second (the test pre-warms the account, then `vm.cool`s between measurements). In the
  browser, `runCall` never resets the EIP-2929 access-list journal, so the constructor's warmth
  leaks into every later read and the cold/warm gap measures **1 gas instead of 2,000** — the
  runner cleans the journal before each call, and a test asserts the gap stays ~2,000 so a
  regression fails the build rather than quietly publishing wrong numbers.

## Honest limits

Execution gas only (no 21k intrinsic, no calldata costs — which often dwarf micro-optimizations);
L2s bill data availability, not execution; one solc version and optimizer config (that's why CI
asserts orderings, not absolutes); and micro-benchmarks are not architecture — fewer storage
writes beats all of this.

## Run it

```bash
forge build && forge test     # correctness + gas-ordering assertions, fuzzed
npm run artifacts             # export ABI + bytecode for the web app
npm install && npm run dev    # the lab
npm test                      # the same assertions against the browser EVM
```
