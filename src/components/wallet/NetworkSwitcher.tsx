"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useChainId, useConfig, useConnection, useSwitchChain } from "wagmi";
import { watchConnection } from "wagmi/actions";
import { Check, ChevronDown, Globe, Loader2, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

/** Shows the active network and switches the wallet, or the app when no wallet is connected. */
const NetworkSwitcher = ({
  className,
  menuClassName,
  compact = false,
}: {
  className?: string;
  /** The menu opens outside the page, so a themed page passes its theme here. */
  menuClassName?: string;
  /** On a phone, shows only the icon. */
  compact?: boolean;
}) => {
  const config = useConfig();
  const { chains } = config;
  const chainId = useChainId();
  const { chain, isConnected } = useConnection();
  const { mutate: switchChain, isPending, variables } = useSwitchChain();

  // The persisted network is restored after the first render of the static page.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  // A network change made in the wallet reloads too, so the app starts clean on it.
  useEffect(
    () =>
      watchConnection(config, {
        onChange: (next, prev) => {
          if (
            prev.status === "connected" &&
            next.status === "connected" &&
            next.address === prev.address &&
            next.chainId !== prev.chainId
          )
            window.location.reload();
        },
      }),
    [config],
  );
  if (!mounted || chains.length < 2) return null;

  // `chain` is only set on a configured network.
  const unsupported = isConnected && !chain;
  const active = chains.find((c) => c.id === chainId);
  const label = unsupported ? "Wrong network" : (active?.name ?? "Network");

  const select = (id: number) => {
    if (id === chainId && !unsupported) return;
    switchChain(
      { chainId: id },
      {
        // Reload so every query, cache and subscription starts on the new network;
        // with a wallet connected, its network change triggers the reload.
        onSuccess: () => {
          if (!isConnected) window.location.reload();
        },
        onError: (error) =>
          toast.error(
            error.name === "UserRejectedRequestError"
              ? "Network switch cancelled."
              : "Couldn't switch network. Switch it in your wallet instead.",
          ),
      },
    );
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          aria-label={`Network: ${label}`}
          className={cn(
            "gap-2 bg-background px-2.5",
            unsupported && "border-destructive/50 text-destructive",
            className,
          )}
        >
          {isPending ? (
            <Loader2 className="size-4 animate-spin" aria-hidden />
          ) : unsupported ? (
            <TriangleAlert className="size-4" aria-hidden />
          ) : (
            <Globe className="size-4 text-muted-foreground" aria-hidden />
          )}
          <span className={cn("text-sm", compact && "hidden sm:inline")}>
            {label}
          </span>
          <ChevronDown
            className={cn("h-4 w-4 opacity-60", compact && "hidden sm:block")}
          />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        sideOffset={8}
        className={cn("w-56 p-1.5", menuClassName)}
      >
        <DropdownMenuLabel className="px-2.5 pb-1 pt-1.5 text-[0.65rem] font-semibold uppercase tracking-wider text-muted-foreground">
          {unsupported ? "Switch to a supported network" : "Network"}
        </DropdownMenuLabel>
        {chains.map((c) => {
          const selected = c.id === chainId && !unsupported;
          const switching = isPending && variables?.chainId === c.id;
          return (
            <DropdownMenuItem
              key={c.id}
              disabled={isPending}
              onSelect={() => select(c.id)}
              className="cursor-pointer justify-between gap-3 px-2.5 py-2 text-sm"
            >
              {c.name}
              {switching ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                selected && <Check className="size-4 text-primary" />
              )}
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

export default NetworkSwitcher;
