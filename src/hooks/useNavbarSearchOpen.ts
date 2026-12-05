import { useSyncExternalStore } from "react";
import { isNavbarSearchOpen, subscribeNavbarSearch } from "@/lib/navbarSlot";

/** Whether a page's search is open in the top bar. */
export const useNavbarSearchOpen = () =>
  useSyncExternalStore(subscribeNavbarSearch, isNavbarSearchOpen, () => false);
