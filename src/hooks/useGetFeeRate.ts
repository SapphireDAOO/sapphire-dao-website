import { DEFAULT_CHAIN, PAYMENT_PROCESSOR_STORAGE } from "@/constants";

import { useChainId } from "wagmi";
import { PaymentProcessorStorage } from "@/abis/PaymentProcessorStorage";
import { useViemReadContract } from "./useViemReadContract";
import { ONE_DAY_MS } from "@/constants";

/** Pass `enabled: false` to hold the read until the rate is needed. */
export const useGetFeeRate = ({
  enabled = true,
}: { enabled?: boolean } = {}) => {
  const chainId = useChainId() || DEFAULT_CHAIN;

  const { data, refetch, isLoading } = useViemReadContract({
    abi: PaymentProcessorStorage,
    chainId,
    address: PAYMENT_PROCESSOR_STORAGE[chainId],
    functionName: "FEE_RATE",
    enabled,
    // A constant in the contract, so one read lasts.
    staleTime: ONE_DAY_MS,
  });

  return { data, refetch, isLoading };
};
