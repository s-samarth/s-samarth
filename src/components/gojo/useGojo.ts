import { useEffect, useState, useSyncExternalStore } from "react";
import { gojoCall, type CallView } from "@/lib/gojo/call";

/** The live state of the page's one call with Gojo. */
export const useGojoCall = (): CallView =>
  useSyncExternalStore(gojoCall.subscribe, gojoCall.getView, gojoCall.getView);

const OPEN_EVENT = "gojo:open";

/** Opens the Gojo panel from anywhere on the page, e.g. a "Call Gojo" button on /gojo. */
export const openGojo = () => window.dispatchEvent(new Event(OPEN_EVENT));

export const useOpenRequests = (onOpen: () => void) => {
  useEffect(() => {
    window.addEventListener(OPEN_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_EVENT, onOpen);
  }, [onOpen]);
};

/** Seconds until `endsAt`, ticking twice a second while there is one. */
export const useSecondsLeft = (endsAt: number | null) => {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!endsAt) return;
    const id = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(id);
  }, [endsAt]);
  return endsAt ? Math.max(0, Math.ceil((endsAt - now) / 1000)) : 0;
};

export const mmss = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
