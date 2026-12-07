"use client";

import { useQuery } from "@tanstack/react-query";
import { useConnection } from "wagmi";
import {
  DEFAULT_CHAIN,
  DEFAULT_QUERY_GC_TIME_MS,
  DEFAULT_QUERY_STALE_TIME_MS,
} from "@/constants";
import { fetchProtocolSettings } from "@/services/metrics/subgraphMetrics";

export const useProtocolSettings = () => {
  const { chain } = useConnection();
  const chainId = chain?.id ?? DEFAULT_CHAIN;

  return useQuery({
    queryKey: ["protocol-settings", chainId],
    queryFn: () => fetchProtocolSettings(chainId),
    staleTime: DEFAULT_QUERY_STALE_TIME_MS,
    gcTime: DEFAULT_QUERY_GC_TIME_MS,
  });
};
