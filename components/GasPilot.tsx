"use client";

/**
 * The product. Pick the transaction you are about to send, and GasPilot
 * prices it on Ethereum, Base and Arbitrum from the live gas price and the
 * live ETH price — then says which chain is cheapest right now and by how
 * much. Everything on screen is computed from the shared live feed; nothing
 * is hard-coded or cached beyond the ~20s refresh cycle.
 */
import {useEffect, useMemo, useState} from "react";
import {ACTIONS} from "../engine/livechain";
import {useLiveNow, REFRESH_MS} from "./useLiveNow";

function money(x: number): string {
  if (x >= 100) return `$${x.toLocaleString("en-US", {maximumFractionDigits: 0})}`;
  if (x >= 1) return `$${x.toFixed(2)}`;
  if (x >= 0.01) return `$${x.toFixed(3)}`;
  if (x >= 0.0001) return `$${x.toFixed(4)}`;
  return "<$0.0001";
}

function gweiText(g: number): string {
  return `${g < 0.01 ? g.toFixed(4) : g < 1 ? g.toFixed(3) : g.toFixed(2)} gwei`;
}

const CUSTOM = -1;

export default function GasPilot() {
  const {chains, ethUsd, fetchedAt, refreshing} = useLiveNow();
  const [selected, setSelected] = useState(0);
  const [customGas, setCustomGas] = useState(100_000);
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);

  /* Countdown to the next refresh — a 500ms tick against the shared feed's
     last-fetch timestamp, so the badge always agrees with the data. */
  useEffect(() => {
    const tick = () =>
      setSecondsLeft(
        fetchedAt === null ? null : Math.max(0, Math.ceil((fetchedAt + REFRESH_MS - Date.now()) / 1000))
      );
    tick();
    const t = setInterval(tick, 500);
    return () => clearInterval(t);
  }, [fetchedAt]);

  const gasUnits = selected === CUSTOM ? Math.max(0, Math.floor(customGas)) : ACTIONS[selected].gas;

  const priced = useMemo(
    () =>
      chains?.map(chain => ({
        ...chain,
        usd: chain.gwei !== null && ethUsd !== null && gasUnits > 0 ? gasUnits * chain.gwei * 1e-9 * ethUsd : null
      })) ?? null,
    [chains, ethUsd, gasUnits]
  );

  const best = useMemo(() => {
    if (!priced) return null;
    const reachable = priced.filter(c => c.usd !== null);
    if (reachable.length === 0) return null;
    return reachable.reduce((a, b) => ((a.usd as number) <= (b.usd as number) ? a : b));
  }, [priced]);

  const mainnet = priced?.find(c => c.name === "Ethereum") ?? null;

  let reco: React.ReactNode = null;
  if (best && mainnet?.usd != null) {
    if (best.name === "Ethereum") {
      reco = (
        <>
          <strong>Ethereum is the cheapest of the three right now</strong> — no reason to bridge for
          this transaction.
        </>
      );
    } else {
      const pct = (1 - (best.usd as number) / mainnet.usd) * 100;
      const pctText = pct >= 99.5 ? ">99" : `${Math.round(pct)}`;
      reco = (
        <>
          <strong>
            Send on {best.name} — {pctText}% cheaper than Ethereum right now
          </strong>
          <span className="reco-detail">
            {" "}
            ({money(best.usd as number)} vs {money(mainnet.usd)}, before {best.name}&apos;s L1 data fee)
          </span>
        </>
      );
    }
  } else if (best) {
    reco = (
      <>
        <strong>{best.name} is the cheapest chain we can reach right now</strong> — Ethereum is not
        answering, so no comparison against it.
      </>
    );
  }

  return (
    <header className="hero">
      <div className="hero-top">
        <span className="brand">
          Gas<span>Pilot</span>
        </span>
        <span className="live-badge">
          <span className="live-dot" />
          {refreshing || fetchedAt === null
            ? "live · refreshing"
            : `live · refresh in ${secondsLeft ?? "—"}s`}
        </span>
      </div>

      <h1>What will this transaction cost right now?</h1>
      <p className="lede">
        Pick what you&apos;re about to send. GasPilot prices it on Ethereum, Base and Arbitrum from
        the live gas price and the live ETH price — and tells you which chain is cheapest right now.
      </p>

      <div className="action-row" role="tablist" aria-label="Transaction type">
        {ACTIONS.map((action, i) => (
          <button
            key={action.label}
            className={`action-pill${selected === i ? " on" : ""}`}
            onClick={() => setSelected(i)}
            title={`${action.gas.toLocaleString()} gas — ${action.note}`}
          >
            {action.label}
            <span className="action-gas">{action.gas.toLocaleString()}</span>
          </button>
        ))}
        <button
          className={`action-pill${selected === CUSTOM ? " on" : ""}`}
          onClick={() => setSelected(CUSTOM)}
          title="Price any gas amount"
        >
          Custom
        </button>
        {selected === CUSTOM && (
          <span className="custom-gas">
            <input
              type="number"
              min={0}
              step={1000}
              value={customGas}
              onChange={e => setCustomGas(Math.max(0, Number(e.target.value)))}
              aria-label="Custom gas units"
            />
            <span className="note">gas units</span>
          </span>
        )}
      </div>

      <div className="chain-grid">
        {(priced ?? [
          {name: "Ethereum", gwei: null, l2: false, usd: null},
          {name: "Base", gwei: null, l2: true, usd: null},
          {name: "Arbitrum", gwei: null, l2: true, usd: null}
        ]).map(chain => {
          const isBest = best !== null && chain.name === best.name && chain.usd !== null;
          return (
            <div key={chain.name} className={`chain-card${isBest ? " best" : ""}`}>
              <div className="chain-head">
                <span className="chain-name">{chain.name}</span>
                {isBest ? (
                  <span className="pill good">cheapest now</span>
                ) : (
                  chain.l2 && <span className="pill">L2</span>
                )}
              </div>
              {chain.usd === null ? (
                <div className="chain-usd dim">
                  {priced === null ? <span className="spinner" /> : null}
                  {priced === null ? "" : "—"}
                </div>
              ) : (
                <div className="chain-usd fade-in" key={`${chain.name}-${chain.usd.toFixed(6)}`}>
                  {money(chain.usd)}
                </div>
              )}
              <div className="chain-gwei">
                {chain.gwei === null
                  ? priced === null
                    ? "asking the network…"
                    : "unreachable right now"
                  : gweiText(chain.gwei)}
                {chain.l2 && chain.gwei !== null ? " · + L1 data fee" : ""}
              </div>
            </div>
          );
        })}
      </div>

      <div className={`reco${reco ? "" : " waiting"}`} aria-live="polite">
        {reco ?? (
          <>
            <span className="spinner" />
            asking three networks what gas costs right now…
          </>
        )}
      </div>

      <p className="note hero-footnote">
        L2 costs shown are execution fees from the live L2 gas price — Base and Arbitrum add an L1
        data fee on top of them.
        {ethUsd !== null && (
          <span> ETH ${ethUsd.toLocaleString("en-US", {maximumFractionDigits: 0})}.</span>
        )}
      </p>
    </header>
  );
}
