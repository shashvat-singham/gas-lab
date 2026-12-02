<div align="center">
<!-- hero -->

# GasPilot

**Know what a transaction costs before you send it — and which chain is cheapest right now.**

[![Live demo](https://img.shields.io/badge/Live%20demo-gas--lab--phi.vercel.app-2ea44f?style=for-the-badge&logo=vercel&logoColor=white)](https://gas-lab-phi.vercel.app)

![Next.js](https://img.shields.io/badge/Next.js-000000?logo=nextdotjs&logoColor=white) ![React](https://img.shields.io/badge/React-20232A?logo=react&logoColor=white) ![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white) ![Solidity](https://img.shields.io/badge/Solidity-363636?logo=solidity&logoColor=white) ![viem](https://img.shields.io/badge/viem-1E1E20) ![Foundry](https://img.shields.io/badge/Foundry-1F1F1F) ![Vitest](https://img.shields.io/badge/Vitest-6E9F18?logo=vitest&logoColor=white) ![Vercel](https://img.shields.io/badge/Vercel-000000?logo=vercel&logoColor=white)

<a href="https://gas-lab-phi.vercel.app"><img src="docs/demo/demo.gif" alt="GasPilot in action" width="880"></a>

<sub>Recorded on the live site · <a href="docs/demo/demo.mp4">full-quality video (MP4)</a></sub>

<!-- /hero -->
</div>

## The product

Pick the transaction you're about to send — an ETH transfer, an ERC-20 transfer, a Uniswap swap,
an NFT mint, a contract deploy, or any gas amount you type in — and GasPilot prices it in dollars
on Ethereum, Base and Arbitrum, from the live gas price on each network and the live ETH price,
refreshed every ~20 seconds from public endpoints with no API key. The banner at the top does the
arithmetic people actually want done: *"Send on Base — 97% cheaper than Ethereum right now."*

One honest caveat, printed on the page rather than hidden here: the L2 figures are **execution
fees** at the live L2 gas price — Base and Arbitrum charge an L1 data fee on top, so read L2
numbers as "at least".

## Under the hood

The pricing layer sits on top of a measurement lab, and the lab is the reason to trust the
numbers. Every Solidity team carries gas folklore — pack your structs, custom errors are cheaper,
mark it `unchecked` — mostly inherited from posts written for other compiler versions and other
hardforks. The page below the hero replaces the folklore with measurements:

- `src/GasLab.sol` — paired implementations of the same task, each pair differing in **exactly one
  decision**: storage packing, cold vs warm access (EIP-2929), revert strings vs custom errors,
  checked vs unchecked arithmetic, calldata vs memory arrays, event payload size, immutable vs
  storage config, and the quadratic memory-expansion curve.
- The web page loads the **exact bytecode `forge build` produced** into an in-browser EVM
  (`@ethereumjs/evm`) and charges real gas, one fresh transaction per measurement — so EIP-2929
  warmth never leaks between the two sides of a comparison.
- Each experiment ships with the mechanism (which EIP prices it), a verdict (use when / skip when),
  and a **dollar figure at your own gas price and ETH price** — one click adopts the live mainnet
  conditions from the hero, because 2,000 gas is dust at 1 gwei and an architecture decision at
  100M operations.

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

The hero prices execution gas at the live gas price — on L2s the L1 data fee comes on top, and the
"typical" gas figures for swaps, mints and deploys are round numbers in the range real
transactions land in (hover them to see the figure and the label). The lab measures execution gas
only (no 21k intrinsic, no calldata costs — which often dwarf micro-optimizations); L2s bill data
availability, not execution; one solc version and optimizer config (that's why CI asserts
orderings, not absolutes); and micro-benchmarks are not architecture — fewer storage writes beats
all of this.

## Run it

```bash
forge build && forge test     # correctness + gas-ordering assertions, fuzzed
npm run artifacts             # export ABI + bytecode for the web app
npm install && npm run dev    # the product + the lab
npm test                      # the same assertions against the browser EVM
```

## Tech stack

Next.js · React · TypeScript · Solidity · viem · Foundry · Vitest · Vercel

## Deployment

Deployed on Vercel from this repository: every push to the production branch ships automatically, and pushes that only touch this README or `docs/demo/` are skipped.
