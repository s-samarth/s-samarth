import { ArrowRight } from "lucide-react";
import { gojoFacts, pipeline } from "@/data/gojo";
import { PageHead } from "../../notebook/PageHead";
import { Reveal } from "../../Reveal";
import { CallStamp } from "./GojoHero";

/** Page five: the limits and privacy, then how a turn travels, then the call to action. */
export const GojoLimits = () => (
  <section id="limits">
    <div className="page-x py-20 md:py-28">
      <PageHead
        page="05"
        name="Limits and privacy"
        title={
          <>
            Seven minutes, then it <em className="text-redpen">hangs up.</em>
          </>
        }
        lede="Every call spends real speech and voice credits, so Gojo has a budget a bot can't run up. Your voice is heard, never kept."
      />
      <Reveal className="mt-14">
        <dl className="grid grid-cols-[minmax(0,1fr)] gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {gojoFacts.map((f) => (
            <div key={f.what} className="border-t-2 border-graphite pt-3">
              <dt className="headline text-[2.1rem]">{f.value}</dt>
              <dd className="mt-1.5 text-[16px] leading-snug text-graphite-dim">{f.what}</dd>
            </div>
          ))}
        </dl>
      </Reveal>

      <div className="mt-20">
        <p className="label">How one turn travels</p>
        <ol className="mt-5 grid grid-cols-[minmax(0,1fr)] gap-6 md:grid-cols-4">
          {pipeline.map((step, i) => (
            <Reveal key={step.title} delay={0.05 * i} className="min-w-0">
              <li className="flex h-full items-start gap-2">
                <div className="min-w-0 flex-1">
                  <h3 className="font-serif text-[1.25rem] font-medium text-graphite">{step.title}</h3>
                  <p className="mt-1.5 text-[15.5px] leading-relaxed text-graphite-dim">{step.body}</p>
                </div>
                {i < pipeline.length - 1 && <ArrowRight size={18} className="mt-1.5 hidden shrink-0 text-redpen md:block" />}
              </li>
            </Reveal>
          ))}
        </ol>
        <p className="hand mt-8 -rotate-1 text-[22px]">
          no database: every line Gojo says is signed, so nobody can put words in its mouth
        </p>
      </div>

      <div className="mt-20 flex flex-col items-start gap-6 border-t-2 border-graphite pt-10 md:flex-row md:items-center md:justify-between">
        <p className="headline text-[2rem] md:text-[2.4rem]">
          Your agent can call <em className="text-redpen">mine.</em>
        </p>
        <CallStamp />
      </div>
    </div>
  </section>
);
