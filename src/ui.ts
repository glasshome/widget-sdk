/**
 * `Icon` is the one ui part on the entry, the replacement for the `iconify-icon` element
 * (`iconify-icon` in the registry). Every other control comes as a `Widget` or `Sheet` part,
 * which import ui themselves, so they stay in the guest image while their names leave the entry.
 *
 * `@glasshome/ui/solid` is a vite external of this package: this re-export resolves to the
 * host-provided singleton at runtime, never a bundled copy.
 */
export { Icon } from "@glasshome/ui/solid";
