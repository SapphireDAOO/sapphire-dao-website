"use client";
import ExplorerLink from "@/components/ui/explorer-link";

import { useContext, useEffect, useRef } from "react";
import {
  ContractActionsContext,
  InvoiceStateContext,
} from "@/context/contract-context";
import { formatAddress } from "@/utils";
import {
  DEFAULT_CHAIN,
  INTERMEDIATED_PAYMENT_PROCESSOR,
  SIMPLE_PAYMENT_PROCESSOR,
} from "@/constants";
import { useChainId } from "wagmi";
import DataTable from "../dashboard/DataTable";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import DashboardHeader from "../dashboard/Header";
import Container from "@/components/Container";
import allInvoicesColumns from "./AllInvoicesColumns";
import adminActionsColumns from "./AdminActionsColumns";
import allIntermediatedInvoices from "./AllIntermediatedInvoicesColumns";

import { useGetBalance } from "@/hooks/useGetBalance";
import { Address } from "viem";


interface ContractLinkProps {
  address: Address;
  showBalance?: boolean;
}

const OperatorBalance = () => {
  const { data: balance, isLoading } = useGetBalance();

  const formattedBalance = balance ? Number(balance).toFixed(3) : undefined;

  return (
    <span>
      Wallet Balance:{" "}
      {isLoading
        ? "Loading..."
        : formattedBalance
          ? `${formattedBalance} ETH`
          : "0 ETH"}
    </span>
  );
};

const ContractLink: React.FC<ContractLinkProps> = ({
  address,
  showBalance = true,
}) => {
  return (
    <div className="flex flex-col gap-2">
      <span>
        Contract:{" "}
        <ExplorerLink
          path="address"
          value={address}
          target="_blank"
          rel="noopener noreferrer"
          className="text-primary underline"
        >
          {formatAddress(address)}
        </ExplorerLink>
      </span>
      {showBalance && <OperatorBalance />}
    </div>
  );
};

const AdminInvoices = () => {
  const chainId = useChainId() || DEFAULT_CHAIN;
  const { allInvoiceData } = useContext(InvoiceStateContext);
  const { refreshAdminData } = useContext(ContractActionsContext);
  const hasFetchedAdmin = useRef(false);

  useEffect(() => {
    if (hasFetchedAdmin.current) return;
    hasFetchedAdmin.current = true;
    refreshAdminData?.();
  }, [refreshAdminData]);

  return (
    <div className="container mx-auto">
      <Tabs defaultValue="invoices">
        <div className="flex items-center justify-center mt-10">
          <TabsList>
            <TabsTrigger value="invoices">Website Invoices</TabsTrigger>
            <TabsTrigger value="intermediated">Intermediated Platform Invoices</TabsTrigger>
            <TabsTrigger value="actions">Intermediated Platform Actions</TabsTrigger>
          </TabsList>
        </div>
        <TabsContent value="invoices">
          <Container>
            <DashboardHeader
              title="INVOICES"
              rightContent={
                <ContractLink
                  address={SIMPLE_PAYMENT_PROCESSOR[chainId] as Address}
                  showBalance={false}
                />
              }
            />
            <DataTable
              columns={allInvoicesColumns}
              data={allInvoiceData.invoices ?? []}
            />
          </Container>
        </TabsContent>
        <TabsContent value="intermediated">
          <Container>
            <DashboardHeader
              title="INTERMEDIATED PLATFORMS"
              rightContent={
                <ContractLink
                  address={
                    INTERMEDIATED_PAYMENT_PROCESSOR[chainId] as Address
                  }
                />
              }
            />
            <DataTable
              columns={allIntermediatedInvoices}
              data={allInvoiceData.intermediatedInvoices ?? []}
            />
          </Container>
        </TabsContent>
        <TabsContent value="actions">
          <Container>
            <DashboardHeader
              title="Admin Action"
              rightContent={
                <ContractLink
                  address={
                    INTERMEDIATED_PAYMENT_PROCESSOR[chainId] as Address
                  }
                />
              }
            />
            <DataTable
              columns={adminActionsColumns}
              data={allInvoiceData.actions ?? []}
            />
          </Container>
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default AdminInvoices;
