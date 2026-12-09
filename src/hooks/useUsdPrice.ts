"use client";

import { useQuery } from "@tanstack/react-query";
import { useChainId } from "wagmi";
import { RATE_WINDOW_MS } from "@/constants";
import { fetchUsdPrices } from "@/services/exchangeRate";

/** For estimates on the dashboard; payment pages keep the 30s rate window. */
export const ESTIMATE_REFRESH_MS = 5 * 60_000;

/** USD per one unit of the token, or null when the API can't price it. */
export const useUsdPrice = (
  symbol: string,
  {
    enabled = true,
    refreshMs = RATE_WINDOW_MS,
  }: { enabled?: boolean; refreshMs?: number } = {},
) => {
  const chainId = useChainId();
  return useQuery({
    queryKey: ["usd-price", chainId, symbol],
    enabled,
    queryFn: async ({ signal }) =>
      (await fetchUsdPrices([symbol], chainId, signal))[symbol] ?? null,
    staleTime: refreshMs,
    refetchInterval: refreshMs,
  });
};
