"use client";
import ExplorerLink from "@/components/ui/explorer-link";
import { ColumnDef } from "@tanstack/react-table";
import { AllInvoice } from "@/model/model";
import { formatAddress } from "@/utils";
import React from "react";
import CopyableAddress from "@/components/ui/copyable-address";
import { Button } from "@/components/ui/button";
import { ArrowUpDown, ArrowUp, ArrowDown } from "lucide-react";

const allInvoicesColumns: ColumnDef<AllInvoice>[] = [
  {
    accessorKey: "id",
    header: ({ column }) => {
      const isSorted = column.getIsSorted();
      let Icon = ArrowUpDown;
      if (isSorted === "asc") Icon = ArrowUp;
      if (isSorted === "desc") Icon = ArrowDown;

      return (
        <div className="text-center w-full">
          <Button
            variant="ghost"
            onClick={() => column.toggleSorting(isSorted === "asc")}
            className="mx-auto"
          >
            Id
            <Icon className="ml-1 h-4 w-4" />
          </Button>
        </div>
      );
    },
    cell: ({ row }) => {
      const id: string = row.getValue("id");
      if (!id) return <div className="text-center">-</div>;
      return <div className="text-center">{id}</div>;
    },
  },
  {
    accessorKey: "invoiceId",
    header: () => <div className="text-center">Invoice Id</div>,
    cell: ({ row }) => {
      const invoiceId: bigint = row.getValue("invoiceId");
      return (
        <div className="text-center">
          <CopyableAddress fullValue={invoiceId.toString()} />
        </div>
      );
    },
  },
  {
    accessorKey: "seller",
    header: () => <div className="text-center">Seller</div>,
    cell: ({ row }) => {
      const sellersAddress = row.getValue("seller");
      return (
        <div className="text-center">
          {sellersAddress ? (
            <ExplorerLink
              path="address"
              value={sellersAddress as string}
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary underline"
            >
              {formatAddress(sellersAddress as string)}
            </ExplorerLink>
          ) : (
            "-"
          )}
        </div>
      );
    },
  },
  {
    accessorKey: "createdAt",
    header: () => <div className="text-center">Time Created</div>,
    cell: ({ row }) => {
      const createdAt: string = row.getValue("createdAt");

      return <div className="text-center">{createdAt}</div>;
    },
  },
  {
    accessorKey: "commisionTxHash",
    header: () => <div className="text-center">Commission Url</div>,
    cell: ({ row }) => {
      const commissionUrl = row.getValue("commisionTxHash");
      return (
        <div className="text-center">
          {commissionUrl ? (
            <ExplorerLink
              path="tx"
              value={commissionUrl as string}
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary underline"
            >
              {formatAddress(commissionUrl as string)}
            </ExplorerLink>
          ) : (
            "-"
          )}
        </div>
      );
    },
  },
  {
    accessorKey: "payment",
    header: () => <div className="text-center">Payment</div>,
    cell: ({ row }) => {
      const paymentHash = row.getValue("payment");

      if (!paymentHash) {
        return <div className="text-center">-</div>;
      }

      return (
        <div className="bold text-center">
          {paymentHash ? (
            <ExplorerLink
              path="tx"
              value={paymentHash as string}
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary underline"
            >
              {formatAddress(paymentHash as string)}
            </ExplorerLink>
          ) : (
            "-"
          )}
        </div>
      );
    },
  },
  {
    accessorKey: "paidAt",
    header: () => <div className="text-center">Time Paid</div>,
    cell: ({ row }) => {
      const paidAt: string = row.getValue("paidAt");

      if (!paidAt) return <div className="text-center">-</div>;

      return <div className="text-center">{paidAt}</div>;
    },
  },
  {
    accessorKey: "by",
    header: () => <div className="text-center">By</div>,
    cell: ({ row }) => {
      const buyersAddress = row.getValue("by");
      return (
        <div className="text-center">
          {buyersAddress ? (
            <ExplorerLink
              path="address"
              value={buyersAddress as string}
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary underline"
            >
              {formatAddress(buyersAddress as string)}
            </ExplorerLink>
          ) : (
            "-"
          )}
        </div>
      );
    },
  },
  {
    accessorKey: "status",
    header: () => <div className="text-center">State</div>,
    cell: ({ row }) => {
      const status: string = row.getValue("status");

      return <div className="text-center">{status}</div>;
    },
  },
  {
    accessorKey: "release",
    header: () => <div className="text-center">Release</div>,
    cell: ({ row }) => {
      const releasedAtTimeStamp: string = row.getValue("release");
      const { releaseHash, status } = row.original;

      if (status === "REFUNDED" || status === "REJECTED") {
        return <div className="text-center">-</div>;
      }

      if (status === "RELEASED") {
        return (
          <ExplorerLink
            path="tx"
            value={releaseHash}
            target="_blank"
            rel="noopener noreferrer"
            className="text-primary underline"
          >
            {formatAddress(releaseHash)}
          </ExplorerLink>
        );
      }

      return <div className="text-center">{releasedAtTimeStamp}</div>;
    },
  },
  {
    accessorKey: "fee",
    header: () => <div className="text-center">Fee</div>,
    cell: ({ row }) => {
      const releasedAtTimeStamp: string = row.getValue("fee");

      return <div className="text-center">{releasedAtTimeStamp}</div>;
    },
  },
];

export default allInvoicesColumns;
