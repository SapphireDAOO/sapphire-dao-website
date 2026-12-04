import { CONTRACT_API_URL } from "@/constants";

// The contract API sends the payer on to wherever it's configured to.
export const AFTER_PAYMENT_URL = `${CONTRACT_API_URL}/v1/redirect`;

// Placeholders until the marketplace publishes these pages.
export const MARKETPLACE_LINKS = {
  home: "https://example.com",
  help: "https://example.com",
  shopping: "https://example.com",
  walletHelp: "https://example.com",
  exchangeHelp: "https://example.com",
} as const;
