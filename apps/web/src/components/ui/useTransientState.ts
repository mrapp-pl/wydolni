"use client";

import { useEffect, useRef, useState } from "react";

/** Default time a transient message stays visible. */
export const TRANSIENT_MS = 4000;

/** Framework-free timer: every `show` restarts the countdown; `cancel` clears it. */
export function createTransient<T>(set: (value: T) => void, idle: T, ms: number) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const cancel = () => {
    if (timer !== undefined) clearTimeout(timer);
    timer = undefined;
  };
  const show = (value: T) => {
    cancel();
    set(value);
    timer = setTimeout(() => {
      timer = undefined;
      set(idle);
    }, ms);
  };
  return { show, cancel };
}

/** State that returns to `idle` `ms` after the last `show`; the timer is cleared on unmount. */
export function useTransientState<T>(idle: T, ms: number = TRANSIENT_MS): [T, (value: T) => void] {
  const [value, setValue] = useState<T>(idle);
  const ref = useRef<ReturnType<typeof createTransient<T>> | null>(null);
  if (ref.current === null) ref.current = createTransient(setValue, idle, ms);
  useEffect(() => {
    const transient = ref.current;
    return () => transient?.cancel();
  }, []);
  return [value, (next) => ref.current?.show(next)];
}
