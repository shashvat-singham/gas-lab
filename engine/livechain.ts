/**
 * The real world: current gas price on three real networks and the current
 * ETH price, fetched from public endpoints with no API key, so the page can
 * answer the question people actually have — "what will this cost me right
 * now?" — in dollars, per chain, refreshed while you watch.
 */

export type ChainNow = {
  name: string;
  rpc: string;
  gwei: number | null;
  /** L2s charge an L1 data fee on top of execution; we say so instead of
      pretending the execution fee is the whole bill. */
  l2: boolean;
};

const CHAINS: Omit<ChainNow, "gwei">[] = [
  {name: "Ethereum", rpc: "https://ethereum-rpc.publicnode.com", l2: false},
  {name: "Base", rpc: "https://mainnet.base.org", l2: true},
  {name: "Arbitrum", rpc: "https://arb1.arbitrum.io/rpc", l2: true}
];

/** Typical execution gas for the transactions people actually send. The
    transfer figure is the protocol constant; the rest are round numbers in
    the range real transactions land in, labelled as such in the UI. */
export const ACTIONS: {label: string; gas: number; note: string}[] = [
  {label: "ETH transfer", gas: 21_000, note: "protocol constant"},
  {label: "ERC-20 transfer", gas: 65_000, note: "typical"},
  {label: "Uniswap swap", gas: 150_000, note: "typical"},
  {label: "NFT mint", gas: 120_000, note: "typical"},
  {label: "Contract deploy", gas: 1_200_000, note: "typical mid-size contract"}
];

async function gasPriceGwei(rpc: string): Promise<number | null> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    const res = await fetch(rpc, {
      method: "POST",
      headers: {"Content-Type": "application/json"},
      body: JSON.stringify({jsonrpc: "2.0", id: 1, method: "eth_gasPrice", params: []}),
      signal: controller.signal
    });
    clearTimeout(timer);
    const json = await res.json();
    if (!json.result) return null;
    return Number(BigInt(json.result)) / 1e9;
  } catch {
    return null;
  }
}

export async function fetchChains(): Promise<ChainNow[]> {
  return Promise.all(
    CHAINS.map(async chain => ({...chain, gwei: await gasPriceGwei(chain.rpc)}))
  );
}

/** ETH/USD spot — Coinbase first, Binance as fallback; null if both fail so
    the UI can say "price unavailable" rather than show a stale guess. */
export async function fetchEthUsd(): Promise<number | null> {
  try {
    const res = await fetch("https://api.coinbase.com/v2/prices/ETH-USD/spot");
    const json = await res.json();
    const value = Number(json?.data?.amount);
    if (Number.isFinite(value) && value > 0) return value;
  } catch {
    /* fall through to Binance */
  }
  try {
    const res = await fetch("https://api.binance.com/api/v3/ticker/price?symbol=ETHUSDT");
    const json = await res.json();
    const value = Number(json?.price);
    if (Number.isFinite(value) && value > 0) return value;
  } catch {
    /* both down */
  }
  return null;
}
