"use client";

import { useContext, useEffect, useMemo, useRef, useState } from "react";
import { useConnection, useChainId, usePublicClient } from "wagmi";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { isUserRejection, WALLET_CANCELLED } from "@/lib/walletErrors";
import { formatEther, parseEther, type Hash } from "viem";
import {
  ContractActionsContext,
  ContractLoadingContext,
  InvoiceStateContext,
} from "@/context/contract-context";
import { DEFAULT_CHAIN, MAX_NOTE_LENGTH, ZERO_ADDRESS } from "@/constants";
import type { TokenData } from "@/model/model";
import { formatDurationSeconds } from "@/utils";
import { useGetInvoiceData } from "@/hooks/useGetInvoiceData";
import { useEscrowHoldPeriod } from "@/hooks/useEscrowHoldPeriod";
import { useInvoiceNotes, ThreadNote } from "@/hooks/useInvoiceNotes";
import { fetchNotePublicKey, useNoteKeys } from "@/hooks/useNoteKeys";
import { useViemBalance } from "@/hooks/useViemBalance";
import { useUsdPrice } from "@/hooks/useUsdPrice";
import { sealNote } from "@/lib/noteCrypto";
import { Textarea } from "@/components/ui/textarea";
import { NoteLength } from "@/components/NoteLength";
import { MessagingKey } from "@/components/action-components/notes/MessagingKey";
import {
  BackLink,
  CheckoutHeader,
} from "@/components/action-components/checkout/CheckoutHeader";
import {
  PaymentShell,
  ShellMessage,
  TextLink,
} from "@/components/action-components/checkout/CheckoutLayout";
import PaymentSteps from "@/components/action-components/checkout/PaymentSteps";
import NetworkSwitcher from "@/components/wallet/NetworkSwitcher";
import {
  RedirectNotice,
  useRedirectCountdown,
} from "@/components/action-components/checkout/RedirectNotice";

const ETH: TokenData = { id: ZERO_ADDRESS, name: "ETH", decimals: 18 };

export const dashboardLinks = (
  <>
    <BackLink href="/dashboard?tab=buyer" label="Dashboard" />
    <NetworkSwitcher
      className="mt-2 h-8 text-stone-900"
      menuClassName="classic-theme"
    />
  </>
);

type InvoiceLike = {
  id?: string | number | bigint;
  price?: string | number | bigint;
  amount?: string | number | bigint;
  invoiceNonce?: string | number | bigint;
  status?: string | number;
};

const getInvoiceSeller = (invoice: unknown) => {
  const item = invoice as
    { seller?: unknown; [index: number]: unknown } | undefined;
  if (typeof item?.seller === "string" && item.seller) return item.seller;

  // ISimplePaymentProcessor.Invoice tuple index 9 is seller.
  const tupleSeller = item?.[9];
  return typeof tupleSeller === "string" && tupleSeller
    ? tupleSeller
    : undefined;
};

/** ISimplePaymentProcessor.Invoice as read from the contract. */
type OnChainInvoice =
  | {
      state?: number | bigint;
      buyer?: string;
      [index: number]: unknown;
    }
  | undefined;

// The struct's `state`, falling back to tuple index 6.
const readState = (invoice: OnChainInvoice) => {
  const raw = invoice?.state ?? (invoice?.[6] as number | bigint | undefined);
  return raw === undefined ? undefined : Number(raw);
};

/** `CREATED` in Simple.sol, the only state the contract takes payment in. */
const STATE_CREATED = 1;

const STATE_LABELS: Record<number, string> = {
  0: "not found",
  1: "awaiting payment",
  2: "paid",
  3: "accepted",
  4: "rejected",
  5: "canceled",
  6: "refunded",
  7: "released",
  8: "closed",
};

// Read from the contract the price is wei; the app's
// own invoice records hold it as an ETH string.
const toWei = (price: InvoiceLike["price"]): bigint | undefined => {
  try {
    if (typeof price === "bigint") return price;
    if (typeof price === "string" || typeof price === "number") {
      return parseEther(price.toString());
    }
  } catch {
    // Unparseable: treated as missing.
  }
  return undefined;
};

const PayFlow = ({ invoiceId }: { invoiceId: bigint }) => {
  const { address } = useConnection();
  const chainId = useChainId() || DEFAULT_CHAIN;
  const publicClient = usePublicClient();
  const router = useRouter();

  const { makeInvoicePayment, watchInvoiceEvents, watchInvoiceStatus } =
    useContext(ContractActionsContext);
  const isLoading = useContext(ContractLoadingContext);
  const { invoiceData } = useContext(InvoiceStateContext);

  const { data: fetchedInvoice, isLoading: isLoadingInvoice } =
    useGetInvoiceData(invoiceId);
  const onChain = fetchedInvoice as OnChainInvoice;
  const chainState = readState(onChain);
  const { data: holdPeriodSeconds } = useEscrowHoldPeriod();
  const { notes: invoiceNotes } = useInvoiceNotes(invoiceId);
  const noteKeys = useNoteKeys();
  // Followed live only while the wallet is short, so the
  // page can move on when the funds arrive.
  const [isShort, setIsShort] = useState(false);
  const { data: balance } = useViemBalance({
    address,
    chainId,
    watchBlock: isShort,
    refetchOnWindowFocus: true,
  });
  const { data: usdPerEth, dataUpdatedAt: rateUpdatedAt } = useUsdPrice("ETH");

  const [paymentNote, setPaymentNote] = useState("");
  const [shareNote, setShareNote] = useState(false);
  const [paid, setPaid] = useState(false);
  const paymentSubmittedRef = useRef(false);

  useEffect(() => watchInvoiceEvents?.("simple"), [watchInvoiceEvents]);

  const liveInvoice = useMemo(
    () =>
      invoiceData.find(
        (inv) => inv.invoiceId?.toString() === invoiceId.toString(),
      ),
    [invoiceData, invoiceId],
  );

  const invoiceLike = (liveInvoice ?? fetchedInvoice) as
    InvoiceLike | undefined;
  const invoiceSeller =
    getInvoiceSeller(liveInvoice) ?? getInvoiceSeller(fetchedInvoice);
  const amount = toWei(invoiceLike?.price);

  useEffect(
    () =>
      setIsShort(
        amount !== undefined && balance !== undefined && balance < amount,
      ),
    [amount, balance],
  );

  const reference = useMemo(() => {
    const fetched = fetchedInvoice as
      | ({ invoiceNonce?: string | number | bigint } & {
          [index: number]: unknown;
        })
      | undefined;
    // Tuple fallback: index 0 is invoiceNonce. The app's Invoice.id holds the nonce.
    const nonce =
      fetched?.invoiceNonce ??
      (fetched?.[0] as string | number | bigint | undefined) ??
      invoiceLike?.invoiceNonce ??
      invoiceLike?.id;
    return nonce === undefined || nonce === null ? undefined : String(nonce);
  }, [fetchedInvoice, invoiceLike]);

  const sharedCreatorNote = useMemo(() => {
    const creator = invoiceSeller?.toLowerCase();
    if (!creator) return undefined;

    return invoiceNotes
      .filter((note) => note.share && note.author?.toLowerCase() === creator)
      .reduce<ThreadNote | undefined>((earliest, note) => {
        if (!earliest) return note;
        try {
          return BigInt(note.noteId) < BigInt(earliest.noteId)
            ? note
            : earliest;
        } catch {
          return earliest;
        }
      }, undefined);
  }, [invoiceNotes, invoiceSeller]);

  const statusValue = invoiceLike?.status;
  const normalizedStatus =
    statusValue === undefined || statusValue === null
      ? undefined
      : String(statusValue).toUpperCase();
  const [liveStatus, setLiveStatus] = useState(normalizedStatus);

  useEffect(() => setLiveStatus(normalizedStatus), [normalizedStatus]);
  useEffect(
    () => watchInvoiceStatus?.(invoiceId, (status) => setLiveStatus(status)),
    [invoiceId, watchInvoiceStatus],
  );

  // Live events can move the invoice on before the contract read refreshes.
  const movedOn =
    liveStatus !== undefined &&
    liveStatus !== "AWAITING PAYMENT" &&
    liveStatus !== "CREATED" &&
    liveStatus !== "1";
  // The contract is the source of truth: payable only while it's awaiting payment.
  const stateKnown = chainState !== undefined;
  const canPay = chainState === STATE_CREATED && !movedOn;

  const userIsCreator = Boolean(
    address &&
    invoiceSeller &&
    address.toLowerCase() === invoiceSeller.toLowerCase(),
  );

  const invoiceBuyer = onChain?.buyer ?? (onChain?.[10] as string | undefined);
  const userIsBuyer = Boolean(
    address &&
    invoiceBuyer &&
    address.toLowerCase() === invoiceBuyer.toLowerCase(),
  );

  // A settled invoice has nothing to pay; its parties follow it on the dashboard.
  const redirectsWhenSettled = userIsCreator || userIsBuyer;
  useEffect(() => {
    if (!stateKnown || canPay || paid || !redirectsWhenSettled) return;
    if (isLoading === "makeInvoicePayment" || paymentSubmittedRef.current) {
      return;
    }
    router.push(`/dashboard?tab=${userIsCreator ? "seller" : "buyer"}`);
  }, [
    stateKnown,
    canPay,
    paid,
    redirectsWhenSettled,
    isLoading,
    userIsCreator,
    router,
  ]);

  const countdown = useRedirectCountdown(paid, () =>
    router.push("/dashboard?tab=buyer"),
  );

  const pay = async (onSubmitted: (hash: Hash) => void) => {
    if (amount === undefined) {
      toast.error("Invoice is missing its price.");
      return false;
    }

    try {
      let storageRef = "0x";
      const trimmedNote = paymentNote.trim();
      if (trimmedNote) {
        const { keys, rejected } = await noteKeys.unlockWithResult();
        if (!keys) {
          if (rejected) toast(WALLET_CANCELLED);
          else toast.error("Enable messaging to attach a note.");
          return false;
        }

        const readers = [keys.publicKey];
        if (shareNote && invoiceSeller) {
          const sellerKey = await fetchNotePublicKey(
            publicClient as never,
            chainId,
            invoiceSeller as `0x${string}`,
          );
          if (!sellerKey) {
            toast.error(
              "The invoice creator has not published a messaging key, so they could not read this note.",
            );
            return false;
          }
          readers.push(sellerKey);
        }
        storageRef = sealNote(trimmedNote, readers);
      }

      paymentSubmittedRef.current = true;
      const success = await makeInvoicePayment(
        amount,
        invoiceId,
        storageRef,
        shareNote,
        onSubmitted,
      );
      if (success) setPaid(true);
      else paymentSubmittedRef.current = false;
      return success;
    } catch (err) {
      paymentSubmittedRef.current = false;
      if (isUserRejection(err)) {
        toast(WALLET_CANCELLED);
        return false;
      }
      console.error("Payment failed:", err);
      toast.error("Payment failed. Please try again.");
      return false;
    }
  };

  const stateLabel = movedOn
    ? liveStatus!.toLowerCase().replace(/_/g, " ")
    : chainState !== undefined
      ? STATE_LABELS[chainState]
      : undefined;

  const blocked = userIsCreator
    ? {
        title: "This is your own invoice",
        body: (
          <p>
            You can&apos;t pay an invoice you created. Share its payment link
            with your buyer.
          </p>
        ),
        status: "Created by you",
      }
    : !canPay && !paymentSubmittedRef.current
      ? {
          title: "This invoice can't be paid",
          body: (
            <>
              <p>
                {stateLabel
                  ? `It's currently ${stateLabel}, so it can't be paid.`
                  : "It's no longer open for payment."}
              </p>
              {redirectsWhenSettled && (
                <RedirectNotice destination="your dashboard" />
              )}
            </>
          ),
          status: stateLabel ? `Invoice ${stateLabel}` : "Not payable",
        }
      : undefined;

  const holdNote =
    holdPeriodSeconds === undefined
      ? undefined
      : holdPeriodSeconds > 0
        ? `The payment is held in escrow for ${formatDurationSeconds(holdPeriodSeconds)} once the seller accepts, then released to them.`
        : "No hold period: your payment goes to the seller as soon as they accept it.";

  return (
    <PaymentShell>
      <CheckoutHeader
        links={dashboardLinks}
        amountDue={{
          priceUsd:
            amount !== undefined && typeof usdPerEth === "number"
              ? Number(formatEther(amount)) * usdPerEth
              : undefined,
          billedInUsd: false,
          reference,
          amount,
          token: ETH,
          rateUpdatedAt,
          sellers: invoiceSeller ? [invoiceSeller] : undefined,
        }}
      />
      <main>
        {!stateKnown && !paymentSubmittedRef.current ? (
          <ShellMessage>
            {isLoadingInvoice
              ? "Checking the invoice…"
              : "Couldn't load this invoice. Refresh the page to try again."}
          </ShellMessage>
        ) : (
          <PaymentSteps
            symbol={ETH.name}
            decimals={ETH.decimals}
            isNative
            amount={amount}
            balance={balance}
            blocked={blocked}
            paying={isLoading === "makeInvoicePayment"}
            onPay={pay}
            payDetails={
              <>
                {holdNote && (
                  <p className="bg-blue-900/5 px-3 py-2 text-stone-800">{holdNote}</p>
                )}
                {sharedCreatorNote && (
                  <div className="rounded-xl bg-white/70 p-3">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-stone-500">
                      Note from the seller
                    </p>
                    <p className="mt-1 text-stone-800">
                      {sharedCreatorNote.message}
                    </p>
                  </div>
                )}
                <div className="space-y-2">
                  <label
                    htmlFor="paymentNote"
                    className="block font-medium text-stone-900"
                  >
                    Add a note{" "}
                    <span className="text-stone-400">(optional)</span>
                  </label>
                  <MessagingKey />
                  <Textarea
                    id="paymentNote"
                    value={paymentNote}
                    onChange={(e) => setPaymentNote(e.target.value)}
                    placeholder="A note about this payment"
                    className="min-h-20 border-stone-300 bg-white/70 text-xs sm:text-sm"
                    maxLength={MAX_NOTE_LENGTH}
                  />
                  <NoteLength value={paymentNote} />
                  <label className="flex items-start gap-2 text-[11px] text-stone-500 sm:text-xs">
                    <input
                      type="checkbox"
                      checked={shareNote}
                      onChange={(e) => setShareNote(e.target.checked)}
                      className="mt-0.5 h-3.5 w-3.5 shrink-0"
                    />
                    <span>
                      Share the note with the seller. If left unchecked, only
                      you can read it.
                    </span>
                  </label>
                </div>
              </>
            }
            paidDetails={
              <>
                {holdNote && <p>{holdNote}</p>}
                <RedirectNotice
                  destination="your dashboard"
                  seconds={countdown}
                />
              </>
            }
            exitLinks={
              <TextLink
                href={`/dashboard?tab=${userIsCreator ? "seller" : "buyer"}`}
              >
                Go to dashboard
              </TextLink>
            }
          />
        )}
      </main>
    </PaymentShell>
  );
};

export default PayFlow;
