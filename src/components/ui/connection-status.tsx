"use client";

import { useEffect, useState } from "react";
import { WifiOff } from "lucide-react";

/**
 * Tells the user when the browser has lost the network, and confirms when it is
 * back. Portal pages read from the server on every navigation, so a silent
 * offline state looks like a broken app: this names it instead.
 */
export function ConnectionStatus() {
  const [offline, setOffline] = useState(false);
  const [recovered, setRecovered] = useState(false);

  useEffect(() => {
    const drop = () => {
      setOffline(true);
      setRecovered(false);
    };
    const restore = () => {
      setOffline(false);
      setRecovered(true);
      const timer = setTimeout(() => setRecovered(false), 4000);
      return () => clearTimeout(timer);
    };

    setOffline(!navigator.onLine);
    window.addEventListener("offline", drop);
    window.addEventListener("online", restore);
    return () => {
      window.removeEventListener("offline", drop);
      window.removeEventListener("online", restore);
    };
  }, []);

  if (!offline && !recovered) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className={
        offline
          ? "fixed inset-x-0 top-0 z-[70] flex items-center justify-center gap-2 bg-ink px-4 py-2 text-center text-[13px] font-medium text-white print:hidden"
          : "fixed inset-x-0 top-0 z-[70] flex items-center justify-center gap-2 bg-success-700 px-4 py-2 text-center text-[13px] font-medium text-white print:hidden"
      }
    >
      {offline ? (
        <>
          <WifiOff className="size-4 shrink-0" strokeWidth={2} aria-hidden />
          You are offline. Changes cannot be saved until the connection returns.
        </>
      ) : (
        <>Back online. Saving works again.</>
      )}
    </div>
  );
}
