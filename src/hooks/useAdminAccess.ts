"use client";

import { useEffect, useMemo, useState } from "react";
import { type Address } from "viem";
import { useConnection, useChainId } from "wagmi";
import { DEFAULT_CHAIN } from "@/constants";
import { readAdminAccess, writeAdminAccess } from "@/lib/adminAccessCache";
import { useGetEmergencyPauser } from "./useGetEmergencyPauser";
import { useIsSigner } from "./useIsSigner";

export const useAdminAccess = () => {
  const { address, isConnected } = useConnection();
  const chainId = useChainId() || DEFAULT_CHAIN;
  const { data: isSigner, isLoading: isSignerLoading } = useIsSigner(
    address as Address | undefined,
  );
  const { data: emergencyPauser, isLoading: isPauserLoading } =
    useGetEmergencyPauser();

  const isEmergencyPauser = useMemo(() => {
    if (!address || !emergencyPauser) return false;
    return address.toLowerCase() === emergencyPauser.toLowerCase();
  }, [address, emergencyPauser]);

  const isLoading =
    isConnected && (isSignerLoading || isPauserLoading);
  const resolved = isConnected && !isLoading;
  // Admins are the multisig's signers.
  const liveAllowed = Boolean(isSigner);

  // Falls back to the last resolved answer until the RPC
  // reads land, so the Admin entry doesn't pop in late.
  const [remembered, setRemembered] = useState<boolean | undefined>(undefined);

  useEffect(() => {
    setRemembered(readAdminAccess(chainId, address));
  }, [chainId, address]);

  const isAllowed = resolved
    ? liveAllowed
    : isConnected && (remembered ?? false);

  useEffect(() => {
    if (resolved) writeAdminAccess(chainId, address, liveAllowed);
  }, [resolved, chainId, address, liveAllowed]);

  return {
    address,
    walletConnected: isConnected,
    isAllowed,
    isSigner: Boolean(isSigner),
    isEmergencyPauser,
    canAccessGovernance: isAllowed || isEmergencyPauser,
    isLoading,
  };
};
