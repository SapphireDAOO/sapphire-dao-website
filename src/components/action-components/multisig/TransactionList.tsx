"use client";
import ExplorerLink from "@/components/ui/explorer-link";

import { useMemo, useState } from "react";
import { type Log } from "viem";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Loader2, ChevronLeft, ChevronRight } from "lucide-react";
import { MultiSigTransaction } from "@/model/multisig";
import {
  decodeMultiSigCalldata,
  decodeCancelTargetHash,
  formatAddress,
  formatTimestamp,
} from "./decodeCalldata";
import TransactionDetail from "./TransactionDetail";
import { useChainId, usePublicClient } from "wagmi";
import { DEFAULT_CHAIN } from "@/constants";
import { useHintedWalletClient } from "@/components/wallet-hint/useHintedWalletClient";
import { proposeCancelMultiSigTransaction } from "@/services/blockchain/MultiSig";

const STATUS_BADGE: Record<string, string> = {
  PROPOSED: "bg-warning/10 text-warning-foreground border-warning/30",
  APPROVED: "bg-primary/10 text-primary border-primary/30",
  EXECUTED: "bg-success/10 text-success-foreground border-success/30",
  CANCELED: "bg-destructive/10 text-destructive border-destructive/30",
};

const CANCEL_PROPOSAL_BADGE: Record<string, string> = {
  PROPOSED: "bg-warning/10 text-warning-foreground border-warning/30",
  APPROVED: "bg-warning/10 text-warning-foreground border-warning/30",
  EXECUTED: "bg-destructive/10 text-destructive border-destructive/30",
};

interface Props {
  transactions: MultiSigTransaction[];
  threshold?: number;
  signerAddresses: string[];
  isSigner: boolean;
  isLoading: boolean;
  page: number;
  hasNextPage: boolean;
  onNextPage: () => void;
  onPrevPage: () => void;
  onApplyLogs: (logs: readonly Log[]) => void;
}

export default function TransactionList({
  transactions,
  threshold,
  signerAddresses,
  isSigner,
  isLoading,
  page,
  hasNextPage,
  onNextPage,
  onPrevPage,
  onApplyLogs,
}: Props) {
  const [clickedTx, setClickedTx] = useState<MultiSigTransaction | null>(null);
  const selectedTx = useMemo(() => {
    if (!clickedTx) return null;
    const id = clickedTx.id.toLowerCase();
    return transactions.find((tx) => tx.id.toLowerCase() === id) ?? clickedTx;
  }, [clickedTx, transactions]);
  const [cancelling, setCancelling] = useState<string | null>(null);

  const chainId = useChainId() || DEFAULT_CHAIN;
  const publicClient = usePublicClient({ chainId });
  const { data: walletClient } = useHintedWalletClient();

  const canProposeCancel = (
    tx: MultiSigTransaction,
    cancelProposal?: MultiSigTransaction,
  ) =>
    isSigner &&
    !cancelProposal &&
    (tx.status === "PROPOSED" || tx.status === "APPROVED");

  const handleProposeCancel = async (tx: MultiSigTransaction) => {
    if (!walletClient || !publicClient) return;
    setCancelling(tx.id);
    try {
      const { ok, receipt } = await proposeCancelMultiSigTransaction(
        { walletClient, publicClient },
        tx.id as `0x${string}`,
        chainId,
        () => undefined,
      );
      if (ok && receipt) onApplyLogs(receipt.logs);
    } finally {
      setCancelling(null);
    }
  };

  const decodedMap = useMemo(() => {
    const map = new Map<string, ReturnType<typeof decodeMultiSigCalldata>>();
    for (const tx of transactions) {
      map.set(tx.id, decodeMultiSigCalldata(tx.data, chainId));
    }
    return map;
  }, [transactions, chainId]);

  const cancelProposalMap = useMemo(() => {
    const map = new Map<string, MultiSigTransaction>();
    for (const tx of transactions) {
      const targetHash = decodeCancelTargetHash(tx.data);
      if (targetHash) map.set(targetHash, tx);
    }
    return map;
  }, [transactions]);

  const cancelProposalIds = useMemo(() => {
    const ids = new Set<string>();
    for (const tx of transactions) {
      if (decodeCancelTargetHash(tx.data)) ids.add(tx.id);
    }
    return ids;
  }, [transactions]);

  const displayTransactions = useMemo(
    () => transactions.filter((tx) => !cancelProposalIds.has(tx.id)),
    [transactions, cancelProposalIds],
  );

  if (isLoading && transactions.length === 0) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!isLoading && displayTransactions.length === 0) {
    return (
      <p className="text-center text-muted-foreground py-12">
        No transactions yet.
      </p>
    );
  }

  return (
    <>
      <div className="overflow-x-auto rounded-md border">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-muted/50 text-left text-xs uppercase tracking-wide text-muted-foreground">
              <th className="px-4 py-3">Nonce</th>
              <th className="px-4 py-3">Call</th>
              <th className="px-4 py-3">Approvals</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Proposed</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {displayTransactions.map((tx) => {
              const decoded = decodedMap.get(tx.id);
              const cancelProposal = cancelProposalMap.get(tx.id.toLowerCase());
              return (
                <tr
                  key={tx.id}
                  className="cursor-pointer hover:bg-muted/40 transition-colors"
                  onClick={() => setClickedTx(tx)}
                >
                  <td className="px-4 py-3 font-mono text-muted-foreground">
                    #{tx.nonce}
                  </td>
                  <td className="px-4 py-3">
                    {decoded ? (
                      <div>
                        <p className="font-medium">{decoded.functionLabel}</p>
                        <p className="text-xs text-muted-foreground">
                          {decoded.contractLabel}
                        </p>
                      </div>
                    ) : (
                      <ExplorerLink
                        path="address"
                        value={tx.target}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-mono text-xs text-primary underline"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {formatAddress(tx.target)}
                      </ExplorerLink>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    {tx.approvalCount} / {threshold ?? "—"}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-col gap-1 items-start">
                      <Badge
                        variant="outline"
                        className={STATUS_BADGE[tx.status] ?? ""}
                      >
                        {tx.status}
                      </Badge>
                      {cancelProposal && (tx.status === "PROPOSED" || tx.status === "APPROVED") && (
                        <Badge
                          variant="outline"
                          className={CANCEL_PROPOSAL_BADGE[cancelProposal.status] ?? "bg-warning/10 text-warning-foreground border-warning/30"}
                        >
                          ↩ Cancel {cancelProposal.status}
                        </Badge>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground text-xs">
                    {formatTimestamp(tx.proposedAt)}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {canProposeCancel(tx, cancelProposal) && (
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-7 px-2 text-xs"
                        disabled={cancelling === tx.id}
                        aria-busy={cancelling === tx.id}
                        onClick={(e) => {
                          e.stopPropagation();
                          void handleProposeCancel(tx);
                        }}
                        onMouseDown={(e) => e.stopPropagation()}
                      >
                        {cancelling === tx.id ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          "Cancel"
                        )}
                      </Button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between mt-3">
        <span className="text-xs text-muted-foreground">Page {page + 1}</span>
        <div className="flex gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={onPrevPage}
            disabled={page === 0}
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={onNextPage}
            disabled={!hasNextPage}
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <TransactionDetail
        tx={selectedTx}
        threshold={threshold}
        signerAddresses={signerAddresses}
        isSigner={isSigner}
        cancelProposal={
          selectedTx
            ? (cancelProposalMap.get(selectedTx.id.toLowerCase()) ?? null)
            : null
        }
        onClose={() => setClickedTx(null)}
        onActionSuccess={() => {}}
        onApplyLogs={onApplyLogs}
      />
    </>
  );
}
