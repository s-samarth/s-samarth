import { useEffect, useRef } from "react";
import { PhoneOff } from "lucide-react";
import { gojoLimits } from "@/data/gojo";
import { gojoCall, type CallView, type Line } from "@/lib/gojo/call";
import { mmss, useSecondsLeft } from "./useGojo";

const status = (view: CallView) => {
  if (view.phase === "connecting") return "Dialling…";
  if (view.phase === "thinking") return "Gojo is thinking…";
  if (view.phase === "speaking") return "Gojo is speaking";
  return view.hearing ? "Go on, Gojo's listening" : "Listening. Pause and Gojo answers.";
};

/** Gojo's line being spoken gets the site's highlighter, swiping along with the voice. */
const Spoken = ({ text, spoken }: { text: string; spoken: number }) => {
  const cut = Math.round(text.length * spoken);
  return (
    <>
      <span className="hl">{text.slice(0, cut)}</span>
      {text.slice(cut)}
    </>
  );
};

const Wave = () => (
  <span aria-hidden="true" className="gojo-wave flex h-6 items-center gap-[3px]">
    {[0, 1, 2, 3, 4].map((i) => (
      <span key={i} style={{ animationDelay: `${i * 0.15}s` }} />
    ))}
  </span>
);

const TranscriptLine = ({ line, speaking, spoken }: { line: Line; speaking: boolean; spoken: number }) => (
  <div>
    <p className={`label !text-[10px] ${line.who === "gojo" ? "!text-redpen" : "!text-biro"}`}>{line.who === "gojo" ? "Gojo" : "You"}</p>
    <p className="mt-0.5 text-[16px] leading-snug text-graphite">{speaking ? <Spoken text={line.text} spoken={spoken} /> : line.text}</p>
  </div>
);

/** During a call: the clock, what Gojo is doing, and the transcript so far. */
export const GojoLive = ({ view }: { view: CallView }) => {
  const left = useSecondsLeft(view.endsAt);
  const scroller = useRef<HTMLDivElement>(null);
  const late = view.endsAt !== null && left <= gojoLimits.wrapUpSeconds;
  const voiced = view.phase === "speaking" || (view.phase === "listening" && view.hearing);

  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: "smooth" });
  }, [view.lines.length]);

  return (
    <div>
      <div className="flex items-center justify-between font-mono text-[12px] uppercase tracking-[0.14em]">
        <span className="flex items-center gap-2 text-redpen">
          <span className="gojo-blink h-2 w-2 rounded-full bg-redpen" /> Live
        </span>
        <span className={late ? "text-redpen" : "text-graphite-dim"}>{view.endsAt ? `${mmss(left)} left` : "–:––"}</span>
      </div>
      <div className="mt-2 h-1 bg-graphite/10">
        <div className="h-1 bg-redpen transition-[width] duration-500" style={{ width: `${(left / gojoLimits.callSeconds) * 100}%` }} />
      </div>

      <div className="mt-4 flex min-h-10 items-center gap-3" aria-live="polite">
        {voiced && <Wave />}
        <span className="hand text-[24px]">{status(view)}</span>
      </div>

      <div ref={scroller} className="mt-2 flex max-h-[38vh] flex-col gap-3 overflow-y-auto bg-paper p-3.5 md:max-h-[300px]">
        {view.lines.map((line, i) => (
          <TranscriptLine
            key={i}
            line={line}
            speaking={view.phase === "speaking" && i === view.lines.length - 1}
            spoken={view.spoken}
          />
        ))}
      </div>
      {view.note && <p className="hand mt-3 text-[22px] !text-redpen">{view.note}</p>}

      <button
        type="button"
        onClick={gojoCall.hangUp}
        className="mt-4 inline-flex min-h-12 w-full items-center justify-center gap-2 bg-redpen font-mono text-[13px] font-medium uppercase tracking-[0.12em] text-paper transition-opacity hover:opacity-90"
      >
        <PhoneOff size={15} /> Hang up
      </button>
    </div>
  );
};
