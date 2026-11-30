"use client";

import { Settings2 } from "lucide-react";
import { useConnection } from "wagmi";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  AddressLink,
  CopyValue,
} from "@/components/action-components/dashboard/invoices/InvoiceCardFrame";
import { useProtocolSettings } from "@/hooks/useProtocolSettings";
import {
  BASE_SEPOLIA,
  INTERMEDIATED_PAYMENT_PROCESSOR,
  SIMPLE_PAYMENT_PROCESSOR,
  ZERO_ADDRESS,
} from "@/constants";
import { unixToGMT } from "@/utils";
import { METRIC_PLACEHOLDER } from "./formatMetric";

const isSet = (address: string | null) =>
  Boolean(address) && address!.toLowerCase() !== ZERO_ADDRESS;

const Address = ({ value, label }: { value: string | null; label: string }) =>
  isSet(value) ? (
    <CopyValue value={value!} label={label}>
      <AddressLink address={value!} />
    </CopyValue>
  ) : (
    <span className="font-sans text-muted-foreground">Not set</span>
  );

const Row = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div className="flex items-center justify-between gap-4 py-2.5 text-sm first:pt-0 last:pb-0">
    <span className="min-w-0 text-muted-foreground">{label}</span>
    <span className="shrink-0 text-right font-mono text-[13px]">{children}</span>
  </div>
);

export function ProtocolSettings() {
  const { data, isLoading } = useProtocolSettings();
  const { chain } = useConnection();
  const chainId = chain?.id ?? BASE_SEPOLIA;

  const contractName = (address: string) =>
    address.toLowerCase() ===
    INTERMEDIATED_PAYMENT_PROCESSOR[chainId]?.toLowerCase()
      ? "Intermediated processor"
      : "Contract";
  const simpleProcessor = SIMPLE_PAYMENT_PROCESSOR[chainId]?.toLowerCase();
  const authorized = (data?.authorized ?? []).filter(
    (address) => address.toLowerCase() !== simpleProcessor,
  );

  const rows: { label: string; value: string | null }[] = [
    { label: "Owner", value: data?.owner ?? null },
    { label: "Fee receiver", value: data?.feeReceiver ?? null },
    {
      label: "Intermediated platforms operator",
      value: data?.intermediatedPlatformsOperator ?? null,
    },
    { label: "Fee signer", value: data?.feeSigner ?? null },
    { label: "Emergency pauser", value: data?.emergencyPauser ?? null },
    { label: "Wrapped ETH", value: data?.weth ?? null },
  ];

  return (
    <Card className="bg-card border-border">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-sm font-medium">
          <Settings2 className="h-4 w-4 text-primary" />
          Protocol settings
        </CardTitle>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <p className="text-sm text-muted-foreground">{METRIC_PLACEHOLDER}</p>
        ) : (
          <div className="divide-y divide-border">
            {rows.map((row) => (
              <Row key={row.label} label={row.label}>
                <Address value={row.value} label={row.label} />
              </Row>
            ))}
            {authorized.map((address) => (
              <Row key={address} label={`Authorized: ${contractName(address)}`}>
                <Address value={address} label="Contract address" />
              </Row>
            ))}
            {data?.updatedAt != null && (
              <Row label="Last changed">{unixToGMT(data.updatedAt)} UTC</Row>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
