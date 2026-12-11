import { useState } from "react";
import { ArrowRight, Mic } from "lucide-react";
import { GOJO_PATH, gojoPitch, houseRules } from "@/data/gojo";
import { gojoCall } from "@/lib/gojo/call";

/** Before a call: the dare, the house rules and the button. */
export const GojoPitch = ({ showLearnMore }: { showLearnMore: boolean }) => (
  <div>
    <h2 className="headline text-[28px] leading-[1.08]">
      {gojoPitch.headline} <em className="text-redpen">{gojoPitch.punch}</em>
    </h2>
    <p className="mt-3 text-[17px] leading-relaxed text-graphite-dim">{gojoPitch.body}</p>

    <div className="card-ruled mt-5 bg-paper px-4 pb-2 pt-3">
      <p className="label !text-[11px]">Gojo's house rules</p>
      <ol className="mt-1 list-decimal pl-5 text-[16px] leading-8">
        {houseRules.map((rule) => (
          <li key={rule}>{rule}</li>
        ))}
      </ol>
    </div>

    <button type="button" onClick={gojoCall.askConsent} className="btn-stamp mt-6 w-full justify-center !py-3 !text-[14px]">
      <Mic size={16} /> Call Gojo
    </button>
    <p className="label mt-3 text-center !text-[10.5px] !tracking-[0.08em]">7 min max · transcribed · Samarth gets a summary</p>
    {showLearnMore && (
      <a href={GOJO_PATH} className="btn-pen mt-5">
        Learn more about Gojo <ArrowRight size={14} />
      </a>
    )}
  </div>
);

/** The consent step: what happens to the caller's voice, and an optional reply address. */
export const GojoConsent = () => {
  const [email, setEmail] = useState("");
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void gojoCall.start(email);
      }}
    >
      <h2 className="headline text-[28px]">Before you dial</h2>
      <p className="mt-3 text-[17px] leading-relaxed text-graphite-dim">
        Your mic turns on when you press Start. What you say is transcribed and Samarth gets a written summary. The audio
        isn't kept.
      </p>
      <label htmlFor="gojo-email" className="label mt-5 block !text-[11px]">
        Your email, if you want a human reply
      </label>
      <input
        id="gojo-email"
        type="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="optional"
        autoComplete="email"
        className="mt-1.5 w-full border-0 border-b border-biro/45 bg-transparent px-0.5 py-2 font-serif text-[18px] text-graphite placeholder:text-graphite-soft focus:border-biro focus:outline-none"
      />
      <div className="mt-6 flex items-center gap-5">
        <button type="submit" className="btn-stamp flex-1 justify-center !py-3 !text-[14px]">
          Start call
        </button>
        <button type="button" onClick={gojoCall.reset} className="btn-pen">
          Not now
        </button>
      </div>
    </form>
  );
};
