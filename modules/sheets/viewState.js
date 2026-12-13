// A sheet re-renders on every field change (submitOnChange), which replaces its HTML.
// Scroll position and focus are remembered before and put back after the render.

export function captureViewState(root) {
    if (!root) return null;
    const focused = root.ownerDocument.activeElement;
    return {
        scrollTop: root.querySelector(".scroller")?.scrollTop ?? 0,
        focusName: root.contains(focused) ? focused.name : null
    };
}

/** Call only after the active tab is shown again: a hidden tab cannot be scrolled or focused. */
export function restoreViewState(root, state) {
    if (!state) return;
    if (state.focusName) root.querySelector(`[name="${state.focusName}"]`)?.focus({ preventScroll: true });
    const scroller = root.querySelector(".scroller");
    if (scroller) scroller.scrollTop = state.scrollTop;
}
