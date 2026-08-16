"use client";

/**
 * One live feed, many subscribers. The hero and the lab both want the same
 * three gas prices and the same ETH price, so this hook keeps a single
 * module-level store with a single ~20s refresh cycle — however many
 * components subscribe, the public RPCs get asked once per cycle.
 */
import {useEffect, useState} from "react";
import {fetchChains, fetchEthUsd, type ChainNow} from "../engine/livechain";

export const REFRESH_MS = 20_000;

export type LiveNow = {
  chains: ChainNow[] | null;
  ethUsd: number | null;
  /** epoch ms of the last completed fetch — null until the first one lands */
  fetchedAt: number | null;
  refreshing: boolean;
};

let state: LiveNow = {chains: null, ethUsd: null, fetchedAt: null, refreshing: false};
const listeners = new Set<(next: LiveNow) => void>();
let timer: ReturnType<typeof setInterval> | null = null;

function emit(patch: Partial<LiveNow>) {
  state = {...state, ...patch};
  listeners.forEach(fn => fn(state));
}

async function refresh() {
  emit({refreshing: true});
  const [chains, ethUsd] = await Promise.all([fetchChains(), fetchEthUsd()]);
  emit({chains, ethUsd, fetchedAt: Date.now(), refreshing: false});
}

export function useLiveNow(): LiveNow {
  const [snap, setSnap] = useState<LiveNow>(state);

  useEffect(() => {
    listeners.add(setSnap);
    setSnap(state);
    if (!timer) {
      void refresh();
      timer = setInterval(() => void refresh(), REFRESH_MS);
    }
    return () => {
      listeners.delete(setSnap);
      if (listeners.size === 0 && timer) {
        clearInterval(timer);
        timer = null;
      }
    };
  }, []);

  return snap;
}
