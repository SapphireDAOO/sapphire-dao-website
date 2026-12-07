import { useQuery } from "@tanstack/react-query";
import { useConnection } from "wagmi";
import { client } from "@/services/graphql/client";
import { userInvoiceTotalsQuery } from "@/services/graphql/userQueries";
import { sortState } from "@/lib/invoiceHistory";
import { getContractInvoiceIdBigInt } from "@/lib/invoiceIdentifiers";
import { DEFAULT_CHAIN } from "@/constants";

const TOTALS_PAGE_SIZE = 1000;
// Live invoice events are laid over these totals on the dashboard, so the
// full download is only a slow safety refresh.
const TOTALS_STALE_TIME_MS = 10 * 60_000;

export type InvoiceSide = "seller" | "buyer";

export type InvoiceTotalsRow = {
  /** Contract invoice id, the same key the live event feed uses. */
  id: string;
  side: InvoiceSide;
  status: string;
  /** Unix seconds; an unpaid invoice past it counts as expired. */
  expiresAt?: string;
  /** Wei for direct invoices, 8-decimal USD for intermediated ones. */
  amount: bigint;
};

type RawRow = { id: string; state: string; price: string; expiresAt?: string };

type TotalsData = {
  user: {
    ownedSimpleInvoices?: RawRow[];
    paidSimpleInvoices?: RawRow[];
    issuedAdvancedInvoices?: RawRow[];
    receivedAdvancedInvoices?: RawRow[];
  } | null;
};

const toRows = (raw: RawRow[], side: InvoiceSide) =>
  raw.map((row): InvoiceTotalsRow => ({
    id: getContractInvoiceIdBigInt(row).toString(),
    side,
    status: sortState(row.state, row.expiresAt),
    expiresAt: row.expiresAt,
    amount: BigInt(row.price ?? 0),
  }));

const fetchPage = async (
  chainId: number,
  address: string,
  isIntermediated: boolean,
  sellerAfter: string | null,
  buyerAfter: string | null,
): Promise<{ seller: RawRow[]; buyer: RawRow[] }> => {
  const { data, error } = await client(chainId)
    .query<TotalsData>(userInvoiceTotalsQuery, {
      address,
      first: TOTALS_PAGE_SIZE,
      sellerAfter: sellerAfter ?? "",
      buyerAfter: buyerAfter ?? "",
      includeOwned: !isIntermediated && sellerAfter !== null,
      includePaid: !isIntermediated && buyerAfter !== null,
      includeIssued: isIntermediated && sellerAfter !== null,
      includeReceived: isIntermediated && buyerAfter !== null,
    })
    .toPromise();
  if (error) throw error;

  const user = data?.user;
  return {
    seller:
      (isIntermediated
        ? user?.issuedAdvancedInvoices
        : user?.ownedSimpleInvoices) ?? [],
    buyer:
      (isIntermediated
        ? user?.receivedAdvancedInvoices
        : user?.paidSimpleInvoices) ?? [],
  };
};

// The id to continue after, or null once a page comes back short.
const nextCursor = (page: RawRow[]) =>
  page.length === TOTALS_PAGE_SIZE ? page[page.length - 1].id : null;

export const invoiceTotalsQuery = (
  chainId: number,
  address: string | undefined,
  isIntermediated: boolean,
) => ({
  queryKey: [
    "invoice-totals",
    chainId,
    address?.toLowerCase(),
    isIntermediated,
  ] as const,
  staleTime: TOTALS_STALE_TIME_MS,
  queryFn: async () => {
    const rows: InvoiceTotalsRow[] = [];
    let sellerAfter: string | null = "";
    let buyerAfter: string | null = "";

    while (sellerAfter !== null || buyerAfter !== null) {
      const page = await fetchPage(
        chainId,
        address!.toLowerCase(),
        isIntermediated,
        sellerAfter,
        buyerAfter,
      );
      if (sellerAfter !== null) {
        rows.push(...toRows(page.seller, "seller"));
        sellerAfter = nextCursor(page.seller);
      }
      if (buyerAfter !== null) {
        rows.push(...toRows(page.buyer, "buyer"));
        buyerAfter = nextCursor(page.buyer);
      }
    }

    return rows;
  },
});

/**
 * Every invoice the wallet created or paid, reduced to status and amount,
 * so the dashboard can total each status beyond the loaded page.
 */
export const useInvoiceTotals = ({
  isIntermediated,
  enabled = true,
}: {
  isIntermediated: boolean;
  enabled?: boolean;
}) => {
  const { address, chain } = useConnection();
  const chainId = chain?.id ?? DEFAULT_CHAIN;

  return useQuery({
    ...invoiceTotalsQuery(chainId, address, isIntermediated),
    enabled: enabled && Boolean(address),
  });
};
