import { PAYMENT_PROCESSOR_STORAGE } from "@/constants";

import { useChainId } from "wagmi";
import { PaymentProcessorStorage } from "@/abis/PaymentProcessorStorage";
import { useViemReadContract } from "./useViemReadContract";
import { BASE_SEPOLIA, ONE_DAY_MS } from "@/constants";

/** Pass `enabled: false` to hold the read until the rate is needed. */
export const useGetFeeRate = ({
  enabled = true,
}: { enabled?: boolean } = {}) => {
  const chainId = useChainId() || BASE_SEPOLIA;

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
