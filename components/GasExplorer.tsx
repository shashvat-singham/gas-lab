"use client";

/**
 * Runs the full experiment suite in an in-browser EVM on mount, then renders
 * each belief as a measured pair with a dollar figure attached. Gas price and
 * ETH price are inputs, not assumptions — the reader prices the difference for
 * their own chain conditions.
 */
import {useEffect, useMemo, useState} from "react";
import type {LabReport} from "../engine/experiments";

const fmt = (x: number) => x.toLocaleString("en-US", {maximumFractionDigits: 0});

function usd(gas: number, gwei: number, eth: number): number {
  return gas * gwei * 1e-9 * eth;
}

function GasBar({label, gas, max, accent}: {label: string; gas: number; max: number; accent: boolean}) {
  const width = Math.max((gas / max) * 100, 2);
  return (
    <div style={{marginBottom: 8}}>
      <div style={{display: "flex", justifyContent: "space-between", fontSize: 12, marginBottom: 3}}>
        <span style={{color: accent ? "var(--accent)" : "var(--muted)"}}>{label}</span>
        <span style={{fontFamily: "var(--mono)", color: accent ? "var(--accent)" : "var(--text)"}}>{fmt(gas)} gas</span>
      </div>
      <div style={{height: 8, background: "var(--panel-2)", borderRadius: 4, overflow: "hidden"}}>
        <div
          style={{
            width: `${width}%`,
            height: "100%",
            borderRadius: 4,
            background: accent ? "var(--accent)" : "var(--dim)",
            opacity: accent ? 0.95 : 0.55,
            transition: "width 0.6s cubic-bezier(0.16,1,0.3,1)"
          }}
        />
      </div>
    </div>
  );
}

function MemoryChart({points}: {points: {offsetKb: number; gas: number}[]}) {
  const W = 640;
  const H = 260;
  const PAD = {l: 64, r: 20, t: 16, b: 40};
  const xMax = Math.max(...points.map(p => p.offsetKb));
  const yMax = Math.max(...points.map(p => p.gas)) * 1.06;
  const x = (v: number) => PAD.l + (v / xMax) * (W - PAD.l - PAD.r);
  const y = (v: number) => PAD.t + (1 - v / yMax) * (H - PAD.t - PAD.b);
  const path = points.map((p, i) => `${i === 0 ? "M" : "L"}${x(p.offsetKb).toFixed(1)},${y(p.gas).toFixed(1)}`).join(" ");
  const yTicks = [0, 0.5, 1, 1.5, 2].map(m => m * 1e6).filter(v => v < yMax);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{width: "100%", display: "block"}} role="img" aria-label="Gas versus memory offset touched">
      {yTicks.map(v => (
        <g key={v}>
          <line x1={PAD.l} x2={W - PAD.r} y1={y(v)} y2={y(v)} stroke="var(--line-soft)" />
          <text x={PAD.l - 8} y={y(v) + 3} textAnchor="end">{v === 0 ? "0" : `${(v / 1e6).toFixed(1)}M`}</text>
        </g>
      ))}
      {[0, 256, 512, 1024].map(v => (
        <text key={v} x={x(v)} y={H - PAD.b + 15} textAnchor="middle">{v} KB</text>
      ))}
      <text x={PAD.l} y={H - 6}>highest memory offset touched</text>
      <text x={14} y={PAD.t + 6} transform={`rotate(-90 14 ${PAD.t + 6})`}>gas</text>
      <path d={path} fill="none" stroke="var(--accent)" strokeWidth="2" />
      {points.map(p => (
        <circle key={p.offsetKb} cx={x(p.offsetKb)} cy={y(p.gas)} r="3.5" fill="var(--panel)" stroke="var(--accent)" strokeWidth="2">
          <title>{`${p.offsetKb} KB → ${fmt(p.gas)} gas`}</title>
        </circle>
      ))}
    </svg>
  );
}

export default function GasExplorer() {
  const [report, setReport] = useState<LabReport | null>(null);
  const [progress, setProgress] = useState("starting the EVM…");
  const [gwei, setGwei] = useState(1);
  const [eth, setEth] = useState(4000);
  const [scale, setScale] = useState(1_000_000);

  useEffect(() => {
    let alive = true;
    (async () => {
      const {runAllExperiments} = await import("../engine/experiments");
      const result = await runAllExperiments(label => {
        if (alive) setProgress(label);
      });
      if (alive) setReport(result);
    })();
    return () => {
      alive = false;
    };
  }, []);

  const savings = useMemo(() => {
    if (!report) return [];
    return report.experiments.map(e => ({...e, diff: e.costly.gas - e.cheap.gas}));
  }, [report]);

  if (!report) {
    return (
      <div className="panel">
        <div className="panel-body" style={{textAlign: "center", padding: 48, color: "var(--dim)"}}>
          <span className="spinner" />
          deploying the contract and running every experiment in your browser — {progress}
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="stats" style={{border: "1px solid var(--line)", borderRadius: 14, overflow: "hidden", marginBottom: 18}}>
        <div className="stat">
          <div className="stat-label">experiments run</div>
          <div className="stat-value accent">{report.experiments.length + 1}</div>
        </div>
        <div className="stat">
          <div className="stat-label">deploy gas (measured)</div>
          <div className="stat-value">{fmt(report.deployGas)}</div>
        </div>
        <div className="stat">
          <div className="stat-label">runtime bytecode</div>
          <div className="stat-value">{fmt(report.runtimeBytes)} B</div>
        </div>
        <div className="stat">
          <div className="stat-label">gas price · $/ETH</div>
          <div className="stat-value" style={{display: "flex", gap: 6, alignItems: "center", fontSize: 14}}>
            <input type="number" value={gwei} min={0} step={0.1} style={{width: 62, padding: "3px 6px"}} onChange={e => setGwei(Math.max(0, Number(e.target.value)))} />
            gwei ·
            <input type="number" value={eth} min={0} step={100} style={{width: 74, padding: "3px 6px"}} onChange={e => setEth(Math.max(0, Number(e.target.value)))} />
          </div>
        </div>
        <div className="stat">
          <div className="stat-label">ops at scale</div>
          <div className="stat-value" style={{fontSize: 14}}>
            <select
              value={scale}
              onChange={e => setScale(Number(e.target.value))}
              style={{fontFamily: "var(--mono)", fontSize: 13, color: "var(--text)", background: "#0a0e14", border: "1px solid var(--line)", borderRadius: 6, padding: "4px 6px"}}
            >
              <option value={1000}>1 thousand</option>
              <option value={1_000_000}>1 million</option>
              <option value={100_000_000}>100 million</option>
            </select>
          </div>
        </div>
      </div>

      <div className="compare">
        {savings.map(e => (
          <div key={e.id} className="panel fade-in">
            <div className="panel-head">
              <span className="panel-title">{e.title}</span>
              <span className="row" style={{alignItems: "center", gap: 6}}>
                <span className="pill">{e.unit}</span>
                <span className="pill good">−{fmt(e.diff)} gas</span>
              </span>
            </div>
            <div className="panel-body">
              <div style={{fontSize: 13.5, color: "var(--text)", marginBottom: 12, lineHeight: 1.5}}>{e.belief}</div>
              <GasBar label={e.cheap.label} gas={e.cheap.gas} max={e.costly.gas} accent />
              <GasBar label={e.costly.label} gas={e.costly.gas} max={e.costly.gas} accent={false} />
              <div className="note" style={{marginTop: 10}}>{e.mechanism}</div>
              <div style={{marginTop: 10, paddingTop: 10, borderTop: "1px solid var(--line-soft)", display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap"}}>
                <span className="note" style={{maxWidth: "70%"}}>
                  <span style={{color: "var(--accent)"}}>verdict · </span>
                  {e.verdict}
                </span>
                {/* Only per-call differences scale with operation count; a
                    deploy-time cost is paid exactly once, so quoting it per
                    million operations would be a lie. */}
                <span style={{fontFamily: "var(--mono)", fontSize: 12, color: "var(--warn)", whiteSpace: "nowrap"}}>
                  {e.unit === "gas to deploy"
                    ? `$${usd(e.diff, gwei, eth).toFixed(2)} once, at deploy`
                    : `$${usd(e.diff * scale, gwei, eth).toLocaleString("en-US", {maximumFractionDigits: 0})} / ${
                        scale === 1000 ? "1k" : scale === 1_000_000 ? "1M" : "100M"
                      } ops`}
                </span>
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="panel" style={{marginTop: 18}}>
        <div className="panel-head">
          <span className="panel-title">the quadratic one — memory expansion, measured</span>
        </div>
        <div className="panel-body">
          <MemoryChart points={report.memoryCurve} />
          <div className="note" style={{marginTop: 8}}>
            One MLOAD at increasing offsets. Memory costs 3 gas per word plus a quadratic term
            (words²/512, EIP-defined since Frontier) — linear until roughly 32 KB, then the square
            takes over: touching offset 1 MB costs {fmt(report.memoryCurve[report.memoryCurve.length - 1].gas)} gas
            before doing any work at all. This is why unbounded ABI decoding and giant in-memory
            arrays are a denial-of-service surface, not just a cost problem.
          </div>
        </div>
      </div>
    </>
  );
}
