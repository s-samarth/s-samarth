import { ChevronDown } from "lucide-react";
import { gojoPitch } from "@/data/gojo";
import type { CallView } from "@/lib/gojo/call";
import { GojoBlocked, GojoEnded } from "./GojoAfter";
import { GojoLive } from "./GojoLive";
import { GojoPhoto } from "./GojoPhoto";
import { GojoConsent, GojoPitch } from "./GojoPitch";

interface GojoPanelProps {
  view: CallView;
  onMinimise: () => void;
  /** False on /gojo itself, where the link would point at the page you're on. */
  showLearnMore: boolean;
}

const duty = (view: CallView) => {
  if (["connecting", "listening", "thinking", "speaking"].includes(view.phase)) return { text: "● On a call", tone: "text-redpen" };
  if (view.blocked === "off" || view.blocked === "day") return { text: "○ Off duty", tone: "text-graphite-dim" };
  return { text: "● Online", tone: "text-[#0A7F63]" };
};

const Body = ({ view, showLearnMore }: Omit<GojoPanelProps, "onMinimise">) => {
  switch (view.phase) {
    case "consent":
      return <GojoConsent />;
    case "connecting":
    case "listening":
    case "thinking":
    case "speaking":
      return <GojoLive view={view} />;
    case "ended":
      return <GojoEnded view={view} />;
    case "blocked":
      return <GojoBlocked reason={view.blocked ?? "network"} />;
    default:
      return <GojoPitch showLearnMore={showLearnMore} />;
  }
};

/** The index card Gojo lives on: who it is, then whatever the call needs right now. */
export const GojoPanel = ({ view, onMinimise, showLearnMore }: GojoPanelProps) => {
  const { text, tone } = duty(view);
  return (
    <section aria-label="Gojo, Samarth's voice agent" className="card px-6 pb-6 pt-5">
      <span className="tape -top-3 left-1/2 -translate-x-1/2 -rotate-2" />
      <div className="flex items-center justify-between border-b-2 border-redpen/50 pb-2.5">
        <p className="label !text-[11px] !text-redpen">Agent on duty</p>
        <div className="flex items-center gap-2">
          <span className={`font-mono text-[11px] uppercase tracking-[0.14em] ${tone}`}>{text}</span>
          <button
            type="button"
            onClick={onMinimise}
            aria-label="Minimise Gojo"
            className="-mr-2 grid h-11 w-11 place-items-center text-graphite-dim transition-colors hover:text-graphite"
          >
            <ChevronDown size={18} />
          </button>
        </div>
      </div>

      <div className="mt-4 flex items-center gap-4">
        <GojoPhoto className="rotate-2" />
        <div className="min-w-0">
          <p className="headline text-[42px]">Gojo</p>
          <p className="mt-1 text-[17px] text-graphite-dim">Samarth's AI assistant</p>
          <p className="hand mt-1 text-[21px]">{gojoPitch.aside}</p>
        </div>
      </div>

      <div className="mt-5">
        <Body view={view} showLearnMore={showLearnMore} />
      </div>
      <p className="hand mt-5 text-[19px] text-graphite-soft">ears and voice by Sarvam</p>
    </section>
  );
};
