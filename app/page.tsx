import GasExplorer from "../components/GasExplorer";

const REPO = "https://github.com/shashvat-singham/gas-lab";

export default function Page() {
  return (
    <main className="wrap">
      <header className="masthead">
        <div className="eyebrow">live gas · live ETH price · a real EVM in your browser</div>
        <h1>What will this transaction cost, right now?</h1>
        <p className="lede">
          The first table answers the question people actually ask before sending anything: current
          gas on Ethereum, Base and Arbitrum, multiplied by the live ETH price, for the transactions
          people actually send — refreshed while you watch, from public endpoints, no key.
        </p>
        <p className="lede">
          Below it, the part for the engineers: every gas belief your team argues about — pack your
          structs, use custom errors, mark it unchecked — measured instead of quoted. A real EVM
          runs the compiled contract in your browser and reports what the interpreter charged, and
          one click prices those measurements at the live mainnet conditions above.
        </p>
        <p className="lede">
          Each experiment is a pair that differs in exactly one decision. Both sides are fuzz-tested
          in Foundry to agree on the answer, so the gas difference measures the decision and nothing
          else. And nothing here is a screenshot of a result: drag the loop and array sliders and
          the EVM re-charges both sides at your size, type any memory offset and it lands on the
          curve, price everything at whatever gas conditions you type in — or redeploy and re-run
          the whole suite with one button.
        </p>
        <p className="lede">
          One of the eight came back against the folklore. At revert time, a{" "}
          <code>require</code> with a message costs almost exactly what a custom error costs — the
          per-call saving everyone repeats is not there. What the string actually costs is
          bytecode, paid once at deploy and carried forever, which is why that experiment is
          measured at deploy and labelled that way instead of being quietly dropped.
        </p>
        <div className="masthead-links">
          <a href={REPO}>source ↗</a>
          <a href={`${REPO}/blob/main/src/GasLab.sol`}>GasLab.sol ↗</a>
          <a href={`${REPO}/blob/main/test/GasLab.t.sol`}>foundry tests ↗</a>
          <a href={`${REPO}/blob/main/engine/evm.ts`}>evm.ts ↗</a>
        </div>
      </header>

      <section>
        <GasExplorer />
      </section>

      <section>
        <h2>Why these numbers can be trusted</h2>
        <div className="panel">
          <div className="panel-body">
            <table>
              <tbody>
                {[
                  [
                    "The bytecode is the artifact",
                    "The browser executes the exact bytecode `forge build` produced, committed to the repo. No re-implementation of the contract in JavaScript, no lookup table of opcode prices — the @ethereumjs interpreter charges gas opcode by opcode under mainnet rules."
                  ],
                  [
                    "Each measurement is a fresh transaction",
                    "EIP-2929 warmth does not leak between measurements: the access-list journal is reset before every call, so each one starts cold the way a real transaction does. This is the single easiest thing to get wrong here — without the reset, the constructor's warmth carries into every later read and the cold/warm gap measures 1 gas instead of 2,000. A CI assertion fails if it ever collapses again."
                  ],
                  [
                    "Correctness is asserted, not assumed",
                    "A gas comparison between two functions that compute different things measures nothing. Every pair is asserted equal — by unit test and by fuzz — before its gas is compared, and the cheaper side is asserted cheaper in CI, so a compiler upgrade that flips a verdict fails the build instead of the reader."
                  ],
                  [
                    "A result that contradicts the premise still ships",
                    "The revert-string experiment was written expecting the folklore ordering, and an early version appeared to confirm it — until the first-call cold-account surcharge turned out to be doing the work. The fix was to measure what the string really costs (bytecode at deploy) and say so on the card, rather than keep a comparison that flattered the hypothesis."
                  ],
                  [
                    "The dollar column is yours",
                    "Gas price and ETH price are inputs. At 1 gwei on an L2-quiet mainnet the differences look like dust; type in a congestion spike or a 100M-operation scale and the same numbers become architecture decisions."
                  ]
                ].map(([title, body]) => (
                  <tr key={title}>
                    <td style={{width: 280, textAlign: "left", verticalAlign: "top", color: "var(--accent)"}}>{title}</td>
                    <td style={{textAlign: "left", color: "var(--muted)", paddingLeft: 18, lineHeight: 1.6}}>{body}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section>
        <h2>What this does not show</h2>
        <p className="section-note">The honest limits, in the order they would matter.</p>
        <div className="panel">
          <div className="panel-body">
            <table>
              <tbody>
                {[
                  [
                    "Execution gas only",
                    "Numbers exclude the 21,000-gas transaction base and calldata costs (16 gas per nonzero byte), which often dwarf a micro-optimization. Saving 2,000 gas inside a function whose calldata costs 40,000 is rearranging deck chairs."
                  ],
                  [
                    "L2s bill differently",
                    "On rollups, execution gas is usually the small term — data availability dominates the fee. Every verdict here still holds relatively, but the dollar column models L1-style pricing; on an L2 the calldata-shrinking tricks matter more than the SLOAD-shaving ones."
                  ],
                  [
                    "One compiler, one config",
                    "Measured on the committed solc version with Foundry's default optimizer settings. Different versions and optimizer runs shift the absolute numbers — that is exactly why the suite asserts the orderings in CI rather than hard-coding them."
                  ],
                  [
                    "Micro-benchmarks are not architecture",
                    "The biggest gas wins are structural — fewer storage writes, fewer external calls, less on-chain data — and no pairwise experiment captures them. If an optimization here costs readability in your codebase, the readable version is usually the right one."
                  ]
                ].map(([title, body]) => (
                  <tr key={title}>
                    <td style={{width: 240, textAlign: "left", verticalAlign: "top"}}>{title}</td>
                    <td style={{textAlign: "left", color: "var(--muted)", paddingLeft: 18, lineHeight: 1.6}}>{body}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <footer>
        <span>Shashvat Singham · measured on @ethereumjs/evm, verified in Foundry</span>
        <span>
          <a href={REPO}>github.com/shashvat-singham/gas-lab</a>
        </span>
      </footer>
    </main>
  );
}
