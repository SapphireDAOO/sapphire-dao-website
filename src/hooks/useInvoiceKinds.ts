import { useQuery } from "@tanstack/react-query";
import { useConnection, useChainId } from "wagmi";
import { client } from "@/services/graphql/client";
import { userInvoiceKindsQuery } from "@/services/graphql/userQueries";

const KINDS_STALE_TIME_MS = 10 * 60_000;

type Lists = {
  ownedSimpleInvoices?: unknown[];
  paidSimpleInvoices?: unknown[];
  issuedAdvancedInvoices?: unknown[];
  receivedAdvancedInvoices?: unknown[];
};

export type InvoiceKinds = {
  direct: { seller: boolean; buyer: boolean };
  intermediated: { seller: boolean; buyer: boolean };
};

/** Which kinds and roles the wallet has any invoices in. */
export const useInvoiceKinds = () => {
  const { address } = useConnection();
  const chainId = useChainId();

  return useQuery({
    queryKey: ["invoice-kinds", chainId, address?.toLowerCase()],
    enabled: Boolean(address),
    staleTime: KINDS_STALE_TIME_MS,
    queryFn: async (): Promise<InvoiceKinds> => {
      const { data, error } = await client(chainId)
        .query<{ user: Lists | null }>(userInvoiceKindsQuery, {
          address: address!.toLowerCase(),
        })
        .toPromise();
      if (error) throw error;
      const user = data?.user;
      return {
        direct: {
          seller: Boolean(user?.ownedSimpleInvoices?.length),
          buyer: Boolean(user?.paidSimpleInvoices?.length),
        },
        intermediated: {
          seller: Boolean(user?.issuedAdvancedInvoices?.length),
          buyer: Boolean(user?.receivedAdvancedInvoices?.length),
        },
      };
    },
  });
};
