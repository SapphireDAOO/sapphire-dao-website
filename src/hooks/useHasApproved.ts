"use client";

import { useViemReadContract } from "./useViemReadContract";
import { Multisig } from "@/abis/MultiSig";
import { DEFAULT_CHAIN, MULTISIG_CONTRACT } from "@/constants";
import { useChainId } from "wagmi";
import { Address, Hex } from "viem";

export const useHasApproved = (txHash?: Hex, address?: Address) => {
  const chainId = useChainId() || DEFAULT_CHAIN;
  return useViemReadContract<boolean>({
    abi: Multisig as never,
    chainId,
    address: MULTISIG_CONTRACT[chainId],
    functionName: "hasApproved",
    args: txHash && address ? [txHash, address] : undefined,
    enabled: !!txHash && !!address,
    queryKey: ["hasApproved", chainId, txHash, address],
  });
};
