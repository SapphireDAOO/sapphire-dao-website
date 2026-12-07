"use client";

import { useViemReadContract } from "./useViemReadContract";
import { Multisig } from "@/abis/MultiSig";
import { DEFAULT_CHAIN, MULTISIG_CONTRACT } from "@/constants";

// Signers change only by a governance vote, so one read lasts an hour.
const SIGNER_STALE_TIME_MS = 60 * 60 * 1_000;
import { useChainId } from "wagmi";
import { Address } from "viem";

export const useIsSigner = (address?: Address) => {
  const chainId = useChainId() || DEFAULT_CHAIN;
  return useViemReadContract<boolean>({
    abi: Multisig as never,
    chainId,
    address: MULTISIG_CONTRACT[chainId],
    functionName: "isSigner",
    args: address ? [address] : undefined,
    enabled: !!address,
    staleTime: SIGNER_STALE_TIME_MS,
  });
};
