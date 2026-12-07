"use client";
import ExplorerLink from "@/components/ui/explorer-link";

import { useState, useEffect, useRef } from "react";
import { useConnection, useChainId, usePublicClient } from "wagmi";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import CopyableAddress from "@/components/ui/copyable-address";
import { Loader2, ExternalLink } from "lucide-react";
import { type Log, Hex } from "viem";
import { MultiSigTransaction } from "@/model/multisig";
import { useHasApproved } from "@/hooks/useHasApproved";
import { DEFAULT_CHAIN } from "@/constants";
import {
  approveMultiSigTransaction,
  executeMultiSigTransaction,
  proposeCancelMultiSigTransaction,
} from "@/services/blockchain/MultiSig";
import {
  decodeMultiSigCalldata,
  formatAddress,
  formatTimestamp,
} from "./decodeCalldata";
import { useHintedWalletClient } from "@/components/wallet-hint/useHintedWalletClient";

const STATUS_BADGE: Record<string, string> = {
  PROPOSED: "bg-warning/10 text-warning-foreground",
  APPROVED: "bg-primary/10 text-primary",
  EXECUTED: "bg-success/10 text-success-foreground",
  CANCELED: "bg-destructive/10 text-destructive",
};

const isTerminalStatus = (status?: string) =>
  status === "EXECUTED" || status === "CANCELED";

interface Props {
  tx: MultiSigTransaction | null;
  threshold?: number;
  signerAddresses: string[];
  isSigner: boolean;
  cancelProposal: MultiSigTransaction | null;
  onClose: () => void;
  onActionSuccess: () => void;
  onApplyLogs: (logs: readonly Log[]) => void;
}

export default function TransactionDetail({
  tx,
  threshold,
  signerAddresses,
  isSigner,
  cancelProposal,
  onClose,
  onActionSuccess,
  onApplyLogs,
}: Props) {
  const { address } = useConnection();
  const chainId = useChainId() || DEFAULT_CHAIN;
  const { data: walletClient } = useHintedWalletClient();
  const publicClient = usePublicClient({ chainId });

  const [isLoading, setIsLoading] = useState("");
  const [cancelActionLoading, setCancelActionLoading] = useState("");

  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const localStatus = tx?.status ?? "PROPOSED";
  const localApprovalCount = Number(tx?.approvalCount ?? 0);

  const { data: hasApproved, refetch: refetchHasApproved } = useHasApproved(
    tx?.id as Hex | undefined,
    address,
  );

  const { data: hasApprovedCancel, refetch: refetchHasApprovedCancel } = useHasApproved(
    cancelProposal?.id as Hex | undefined,
    address,
  );

  const previousRef = useRef<{
    id?: string;
    approvalCount: number;
    status?: string;
  }>({ approvalCount: 0 });
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );
  useEffect(() => () => clearTimeout(closeTimerRef.current), []);

  useEffect(() => {
    const previous = previousRef.current;
    previousRef.current = {
      id: tx?.id,
      approvalCount: localApprovalCount,
      status: tx?.status,
    };

    if (!tx || previous.id !== tx.id) {
      clearTimeout(closeTimerRef.current);
      return;
    }

    if (localApprovalCount !== previous.approvalCount) {
      void refetchHasApproved();
    }

    if (isTerminalStatus(tx.status) && !isTerminalStatus(previous.status)) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = setTimeout(() => onCloseRef.current(), 1500);
    }
  }, [tx, localApprovalCount, refetchHasApproved]);

  if (!tx) return null;

  const decoded = decodeMultiSigCalldata(tx.data, chainId);
  const remaining =
    threshold === undefined ? 0 : Math.max(0, threshold - localApprovalCount);
  const isTerminal = localStatus === "EXECUTED" || localStatus === "CANCELED";

  const canApprove = isSigner && !isTerminal && !hasApproved;
  const canExecute =
    isSigner &&
    !isTerminal &&
    threshold !== undefined &&
    (localStatus === "APPROVED" || localApprovalCount >= threshold);
  const canProposeCancelNew = isSigner && !isTerminal && !cancelProposal;

  const cancelApprovalCount = cancelProposal ? Number(cancelProposal.approvalCount) : 0;
  const cancelRemaining =
    threshold === undefined ? 0 : Math.max(0, threshold - cancelApprovalCount);
  const cancelIsExecuted = cancelProposal?.status === "EXECUTED";
  const canApproveCancel =
    isSigner &&
    !!cancelProposal &&
    !isTerminal &&
    !cancelIsExecuted &&
    !hasApprovedCancel;
  const canExecuteCancel =
    isSigner &&
    !!cancelProposal &&
    !isTerminal &&
    threshold !== undefined &&
    (cancelProposal.status === "APPROVED" || cancelApprovalCount >= threshold);

  const handleApprove = async () => {
    if (!walletClient || !publicClient) return;
    const { ok, receipt } = await approveMultiSigTransaction(
      { walletClient, publicClient },
      tx.id as Hex,
      chainId,
      setIsLoading,
    );
    if (ok) {
      if (receipt) onApplyLogs(receipt.logs);
      void refetchHasApproved();
      onActionSuccess();
    }
  };

  const handleExecute = async () => {
    if (!walletClient || !publicClient) return;
    const { ok, receipt } = await executeMultiSigTransaction(
      { walletClient, publicClient },
      tx.id as Hex,
      signerAddresses,
      chainId,
      setIsLoading,
    );
    if (ok) {
      if (receipt) onApplyLogs(receipt.logs);
      onActionSuccess();
      onClose();
    }
  };

  const handleProposeCancel = async () => {
    if (!walletClient || !publicClient) return;
    const { ok, receipt } = await proposeCancelMultiSigTransaction(
      { walletClient, publicClient },
      tx.id as `0x${string}`,
      chainId,
      setIsLoading,
    );
    if (ok) {
      if (receipt) onApplyLogs(receipt.logs);
      onActionSuccess();
    }
  };

  const handleApproveCancel = async () => {
    if (!walletClient || !publicClient || !cancelProposal) return;
    const { ok, receipt } = await approveMultiSigTransaction(
      { walletClient, publicClient },
      cancelProposal.id as Hex,
      chainId,
      setCancelActionLoading,
    );
    if (ok) {
      if (receipt) onApplyLogs(receipt.logs);
      void refetchHasApprovedCancel();
      onActionSuccess();
    }
  };

  const handleExecuteCancel = async () => {
    if (!walletClient || !publicClient || !cancelProposal) return;
    const { ok, receipt } = await executeMultiSigTransaction(
      { walletClient, publicClient },
      cancelProposal.id as Hex,
      signerAddresses,
      chainId,
      setCancelActionLoading,
    );
    if (ok) {
      if (receipt) onApplyLogs(receipt.logs);
      onActionSuccess();
    }
  };

  return (
    <Dialog open={!!tx} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            Transaction Detail
            <Badge className={STATUS_BADGE[localStatus] ?? ""}>{localStatus}</Badge>
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 text-sm">
          <Row label="Tx Hash">
            <CopyableAddress fullValue={tx.id} />
          </Row>

          <Row label="Target">
            <ExplorerLink
              path="address"
              value={tx.target}
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary underline flex items-center gap-1 font-mono"
            >
              {formatAddress(tx.target)}
              <ExternalLink className="h-3 w-3" />
            </ExplorerLink>
          </Row>

          {decoded ? (
            <div className="rounded-md bg-muted p-3 space-y-1">
              <p className="font-medium text-xs text-muted-foreground uppercase tracking-wide">
                {decoded.contractLabel} — {decoded.functionLabel}
              </p>
              {decoded.params.map((p) => (
                <Row key={p.label} label={p.label}>
                  {p.href ? (
                    <a
                      href={p.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-primary underline flex items-center gap-1 font-mono"
                    >
                      {p.value}
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  ) : (
                    <span className="font-mono">{p.value}</span>
                  )}
                </Row>
              ))}
            </div>
          ) : (
            <Row label="Calldata">
              <span className="font-mono text-xs break-all">{tx.data}</span>
            </Row>
          )}

          <Row label="Approvals">
            <span>
              {localApprovalCount} / {threshold ?? "—"}
              {remaining > 0 && !isTerminal && (
                <span className="ml-2 text-muted-foreground">
                  ({remaining} more needed)
                </span>
              )}
            </span>
          </Row>

          <Row label="Proposer">
            <ExplorerLink
              path="address"
              value={tx.proposer}
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary underline flex items-center gap-1 font-mono"
            >
              {formatAddress(tx.proposer)}
              <ExternalLink className="h-3 w-3" />
            </ExplorerLink>
          </Row>
          <Row label="Proposed At">{formatTimestamp(tx.proposedAt)}</Row>

          {tx.executedAt && (
            <>
              <Row label="Executed At">{formatTimestamp(tx.executedAt)}</Row>
              {tx.executor && (
                <Row label="Executor">
                  <ExplorerLink
                    path="address"
                    value={tx.executor}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-primary underline flex items-center gap-1 font-mono"
                  >
                    {formatAddress(tx.executor)}
                    <ExternalLink className="h-3 w-3" />
                  </ExplorerLink>
                </Row>
              )}
            </>
          )}

          {cancelProposal && !isTerminal && (
            <div className="rounded-md border border-warning/30 bg-warning/10 p-3 space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-warning-foreground uppercase tracking-wide">
                  Cancel Proposal
                </p>
                <Badge className={STATUS_BADGE[cancelProposal.status] ?? ""}>
                  {cancelProposal.status}
                </Badge>
              </div>

              <Row label="Approvals">
                <span>
                  {cancelApprovalCount} / {threshold ?? "—"}
                  {cancelRemaining > 0 && !cancelIsExecuted && (
                    <span className="ml-2 text-muted-foreground">
                      ({cancelRemaining} more needed)
                    </span>
                  )}
                </span>
              </Row>

              {(canApproveCancel || canExecuteCancel || (hasApprovedCancel && !cancelIsExecuted)) && (
                <div className="flex gap-2 pt-1">
                  {canApproveCancel && (
                    <Button
                      size="sm"
                      className="flex-1"
                      variant="outline"
                      onClick={handleApproveCancel}
                      disabled={!!cancelActionLoading}
                    >
                      {cancelActionLoading.startsWith("approve") ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        "Approve Cancel"
                      )}
                    </Button>
                  )}
                  {hasApprovedCancel && !cancelIsExecuted && (
                    <p className="text-xs text-muted-foreground flex items-center">
                      You approved cancel
                    </p>
                  )}
                  {canExecuteCancel && (
                    <Button
                      size="sm"
                      className="flex-1"
                      variant="destructive"
                      onClick={handleExecuteCancel}
                      disabled={!!cancelActionLoading}
                    >
                      {cancelActionLoading.startsWith("execute") ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        "Execute Cancel"
                      )}
                    </Button>
                  )}
                </div>
              )}
            </div>
          )}

          <div className="flex gap-2 pt-2">
            {canApprove && (
              <Button
                className="flex-1"
                variant="outline"
                onClick={handleApprove}
                disabled={!!isLoading}
              >
                {isLoading.startsWith("approve") ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  "Approve"
                )}
              </Button>
            )}
            {hasApproved && !isTerminal && (
              <p className="text-xs text-muted-foreground flex items-center">
                You approved this transaction
              </p>
            )}
            {canExecute && (
              <Button
                className="flex-1"
                onClick={handleExecute}
                disabled={!!isLoading}
              >
                {isLoading.startsWith("execute") ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  "Execute"
                )}
              </Button>
            )}
            {canProposeCancelNew && (
              <Button
                className="flex-1"
                variant="destructive"
                onClick={handleProposeCancel}
                disabled={!!isLoading}
              >
                {isLoading.startsWith("propose") ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  "Propose Cancel"
                )}
              </Button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function Row({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-start justify-between gap-4">
      <span className="text-muted-foreground shrink-0 w-28">{label}</span>
      <span className="text-right">{children}</span>
    </div>
  );
}
