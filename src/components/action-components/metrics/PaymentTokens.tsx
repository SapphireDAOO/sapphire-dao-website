"use client";

import { Coins } from "lucide-react";
import { useConnection } from "wagmi";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  AddressLink,
  CopyValue,
} from "@/components/action-components/dashboard/invoices/InvoiceCardFrame";
import {
  DEFAULT_CHAIN,
  DEFAULT_QUERY_GC_TIME_MS,
  DEFAULT_QUERY_STALE_TIME_MS,
  KNOWN_PAYMENT_TOKENS,
  ZERO_ADDRESS,
} from "@/constants";
import { fetchTokenPricesUsd } from "@/services/metrics/subgraphMetrics";
import { formatUsd } from "@/components/action-components/dashboard/amounts";

export function PaymentTokens() {
  const { chain } = useConnection();
  const chainId = chain?.id ?? DEFAULT_CHAIN;
  const tokens = KNOWN_PAYMENT_TOKENS[chainId] ?? [];

  const { data: prices } = useQuery({
    queryKey: ["token-prices-usd", chainId],
    queryFn: () => fetchTokenPricesUsd(chainId),
    staleTime: DEFAULT_QUERY_STALE_TIME_MS,
    gcTime: DEFAULT_QUERY_GC_TIME_MS,
  });

  return (
    <Card className="bg-card border-border">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-sm font-medium">
          <Coins className="h-4 w-4 text-primary" />
          Payment tokens
        </CardTitle>
      </CardHeader>
      <CardContent>
        {tokens.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No payment tokens are set up for this network.
          </p>
        ) : (
          <div className="divide-y divide-border">
            {tokens.map((token) => {
              const price = prices?.[token.id.toLowerCase()];
              return (
                <div
                  key={token.id}
                  className="flex items-center justify-between gap-4 py-2.5 text-sm first:pt-0 last:pb-0"
                >
                  <div className="min-w-0">
                    <p className="font-medium">{token.name}</p>
                    <p className="font-mono text-[12px] text-muted-foreground">
                      {token.id.toLowerCase() === ZERO_ADDRESS ? (
                        "Native"
                      ) : (
                        <CopyValue value={token.id} label="Token address">
                          <AddressLink address={token.id} />
                        </CopyValue>
                      )}
                      {" · "}
                      {token.decimals} decimals
                    </p>
                  </div>
                  <span className="shrink-0 font-mono text-[13px]">
                    {price ? formatUsd(price) : "—"}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
