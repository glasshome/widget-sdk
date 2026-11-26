import { createSignal, onCleanup, onMount } from "solid-js";

/** Below Tailwind's `sm` edge a held tile's sheet comes up from the bottom, as ui's dialogs do. */
export function createNarrow() {
  const query = "(max-width: 639px)";
  const [narrow, setNarrow] = createSignal(
    typeof window !== "undefined" && window.matchMedia(query).matches,
  );
  onMount(() => {
    const mql = window.matchMedia(query);
    const onChange = () => setNarrow(mql.matches);
    mql.addEventListener("change", onChange);
    onCleanup(() => mql.removeEventListener("change", onChange));
  });
  return narrow;
}
