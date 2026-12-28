import { useCallback, useEffect, useRef, useState } from "react";

/** Runs one cancellable request at a time and tracks how it is going. */
export function useWriter() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const controllerRef = useRef<AbortController | null>(null);

  const cancel = useCallback(() => {
    controllerRef.current?.abort();
    setBusy(false);
  }, []);
  useEffect(() => () => controllerRef.current?.abort(), []);

  const run = async (task: (signal: AbortSignal) => Promise<void>) => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setBusy(true);
    setError(null);
    try {
      await task(controller.signal);
    } catch (cause) {
      if (controller.signal.aborted) return;
      setError(cause instanceof Error ? cause.message : "Something failed.");
    }
    if (!controller.signal.aborted) setBusy(false);
  };

  return { busy, error, run, cancel };
}
