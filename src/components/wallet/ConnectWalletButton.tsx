"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useConfig, useConnection, useDisconnect, useSwitchChain } from "wagmi";
import {
  ArrowLeftRight,
  ChevronDown,
  Copy,
  LogOut,
  Wallet,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useConnectWalletModal } from "@/components/wallet/ConnectWalletProvider";
import { copyText } from "@/lib/clipboard";
import { formatAddress } from "@/lib/formatUtils";
import { cn } from "@/lib/utils";
import { DEFAULT_CHAIN } from "@/constants";

// Green, not the brand's red "success", so it can't read as an error.
const CONNECTED_DOT = "bg-emerald-600";

// Matches the admin menu beside it in the top bar.
const menuItem = "cursor-pointer gap-3 px-2.5 py-2 text-sm";

const MenuIcon = ({ children }: { children: React.ReactNode }) => (
  <span className="flex size-7 shrink-0 items-center justify-center bg-muted text-muted-foreground">
    {children}
  </span>
);

/** Connects a wallet, or shows the connected one with its network and actions. */
const ConnectWalletButton = ({
  className,
  compact = false,
}: {
  className?: string;
  /** On a phone, shows only the wallet icon and network dot. */
  compact?: boolean;
}) => {
  const { address, chain, connector, isConnected } = useConnection();
  const [network] = useConfig().chains;
  const { openConnectModal } = useConnectWalletModal();
  const { mutate: disconnect } = useDisconnect();
  const { mutate: switchChain, isPending: isSwitching } = useSwitchChain();

  // The connection is restored after the first render of the static page.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  if (!mounted || !isConnected || !address) {
    return (
      <Button className={className} onClick={openConnectModal}>
        Connect Wallet
      </Button>
    );
  }

  // `chain` is only set on a configured network.
  const wrongNetwork = !chain;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          aria-label={`Wallet ${address}`}
          className={cn(
            "gap-2 bg-background px-1.5 pr-2.5",
            compact && "gap-1 pr-1.5 sm:gap-2 sm:pr-2.5",
            className,
          )}
        >
          <span className="relative grid size-6 place-items-center bg-primary/10 text-primary">
            <Wallet className="size-3.5" aria-hidden />
            <span
              aria-hidden
              className={cn(
                "absolute -right-0.5 -top-0.5 size-2 rounded-full ring-2 ring-background",
                wrongNetwork ? "bg-destructive" : CONNECTED_DOT,
              )}
            />
          </span>
          <span
            className={cn("font-mono text-xs", compact && "hidden sm:inline")}
          >
            {formatAddress(address)}
          </span>
          <ChevronDown className="h-4 w-4 opacity-60" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={8} className="w-80 p-1.5">
        <DropdownMenuLabel className="px-2.5 pb-1 pt-1.5 text-[0.65rem] font-semibold uppercase tracking-wider text-muted-foreground">
          Wallet
        </DropdownMenuLabel>

        <div className="flex items-start gap-3 px-2.5 py-2">
          <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center bg-primary/10 text-primary">
            <Wallet className="size-4" aria-hidden />
          </span>
          <span className="flex min-w-0 flex-col gap-1">
            <span className="text-sm font-medium leading-none">
              {connector?.name ?? "Wallet"}
            </span>
            <span
              className={cn(
                "flex items-center gap-1.5 text-xs",
                wrongNetwork ? "text-destructive" : "text-muted-foreground",
              )}
            >
              <span
                aria-hidden
                className={cn(
                  "size-1.5 rounded-full",
                  wrongNetwork ? "bg-destructive" : CONNECTED_DOT,
                )}
              />
              {wrongNetwork ? "Wrong network" : chain.name}
            </span>
          </span>
        </div>

        <p className="mx-2.5 mb-1 break-all bg-muted/70 px-2.5 py-2 font-mono text-[0.65rem] tracking-tight text-muted-foreground">
          {address}
        </p>

        <DropdownMenuSeparator />

        {chain?.id !== DEFAULT_CHAIN && (
          <DropdownMenuItem
            disabled={isSwitching}
            onSelect={() => switchChain({ chainId: network.id })}
            className={menuItem}
          >
            <MenuIcon>
              <ArrowLeftRight className="size-4" />
            </MenuIcon>
            {isSwitching ? "Switching…" : `Switch to ${network.name}`}
          </DropdownMenuItem>
        )}
        <DropdownMenuItem
          onSelect={async () => {
            if (await copyText(address)) toast.success("Address copied!");
            else toast.error("Couldn't copy the address.");
          }}
          className={menuItem}
        >
          <MenuIcon>
            <Copy className="size-4" />
          </MenuIcon>
          Copy address
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => disconnect()} className={menuItem}>
          <MenuIcon>
            <LogOut className="size-4" />
          </MenuIcon>
          Disconnect
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

export default ConnectWalletButton;
