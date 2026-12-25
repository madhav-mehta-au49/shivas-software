"use client";

import { useEffect, useState } from "react";

// Reusable hook that reads from a store and re-renders on changes.
export function useStore<T>(store: {
  read: () => T[];
  subscribe: (l: () => void) => () => void;
}): T[] {
  const [data, setData] = useState<T[]>([]);

  useEffect(() => {
    const refresh = () => setData(store.read());
    const unsub = store.subscribe(refresh);
    refresh();
    // Also refresh if another tab changes the same key.
    const onStorage = () => setData(store.read());
    window.addEventListener("storage", onStorage);
    return () => {
      unsub();
      window.removeEventListener("storage", onStorage);
    };
  }, [store]);

  return data;
}