import { useEffect } from "react";
import { ArrowRight, Mic } from "lucide-react";
import greetingUrl from "@/assets/gojo-greeting.mp3";
import { GOJO_PATH, gojoPitch, houseRules } from "@/data/gojo";
import { gojoCall } from "@/lib/gojo/call";

/** Before a call: the dare, the house rules and the button. One tap and Gojo is talking. */
export const GojoPitch = ({ showLearnMore }: { showLearnMore: boolean }) => {
  // Fetch the greeting while the caller reads, so it plays the instant they tap.
  useEffect(() => void fetch(greetingUrl).catch(() => undefined), []);
  return (
    <div>
      <h2 className="headline text-[28px] leading-[1.08]">
        {gojoPitch.headline} <em className="text-redpen">{gojoPitch.punch}</em>
      </h2>
      <p className="mt-3 text-[17px] leading-relaxed text-graphite-dim">
        {gojoPitch.body}
      </p>

      <div className="card-ruled mt-5 bg-paper px-4 pb-2 pt-3">
        <p className="label !text-[11px]">Gojo's house rules</p>
        <ol className="mt-1 list-decimal pl-5 text-[16px] leading-8">
          {houseRules.map((rule) => (
            <li key={rule}>{rule}</li>
          ))}
        </ol>
      </div>

      <button
        type="button"
        onClick={() => void gojoCall.start()}
        className="btn-stamp mt-6 w-full justify-center !py-3 !text-[14px]"
      >
        <Mic size={16} /> Call Gojo
      </button>
      <p className="label mt-3 text-center !text-[10.5px] !tracking-[0.08em]">
        7 min max · uses your mic · transcribed for Samarth, audio not kept
      </p>
      {showLearnMore && (
        <a href={GOJO_PATH} className="btn-pen mt-5">
          Learn more about Gojo <ArrowRight size={14} />
        </a>
      )}
    </div>
  );
};
