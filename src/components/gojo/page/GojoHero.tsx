import { Mic } from "lucide-react";
import { gojoPitch } from "@/data/gojo";
import { riseDelay } from "@/lib/rise";
import { Highlight } from "../../notebook/Highlight";
import { GojoPhoto } from "../GojoPhoto";
import { openGojo } from "../useGojo";

/** The primary action on /gojo, reused at the bottom of the page. One per view. */
export const CallStamp = () => (
  <button type="button" onClick={openGojo} className="btn-stamp !px-6 !py-3 !text-[14px]">
    <Mic size={16} /> Call Gojo
  </button>
);

/** /gojo's first screen: the dare, in the same shape as the product pages' heroes. */
export const GojoHero = () => (
  <section id="top" className="relative">
    <div className="page-x pb-16 pt-24 md:pb-24 md:pt-28">
      <p className="rise label relative" style={riseDelay(0.1)}>
        <span className="!text-redpen">p.01 · </span>Voice agent · Samarth's, on duty · Built on Sarvam
      </p>

      <div className="mt-10 grid grid-cols-[minmax(0,1fr)] items-center gap-x-16 gap-y-14 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)]">
        <div>
          <h1 className="rise headline text-[3.4rem] sm:text-7xl md:text-[5.2rem]" style={riseDelay(0.2)}>
            Gojo
          </h1>
          <p className="rise mt-5 max-w-xl text-[21px] leading-snug text-graphite md:text-[24px]" style={riseDelay(0.3)}>
            {gojoPitch.headline}{" "}
            <em>
              <Highlight delay={1}>{gojoPitch.punch}</Highlight>
            </em>
          </p>
          <p className="rise lede mt-4 max-w-xl" style={riseDelay(0.4)}>
            Gojo is my AI assistant. It has read every page of this notebook and talks for me on a voice call, in
            English or Hinglish. Three minutes, then it hangs up and emails me the minutes.
          </p>
          <div className="rise mt-9 flex flex-wrap items-center gap-6" style={riseDelay(0.5)}>
            <CallStamp />
            <a href="#call" className="btn-pen">
              How a call works
            </a>
          </div>
          <p className="rise hand mt-8 -rotate-1 text-[24px]" style={riseDelay(0.7)}>
            yes, it actually emails me
          </p>
        </div>

        <div className="rise relative justify-self-center lg:justify-self-end" style={riseDelay(0.35)}>
          <span className="tape -top-3 left-1/2 -translate-x-1/2 rotate-2" />
          <GojoPhoto size="h-[340px] w-[240px] sm:h-[400px] sm:w-[280px]" caption="fig. 1 · Gojo, on duty" className="rotate-[1.2deg]" />
        </div>
      </div>
    </div>
  </section>
);
