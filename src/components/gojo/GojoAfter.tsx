import { gojoLimits } from "@/data/gojo";
import { gojoCall, type Blocked, type CallView } from "@/lib/gojo/call";
import { mmss } from "./useGojo";

/** After the call: the stamp, like the ticket form's "Received". */
export const GojoEnded = ({ view }: { view: CallView }) => {
  const said = view.lines.some((l) => l.who === "you");
  return (
    <div>
      <div className="relative min-h-[64px] pt-2">
        <span className="inline-block -rotate-[8deg] border-[3px] border-redpen px-4 py-2 font-mono text-[19px] font-medium uppercase tracking-[0.14em] text-redpen mix-blend-multiply">
          {said ? "Minutes sent" : "No minutes"}
        </span>
      </div>
      <p className="mt-4 text-[17px] leading-relaxed text-graphite-dim">
        {said
          ? `Call over after ${mmss(Math.round(view.lasted / 1000))}. Samarth has the summary. If you left an email, the reply comes from a human.`
          : "You didn't get a word in, so there's nothing to send. Call again whenever you like."}
      </p>
      <button type="button" onClick={gojoCall.reset} className="btn-pen mt-5">
        Back to the notebook
      </button>
    </div>
  );
};

const copy: Record<Blocked, { title: string; body: string; action: "retry" | "ticket" }> = {
  mic: {
    title: "Gojo can't hear you.",
    body: "Your browser said no to the microphone. Allow it from the icon in the address bar, then try again. No call was started, so nothing was used up.",
    action: "retry",
  },
  caller: {
    title: `${gojoLimits.callsPerHourPerCaller} calls an hour per caller.`,
    body: "You've had your turn with Gojo for now. Try again in an hour, or raise a ticket: it lands in the same inbox.",
    action: "ticket",
  },
  day: {
    title: "Gojo has taken enough calls for today.",
    body: "Even agents have a daily budget. Raise a ticket instead: it lands in the same inbox.",
    action: "ticket",
  },
  off: {
    title: "Gojo is off duty right now.",
    body: "Samarth hasn't switched Gojo on here yet. Raise a ticket instead: it lands in the same inbox.",
    action: "ticket",
  },
  over: { title: "That call has ended.", body: "Start a new one whenever you like.", action: "retry" },
  network: {
    title: "The line dropped.",
    body: "Gojo couldn't be reached. Check your connection and try again.",
    action: "retry",
  },
};

/** A call that couldn't start, and what to do instead. */
export const GojoBlocked = ({ reason }: { reason: Blocked }) => {
  const { title, body, action } = copy[reason];
  return (
    <div>
      <h2 className="headline text-[26px] leading-[1.1]">{title}</h2>
      <p className="mt-3 text-[17px] leading-relaxed text-graphite-dim">{body}</p>
      {action === "retry" ? (
        <button type="button" onClick={() => void gojoCall.start()} className="btn-stamp mt-6 w-full justify-center !py-3 !text-[14px]">
          Try again
        </button>
      ) : (
        <a href="/#ticket" onClick={gojoCall.reset} className="btn-stamp mt-6 w-full justify-center !py-3 !text-[14px]">
          Raise a ticket
        </a>
      )}
    </div>
  );
};
