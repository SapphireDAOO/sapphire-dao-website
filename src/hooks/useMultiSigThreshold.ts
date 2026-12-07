"use client";

import { useEffect } from "react";
import { useChainId, usePublicClient } from "wagmi";
import { Multisig } from "@/abis/MultiSig";
import { DEFAULT_CHAIN, MULTISIG_CONTRACT } from "@/constants";
import { useViemReadContract } from "./useViemReadContract";

export const useMultiSigThreshold = () => {
  const chainId = useChainId() || DEFAULT_CHAIN;
  const address = MULTISIG_CONTRACT[chainId];
  const publicClient = usePublicClient({ chainId });
  const { data, refetch } = useViemReadContract<bigint>({
    abi: Multisig,
    address,
    chainId,
    functionName: "getThreshold",
    queryKey: ["multisig-threshold", chainId, address],
    refetchOnWindowFocus: true,
  });

  useEffect(() => {
    if (!publicClient || !address) return;
    return publicClient.watchContractEvent({
      address,
      abi: Multisig,
      eventName: "ThresholdUpdated",
      onLogs: () => void refetch(),
    });
  }, [publicClient, address, refetch]);

  return data === undefined ? undefined : Number(data);
};
