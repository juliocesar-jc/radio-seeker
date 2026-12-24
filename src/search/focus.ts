export const SEARCH_INPUT_ID = 'search-input';
let pending = false;

/** Focuses the search field, now or as soon as its page finishes loading. */
export function focusSearch() {
  const input = document.getElementById(SEARCH_INPUT_ID);
  if (input) input.focus();
  else pending = true;
}

/** Called by the search field once it is on the page. */
export function claimPendingFocus() {
  if (!pending) return;
  pending = false;
  focusSearch();
}
