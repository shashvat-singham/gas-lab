"use client";

/**
 * The product half of the page: what common transactions cost right now, in
 * dollars, on three real networks — live gas prices and the live ETH price,
 * refreshed on a timer. "Use my live numbers" pushes the current mainnet
 * conditions into the measurement section below, so the experiments price
 * themselves at reality instead of a default.
 */
import {useCallback, useEffect, useState} from "react";
import {fetchChains, fetchEthUsd, ACTIONS, type ChainNow} from "../engine/livechain";

const REFRESH_MS = 20_000;

function money(x: number): string {
  if (x >= 0.995) return `$${x.toFixed(2)}`;
  if (x >= 0.01) return `$${x.toFixed(2)}`;
  return `$${x.toFixed(4)}`;
}

export default function LiveCost({onAdopt}: {onAdopt: (gwei: number, eth: number) => void}) {
  const [chains, setChains] = useState<ChainNow[] | null>(null);
  const [ethUsd, setEthUsd] = useState<number | null>(null);
  const [asOf, setAsOf] = useState<string>("");
  const [refreshing, setRefreshing] = useState(false);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    const [nextChains, nextEth] = await Promise.all([fetchChains(), fetchEthUsd()]);
    setChains(nextChains);
    setEthUsd(nextEth);
    setAsOf(new Date().toLocaleTimeString());
    setRefreshing(false);
  }, []);

  useEffect(() => {
    void refresh();
    const timer = setInterval(() => void refresh(), REFRESH_MS);
    return () => clearInterval(timer);
  }, [refresh]);

  const mainnet = chains?.find(c => c.name === "Ethereum");

  return (
    <div className="panel" style={{marginBottom: 18}}>
      <div className="panel-head">
        <span className="panel-title">right now, on the real networks — live gas × live ETH price</span>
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
