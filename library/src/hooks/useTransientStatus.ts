import { useEffect, useRef, useState } from 'react';

const DEFAULT_DURATION_MS = 2500;

/**
 * A message that clears itself after a short while, e.g. "Copied".
 */
export function useTransientStatus(
  duration = DEFAULT_DURATION_MS,
): [string | undefined, (message: string) => void] {
  const [message, setMessage] = useState<string>();
  const timer = useRef<ReturnType<typeof setTimeout>>();

  useEffect(
    () => () => {
      if (timer.current) {
        clearTimeout(timer.current);
      }
    },
    [],
  );

  const show = (next: string) => {
    setMessage(next);
    if (timer.current) {
      clearTimeout(timer.current);
    }
    timer.current = setTimeout(() => setMessage(undefined), duration);
  };
  return [message, show];
}
