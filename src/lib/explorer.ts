import { baseSepolia, mainnet } from "viem/chains";

export type ExplorerPath = "address" | "tx";

const EXPLORERS: Record<number, { name: string; url: string }> = {
  [mainnet.id]: mainnet.blockExplorers.default,
  [baseSepolia.id]: baseSepolia.blockExplorers.default,
};

export const getExplorer = (chainId: number) => EXPLORERS[chainId];

export const getExplorerUrl = (
  chainId: number,
  path: ExplorerPath,
  value: string,
): string | undefined => {
  const explorer = getExplorer(chainId);
  return explorer && value ? `${explorer.url}/${path}/${value}` : undefined;
};
