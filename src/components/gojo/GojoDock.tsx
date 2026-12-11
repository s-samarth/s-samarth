import { useCallback, useEffect, useState } from "react";
import { Mic } from "lucide-react";
import gojo from "@/assets/gojo.webp";
import { gojoPitch } from "@/data/gojo";
import { GojoPanel } from "./GojoPanel";
import { mmss, useGojoCall, useOpenRequests, useSecondsLeft } from "./useGojo";
import "@/styles/gojo.css";

const LIVE = ["connecting", "listening", "thinking", "speaking"];

/**
 * Gojo, pinned to the bottom right of the page so it follows you down
 * without moving anything on it. Closed, it's a small stamp-style button;
 * open, the panel sits above the page (a sheet on phones). Minimising
 * during a call keeps the call going, and the button shows the clock.
 */
export const GojoDock = ({
  showLearnMore = true,
}: {
  showLearnMore?: boolean;
}) => {
  const view = useGojoCall();
  const [open, setOpen] = useState(false);
  const live = LIVE.includes(view.phase);
  const left = useSecondsLeft(live ? view.endsAt : null);
  const show = useCallback(() => setOpen(true), []);
  useOpenRequests(show);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  // Room under the footer, so the launcher never sits on the page's last links.
  const spacer = <div aria-hidden="true" className="h-20" />;

  if (open) {
    return (
      <>
        {spacer}
        <div className="fixed inset-x-0 bottom-0 z-30 max-h-[88vh] overflow-y-auto pt-3 md:inset-x-auto md:bottom-5 md:right-5 md:max-h-[calc(100vh-6rem)] md:w-[384px]">
          <GojoPanel
            view={view}
            onMinimise={() => setOpen(false)}
            showLearnMore={showLearnMore}
          />
        </div>
      </>
    );
  }

  return (
    <>
      {spacer}
      <button
        type="button"
        onClick={show}
        aria-label={
          live
            ? "Open your call with Gojo"
            : "Call Gojo, Samarth's AI assistant"
        }
        className="fixed bottom-4 right-4 z-30 flex items-center gap-3 border-2 border-graphite bg-graphite py-1.5 pl-1.5 pr-4 text-left text-paper shadow-[3px_3px_0_theme(colors.marker)] transition-all duration-200 hover:-translate-x-px hover:-translate-y-px hover:shadow-[5px_5px_0_theme(colors.marker)] md:bottom-5 md:right-5"
      >
        <img src={gojo} alt="" className="h-11 w-11 object-cover object-top" />
        <span className="min-w-0">
          <span className="flex items-center gap-1.5 font-mono text-[12px] font-medium uppercase tracking-[0.12em]">
            {live ? (
              <>
                <span className="gojo-blink h-2 w-2 rounded-full bg-redpen" />{" "}
                On a call · {mmss(left)}
              </>
            ) : (
              <>
                <Mic size={13} /> Call Gojo
              </>
            )}
          </span>
          <span className="hidden font-serif text-[15px] text-paper/80 sm:block">
            {gojoPitch.oneLiner}
          </span>
        </span>
      </button>
    </>
  );
};
