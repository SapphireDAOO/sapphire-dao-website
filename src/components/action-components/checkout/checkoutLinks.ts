import { contractApiUrl } from "@/constants";

// The contract API sends the payer on to wherever it's configured to.
export const afterPaymentUrl = (chainId: number) =>
  `${contractApiUrl(chainId)}/v1/redirect`;

// Placeholders until the marketplace publishes these pages.
export const MARKETPLACE_LINKS = {
  home: "https://example.com",
  help: "https://example.com",
  shopping: "https://example.com",
  walletHelp: "https://example.com",
  exchangeHelp: "https://example.com",
} as const;
