"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { toast } from "sonner";
import { useChainId, useConnection, useSignMessage } from "wagmi";
import { BaseError, type Address } from "viem";
import { useMountReconnectSettled } from "@/hooks/useMountReconnectSettled";
import { isUserRejection } from "@/lib/walletErrors";
import { signsInAnotherApp } from "@/lib/walletApp";
import {
  SessionRejectedError,
  clearSession,
  readSession,
  signIn,
  type SignInSession,
} from "@/services/auth";

export type SignInStatus =
  | "connecting"
  | "walletPending"
  | "disconnected"
  | "unsupported"
  | "wrongNetwork"
  | "signingIn"
  | "signedOut"
  | "signedIn";

type SignInContextValue = {
  status: SignInStatus;
  /** Prompts the connected wallet to sign in, e.g. after declining. */
  signIn: () => void;
  /** Retries once with a fresh sign-in when the API refuses a stored token. */
  withSession: <T>(send: (token: string) => Promise<T>) => Promise<T>;
};

const SignInContext = createContext<SignInContextValue | null>(null);

const describe = (error: unknown) => {
  if (isUserRejection(error)) return "Sign-in was declined.";
  const reason =
    error instanceof BaseError
      ? error.shortMessage
      : error instanceof Error
        ? error.message
        : "";
  return reason ? `Could not sign in: ${reason}` : "Could not sign in.";
};

// The API only accepts EOA signatures, so a Safe can't sign in.
const SMART_WALLET_CONNECTORS = new Set(["safe"]);

// Module-level, so a remounted provider can't open a second prompt, and one at
// a time, so an account change waits for the open prompt instead of stacking.
let pendingSignIn: { key: string; attempt: Promise<string> } | null = null;
// Prompted once per account per tab on connect; the gate offers a retry.
const prompted = new Set<string>();

// A wallet app's answer can be lost while a phone browser is in the
// background; after this long the gate offers to connect again.
const WALLET_WAIT_MS = 4_000;

const SignInProvider = ({
  children,
  promptOnConnect = true,
}: {
  children: ReactNode;
  /** Off where signing in isn't needed, e.g. checkout. */
  promptOnConnect?: boolean;
}) => {
  const {
    address,
    chain,
    connector,
    isConnected,
    status: accountStatus,
  } = useConnection();
  const appChainId = useChainId();
  const { mutateAsync: signMessageAsync } = useSignMessage();
  const reconnectSettled = useMountReconnectSettled();

  // `chain` is only set on a configured network, and each network's API
  // signs in for that network only. A reconnecting wallet is on the app's.
  const chainId =
    chain?.id ?? (accountStatus === "reconnecting" ? appChainId : undefined);
  const isSmartWallet = SMART_WALLET_CONNECTORS.has(connector?.id ?? "");
  const canSignIn = Boolean(isConnected && address && chainId && !isSmartWallet);
  const accountKey =
    address && chainId ? `${chainId}:${address.toLowerCase()}` : undefined;

  // Storage is read after mount so the first render matches the static export.
  const [mounted, setMounted] = useState(false);
  const [current, setCurrent] = useState<{
    key: string;
    session: SignInSession | null;
  } | null>(null);
  const [signingInFor, setSigningInFor] = useState<string | null>(null);

  useEffect(() => setMounted(true), []);

  const awaitingWallet =
    accountStatus === "connecting" || accountStatus === "reconnecting";
  // A remembered address can show while its wallet reconnects; signing waits.
  const walletReady = accountStatus === "connected";
  const [waitedLong, setWaitedLong] = useState(false);
  useEffect(() => {
    setWaitedLong(false);
    if (!awaitingWallet) return;
    const timer = setTimeout(() => setWaitedLong(true), WALLET_WAIT_MS);
    return () => clearTimeout(timer);
  }, [awaitingWallet]);

  useEffect(() => {
    setCurrent(
      address && accountKey
        ? { key: accountKey, session: readSession(address, chainId) }
        : null,
    );
  }, [accountKey, address, chainId]);

  // Ignored if the wallet has moved on to another account or network meanwhile.
  const syncSession = useCallback((account: Address, onChain: number) => {
    const key = `${onChain}:${account.toLowerCase()}`;
    setCurrent((prev) =>
      prev?.key === key ? { key, session: readSession(account, onChain) } : prev,
    );
  }, []);

  const session = current?.key === accountKey ? current?.session : undefined;

  useEffect(() => {
    if (!session || !address || !chainId) return;
    const timer = setTimeout(
      () => syncSession(address, chainId),
      Math.max(0, session.expiresAt - Date.now()),
    );
    return () => clearTimeout(timer);
  }, [address, chainId, session, syncSession]);

  const requestToken = useCallback(
    (account: Address, onChain: number): Promise<string> => {
      const key = `${onChain}:${account.toLowerCase()}`;
      if (pendingSignIn?.key === key) return pendingSignIn.attempt;
      const previous = pendingSignIn?.attempt.catch(() => undefined);

      setSigningInFor(key);
      const attempt: Promise<string> = Promise.resolve(previous)
        .then(
          () =>
            readSession(account, onChain)?.token ??
            signIn({
              address: account,
              chainId: onChain,
              signMessage: (message) => signMessageAsync({ account, message }),
            }).then((session) => session.token),
        )
        .finally(() => {
          if (pendingSignIn?.attempt === attempt) pendingSignIn = null;
          setSigningInFor((prev) => (prev === key ? null : prev));
          syncSession(account, onChain);
        });
      pendingSignIn = { key, attempt };
      return attempt;
    },
    [signMessageAsync, syncSession],
  );

  const promptSignIn = useCallback(
    (account: Address, onChain: number) => {
      requestToken(account, onChain).catch((error) => {
        if (isUserRejection(error)) return;
        console.error("Sign-in failed", error);
        toast.error(describe(error));
      });
    },
    [requestToken],
  );

  useEffect(() => {
    if (!promptOnConnect || !walletReady || !canSignIn || !address || !chainId)
      return;
    // There the gate's Sign in button starts it instead.
    if (signsInAnotherApp()) return;
    const key = `${chainId}:${address.toLowerCase()}`;
    if (prompted.has(key) || readSession(address, chainId)) return;
    prompted.add(key);
    promptSignIn(address, chainId);
  }, [address, canSignIn, chainId, promptOnConnect, promptSignIn, walletReady]);

  const signInNow = useCallback(() => {
    if (canSignIn && address && chainId) promptSignIn(address, chainId);
  }, [address, canSignIn, chainId, promptSignIn]);

  const withSession = useCallback(
    async <T,>(send: (token: string) => Promise<T>): Promise<T> => {
      if (isSmartWallet) {
        throw new Error(
          "Smart-contract wallets cannot sign in yet. Connect an ordinary wallet instead.",
        );
      }
      if (!canSignIn || !address || !chainId) {
        throw new Error("Connect your wallet on a supported network to sign in.");
      }

      const token = async () => {
        try {
          return await requestToken(address, chainId);
        } catch (error) {
          throw new Error(describe(error));
        }
      };

      const stored = readSession(address, chainId)?.token;
      if (!stored) return send(await token());

      // Only a stored token is retried; a fresh one
      // being refused needs no second signature.
      try {
        return await send(stored);
      } catch (error) {
        if (!(error instanceof SessionRejectedError)) throw error;
        clearSession(address, chainId);
        return send(await token());
      }
    },
    [address, canSignIn, chainId, isSmartWallet, requestToken],
  );

  let status: SignInStatus;
  if (!mounted) {
    status = "connecting";
  } else if (accountStatus === "reconnecting" && accountKey && session) {
    // Already signed in on this device: show the app while the wallet catches up.
    status = "signedIn";
  } else if (!reconnectSettled) {
    status = "connecting";
  } else if (awaitingWallet) {
    status = waitedLong ? "walletPending" : "connecting";
  } else if (!isConnected || !accountKey) {
    status = "disconnected";
  } else if (session === undefined) {
    status = "connecting";
  } else if (session) {
    status = "signedIn";
  } else if (isSmartWallet) {
    status = "unsupported";
  } else if (!chainId) {
    status = "wrongNetwork";
  } else if (signingInFor === accountKey) {
    status = "signingIn";
  } else {
    status = "signedOut";
  }

  const value = useMemo(
    () => ({ status, signIn: signInNow, withSession }),
    [status, signInNow, withSession],
  );

  return (
    <SignInContext.Provider value={value}>{children}</SignInContext.Provider>
  );
};

export const useSignIn = () => {
  const value = useContext(SignInContext);
  if (!value) throw new Error("useSignIn must be used within SignInProvider");
  return value;
};

export default SignInProvider;
