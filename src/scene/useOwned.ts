import { useEffect, useMemo } from "react";

/** Builds Three objects once per `deps` and frees their GPU memory when they are replaced or unmounted. */
export function useOwned<T extends { free: () => void }>(make: () => T, deps: unknown[]): T {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const owned = useMemo(make, deps);
  useEffect(() => () => owned.free(), [owned]);
  return owned;
}
