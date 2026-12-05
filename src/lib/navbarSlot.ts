/** Where a page can render its own toolbar inside the app's top bar. */
export const NAVBAR_ACTIONS_ID = "navbar-actions";

// While a page's search is open it takes the whole bar beside the logo.
let searchOpen = false;
const listeners = new Set<() => void>();

export const setNavbarSearchOpen = (open: boolean) => {
  if (open === searchOpen) return;
  searchOpen = open;
  listeners.forEach((listener) => listener());
};

export const isNavbarSearchOpen = () => searchOpen;

export const subscribeNavbarSearch = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};
