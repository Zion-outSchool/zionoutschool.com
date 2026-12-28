import { useState } from "react";
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [message, setMessage] = useState("");
  const run = async (
    action: () => Promise<unknown>,
    success?: () => void | Promise<void>,
  ) => {
    setBusy(true);
    setError(null);
    setMessage("");
    try {
      await action();
      await success?.();
    } catch (error) {
      setError(error);
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, message, setMessage, run };
}
