"use client";

import type { ComponentProps } from "react";
import { useChainId } from "wagmi";
import { getExplorerUrl, type ExplorerPath } from "@/lib/explorer";

type ExplorerLinkProps = Omit<ComponentProps<"a">, "href"> & {
  path: ExplorerPath;
  value: string;
  chainId?: number;
  hideWithoutExplorer?: boolean;
};

export default function ExplorerLink({
  path,
  value,
  chainId,
  hideWithoutExplorer = false,
  children,
  className,
  title,
  ...props
}: ExplorerLinkProps) {
  const activeChainId = useChainId();
  const href = getExplorerUrl(chainId ?? activeChainId, path, value);

  if (!href) {
    return hideWithoutExplorer ? null : (
      <span className={className} title={title}>
        {children}
      </span>
    );
  }

  return (
    <a
      {...props}
      href={href}
      className={className}
      title={title}
      target={props.target ?? "_blank"}
      rel={props.rel ?? "noopener noreferrer"}
    >
      {children}
    </a>
  );
}
