import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/** False on the server and first paint, true once browser-only values can be read. */
export const useHydrated = () => useSyncExternalStore(subscribe, () => true, () => false);
