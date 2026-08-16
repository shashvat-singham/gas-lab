"use client";

/**
 * The full grid behind the hero: every action on every chain at once, from
 * the same shared live feed the hero uses (one fetch cycle, two views).
 * "Use my live numbers" pushes the current mainnet conditions into the
 * measurement section below, so the experiments price themselves at reality
 * instead of a default.
 */
import {ACTIONS} from "../engine/livechain";
import {useLiveNow, REFRESH_MS} from "./useLiveNow";

function money(x: number): string {
  if (x >= 0.01) return `$${x.toFixed(2)}`;
  return `$${x.toFixed(4)}`;
}

export default function LiveCost({onAdopt}: {onAdopt: (gwei: number, eth: number) => void}) {
  const {chains, ethUsd, fetchedAt, refreshing} = useLiveNow();
  const asOf = fetchedAt ? new Date(fetchedAt).toLocaleTimeString() : "";

  const mainnet = chains?.find(c => c.name === "Ethereum");

  return (
    <div className="panel" style={{marginBottom: 18}}>
      <div className="panel-head">
        <span className="panel-title">the full grid — every action on every chain, live</span>
        <span className="row" style={{alignItems: "center", gap: 8}}>
          {refreshing && <span className="spinner" />}
          <span className="note">
            {ethUsd ? `ETH $${ethUsd.toLocaleString("en-US", {maximumFractionDigits: 0})}` : "price unavailable"}
            {asOf ? ` · ${asOf}` : ""} · refreshes every {REFRESH_MS / 1000}s
          </span>
        </span>
      </div>
      <div className="panel-body" style={{overflowX: "auto"}}>
        {!chains ? (
          <div style={{padding: 24, textAlign: "center", color: "var(--dim)"}}>
            <span className="spinner" />
            asking three networks what gas costs right now…
          </div>
        ) : (
          <>
            <table>
              <thead>
                <tr>
                  <th style={{textAlign: "left"}}>network · gas now</th>
                  {ACTIONS.map(a => (
                    <th key={a.label} title={`${a.gas.toLocaleString()} gas — ${a.note}`}>{a.label}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {chains.map(chain => (
                  <tr key={chain.name}>
                    <td style={{textAlign: "left"}}>
                      {chain.name}{" "}
                      <span className="note">
                        {chain.gwei === null
                          ? "· unreachable"
                          : `· ${chain.gwei < 0.01 ? chain.gwei.toFixed(4) : chain.gwei.toFixed(2)} gwei`}
                        {chain.l2 ? " · + L1 data fee" : ""}
                      </span>
                    </td>
                    {ACTIONS.map(a => (
                      <td key={a.label}>
                        {chain.gwei === null || ethUsd === null
                          ? "—"
                          : money(a.gas * chain.gwei * 1e-9 * ethUsd)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
            <div style={{marginTop: 10, display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap", alignItems: "center"}}>
              <span className="note">
                Execution fee only — the typical-gas figures are hoverable, and on Base and Arbitrum
                the L1 data fee comes on top, so read L2 rows as &quot;at least&quot;.
              </span>
              {mainnet?.gwei != null && ethUsd != null && (
                <button className="tiny" onClick={() => onAdopt(mainnet.gwei as number, ethUsd)}>
                  price the experiments below at these live numbers →
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
