"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { LayoutGrid, List, Search, X } from "lucide-react";
import { NAVBAR_ACTIONS_ID, setNavbarSearchOpen } from "@/lib/navbarSlot";
import { useNavbarSearchOpen } from "@/hooks/useNavbarSearchOpen";
import { Button } from "@/components/ui/button";
import { TooltipProvider } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { Invoice } from "@/model/model";
import { IntermediatedCard } from "./invoices/IntermediatedInvoices";
import { InvoiceCard } from "./invoices/SimpleInvoices";
import { InvoicePaginationControls } from "./InvoicePaginationControls";
import {
  SegmentedControl,
  StatusHero,
  StatusTiles,
  type GroupStats,
} from "./DashboardOverview";
import type { StatusGroup } from "./statusGroups";

export type RoleTab = "all" | "seller" | "buyer";
export type ViewMode = "cards" | "list";

/**
 * A magnifier that opens into a field filling the bar beside the logo.
 * Leaving the field folds it back and keeps the query; Escape or ✕ clears it.
 */
const SearchField = ({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) => {
  const open = useNavbarSearchOpen();
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);
  useEffect(() => () => setNavbarSearchOpen(false), []);

  const clear = () => {
    onChange("");
    setNavbarSearchOpen(false);
  };

  if (!open) {
    return (
      <button
        type="button"
        aria-label={value ? `Search invoices: ${value}` : "Search invoices"}
        onClick={() => setNavbarSearchOpen(true)}
        className={cn(
          "relative flex size-9 shrink-0 items-center justify-center transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
          value
            ? "bg-primary/10 text-primary"
            : "text-muted-foreground hover:text-foreground",
        )}
      >
        <Search className="size-4" aria-hidden="true" />
      </button>
    );
  }

  return (
    <label className="relative flex min-w-0 flex-1 items-center">
      <Search
        className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
        aria-hidden="true"
      />
      <input
        ref={inputRef}
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Escape") clear();
        }}
        onBlur={() => setNavbarSearchOpen(false)}
        placeholder="Search invoices"
        aria-label="Search invoices by id, address or transaction"
        className="h-9 w-full rounded-[0.75rem] border border-border bg-background pl-8 pr-9 text-xs outline-none transition-all placeholder:text-muted-foreground focus:border-primary/50 focus:ring-2 focus:ring-primary/10 [&::-webkit-search-cancel-button]:hidden"
      />
      <button
        type="button"
        aria-label="Clear and close search"
        // Keeps focus in the field, so its blur doesn't close it first.
        onMouseDown={(e) => e.preventDefault()}
        onClick={clear}
        className="absolute right-1 flex size-7 items-center justify-center text-muted-foreground transition-colors hover:text-foreground"
      >
        <X className="size-4" aria-hidden="true" />
      </button>
    </label>
  );
};

const ViewToggle = ({
  value,
  onChange,
}: {
  value: ViewMode;
  onChange: (view: ViewMode) => void;
}) => (
  // Phones always get cards, so the bar fits on one line.
  <div
    className="hidden items-center gap-1 sm:flex"
    role="group"
    aria-label="Invoice display"
  >
    {(
      [
        ["cards", "Card view", LayoutGrid],
        ["list", "List view", List],
      ] as const
    ).map(([mode, label, Icon]) => (
      <button
        key={mode}
        type="button"
        aria-label={label}
        aria-pressed={value === mode}
        onClick={() => onChange(mode)}
        className={cn(
          "flex size-9 items-center justify-center transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
          value === mode
            ? "bg-primary/10 text-primary"
            : "text-muted-foreground hover:text-foreground",
        )}
      >
        <Icon className="size-4" aria-hidden="true" />
      </button>
    ))}
  </div>
);

const ListMessage = ({ children }: { children: React.ReactNode }) => (
  <div className="col-span-full bg-card/40 px-4 py-12 text-center text-sm text-muted-foreground">
    {children}
  </div>
);

export default function DashboardView({
  isIntermediated,
  kindSwitch,
  primaryAction,
  notice,
  sidePanel,
  groups,
  selectedGroup,
  onSelectGroup,
  stats,
  statsLoading,
  formatTotal,
  unit,
  heroSecondary,
  roleTab,
  roleTabs,
  onRoleTab,
  query,
  onQuery,
  view,
  onView,
  invoices,
  isLoading,
  error,
  onRetry,
  expandedId,
  onToggle,
  page,
  hasNextPage,
  onPrev,
  onNext,
}: {
  isIntermediated: boolean;
  kindSwitch: React.ReactNode;
  primaryAction?: React.ReactNode;
  notice?: React.ReactNode;
  sidePanel?: React.ReactNode;
  groups: StatusGroup[];
  selectedGroup: StatusGroup;
  onSelectGroup: (id: string) => void;
  stats: Record<string, GroupStats>;
  statsLoading: boolean;
  formatTotal: (value: bigint) => string;
  unit: string;
  heroSecondary?: string;
  roleTab: RoleTab;
  /** The role tabs the wallet has invoices in; none hides the control. */
  roleTabs: RoleTab[];
  onRoleTab: (tab: RoleTab) => void;
  query: string;
  onQuery: (value: string) => void;
  view: ViewMode;
  onView: (view: ViewMode) => void;
  invoices: Invoice[];
  isLoading: boolean;
  error: string | null;
  onRetry: () => void;
  expandedId: string | null;
  onToggle: (invoiceId: bigint) => void;
  page: number;
  hasNextPage: boolean;
  onPrev: () => void;
  onNext: () => void;
}) {
  // The toolbar sits in the app's top bar, beside the logo, when there is one.
  const [toolbarSlot, setToolbarSlot] = useState<HTMLElement | null>(null);
  useEffect(() => {
    setToolbarSlot(document.getElementById(NAVBAR_ACTIONS_ID));
  }, []);

  const searchOpen = useNavbarSearchOpen();
  const toolbar = (
    <div
      className={cn(
        "flex min-w-0 items-center gap-1.5 sm:gap-3",
        searchOpen && "flex-1",
      )}
    >
      <SearchField value={query} onChange={onQuery} />
      {/* Hidden rather than unmounted, so an open form keeps its input. */}
      <div
        className={cn(
          "flex items-center gap-1.5 sm:gap-3",
          searchOpen && "hidden",
        )}
      >
        <ViewToggle value={view} onChange={onView} />
        {primaryAction}
      </div>
    </div>
  );

  const description = selectedGroup.description ? (
    <p className="text-xs leading-5 text-muted-foreground" aria-live="polite">
      {selectedGroup.description}
    </p>
  ) : null;

  return (
    <TooltipProvider delayDuration={150}>
      <div className="flex-1 md:grid md:grid-cols-[minmax(0,1fr)_minmax(15rem,25%)]">
        <div className="min-w-0 px-4 pb-10 pt-5 sm:px-8 md:px-6 lg:px-8">
          {toolbarSlot ? (
            createPortal(toolbar, toolbarSlot)
          ) : (
            <div className="mb-4 flex items-center justify-end">{toolbar}</div>
          )}

          <div>{kindSwitch}</div>

          {notice}

          <div className="mt-6 md:mt-8">
            <StatusHero
              group={selectedGroup}
              stats={stats[selectedGroup.id]}
              formatTotal={formatTotal}
              unit={unit}
              secondary={heroSecondary}
              isLoading={statsLoading}
            />
          </div>

          <div className="mt-6">
            <StatusTiles
              groups={groups}
              selectedId={selectedGroup.id}
              stats={stats}
              formatTotal={formatTotal}
              unit={unit}
              isLoading={statsLoading}
              onSelect={onSelectGroup}
            />
          </div>

          {roleTabs.length > 0 && (
            <div className="mt-4">
              <SegmentedControl<RoleTab>
                ariaLabel="Whose invoices"
                value={roleTab}
                onChange={onRoleTab}
                options={(
                  [
                    { value: "all", label: "All" },
                    {
                      value: "seller",
                      label: isIntermediated ? "Issued" : "Created by me",
                    },
                    {
                      value: "buyer",
                      label: isIntermediated ? "Received" : "Paid by me",
                    },
                  ] as const
                ).filter((option) => roleTabs.includes(option.value))}
              />
            </div>
          )}

          <div
            className={cn(
              "mt-3 grid grid-cols-1 items-start",
              view === "cards" ? "gap-4 lg:grid-cols-2" : "gap-3",
            )}
          >
            {isLoading && invoices.length === 0 ? (
              <ListMessage>
                <span className="animate-pulse">Loading invoices…</span>
              </ListMessage>
            ) : error && invoices.length === 0 ? (
              <ListMessage>
                <span className="block">{error}</span>
                <Button
                  variant="outline"
                  size="sm"
                  className="mt-3 rounded-none"
                  onClick={onRetry}
                >
                  Retry
                </Button>
              </ListMessage>
            ) : invoices.length === 0 ? (
              <ListMessage>
                <span className="block font-medium text-foreground">
                  No matching invoices
                </span>
                <span className="mt-1 block">
                  Try a different status or search term.
                </span>
              </ListMessage>
            ) : (
              invoices.map((invoice) => {
                const key = invoice.invoiceId.toString();
                const Card = isIntermediated ? IntermediatedCard : InvoiceCard;
                return (
                  <Card
                    key={`${key}-${invoice.type}`}
                    invoice={invoice}
                    isExpanded={expandedId === key}
                    onToggle={onToggle}
                  />
                );
              })
            )}
          </div>

          <InvoicePaginationControls
            page={page}
            hasNextPage={hasNextPage}
            isLoading={isLoading}
            onPrev={onPrev}
            onNext={onNext}
          />
        </div>

        <aside className="hidden md:block md:px-4 md:py-6 lg:px-7">
          <div className="sticky top-24 flex flex-col gap-5">
            {sidePanel}
            {description}
          </div>
        </aside>
      </div>

      {description && (
        <div className="sticky bottom-0 z-30 bg-background/95 px-4 py-4 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] backdrop-blur sm:px-8 md:hidden">
          {description}
        </div>
      )}
    </TooltipProvider>
  );
}
