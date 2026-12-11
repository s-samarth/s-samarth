import { callSteps, gojoWill, gojoWont } from "@/data/gojo";
import { PageHead } from "../../notebook/PageHead";
import { Reveal } from "../../Reveal";

const tilts = ["-rotate-[0.5deg]", "rotate-[0.4deg]", "rotate-[0.2deg]", "-rotate-[0.3deg]", "rotate-[0.5deg]"];

const RuleCard = ({ title, items, tone, tilt }: { title: string; items: string[]; tone: string; tilt: string }) => (
  <div className={`card card-ruled h-full px-6 pb-6 pt-4 ${tilt}`}>
    <p className={`label border-b-2 border-redpen/50 pb-2 !text-[11px] ${tone}`}>{title}</p>
    <ul className="mt-2 text-[17px] leading-8 text-graphite">
      {items.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  </div>
);

/** Page two: the house rules, as two index cards. */
export const GojoRules = () => (
  <section id="rules">
    <div className="page-x py-20 md:py-28">
      <PageHead
        page="02"
        name="House rules"
        title={
          <>
            What Gojo will, and <em className="text-redpen">won't,</em> do.
          </>
        }
        lede="Gojo speaks for me, so it is careful about what it says. Anything it won't answer goes into my summary, and I reply myself."
      />
      <div className="mt-14 grid grid-cols-[minmax(0,1fr)] gap-8 md:grid-cols-2">
        <Reveal>
          <RuleCard title="Gojo will" items={gojoWill} tone="!text-biro" tilt="-rotate-[0.4deg]" />
        </Reveal>
        <Reveal delay={0.08}>
          <RuleCard title="Gojo won't" items={gojoWont} tone="!text-redpen" tilt="rotate-[0.5deg]" />
        </Reveal>
      </div>
    </div>
  </section>
);

/** Page three: a call from dialling to the minutes, as numbered index cards. */
export const GojoCallSteps = () => (
  <section id="call">
    <div className="page-x py-20 md:py-28">
      <PageHead
        page="03"
        name="A call"
        title={
          <>
            A call, start to <em className="text-redpen">finish.</em>
          </>
        }
        lede="Turn by turn, like a walkie-talkie that knows when you've stopped talking."
      />
      <div className="mt-14 grid grid-cols-[minmax(0,1fr)] gap-7 sm:grid-cols-2 lg:grid-cols-5">
        {callSteps.map((step, i) => (
          <Reveal key={step.title} delay={0.05 * i} className="min-w-0">
            <div className={`card h-full px-5 pb-5 pt-4 ${tilts[i % tilts.length]}`}>
              <p className="label !text-[10px] !text-redpen">{String(i + 1).padStart(2, "0")}</p>
              <h3 className="mt-1.5 font-serif text-[1.3rem] font-medium leading-snug text-graphite">{step.title}</h3>
              <p className="mt-2.5 text-[15.5px] leading-relaxed text-graphite-dim">{step.body}</p>
            </div>
          </Reveal>
        ))}
      </div>
    </div>
  </section>
);
