import { sampleSummary } from "@/data/gojo";
import { PageHead } from "../../notebook/PageHead";
import { Reveal } from "../../Reveal";

const Part = ({ title, items, red }: { title: string; items: string[]; red?: boolean }) => (
  <div className="mt-5">
    <p className={`label !text-[11px] ${red ? "!text-redpen" : ""}`}>{title}</p>
    <ul className="mt-1.5 list-disc pl-5 text-[17px] leading-relaxed text-graphite">
      {items.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  </div>
);

/** Page four: what Gojo sends me after a call, as an illustrative email. */
export const GojoInbox = () => (
  <section id="inbox">
    <div className="page-x py-20 md:py-28">
      <PageHead
        page="04"
        name="Inbox"
        title={
          <>
            What lands in my <em className="text-redpen">inbox.</em>
          </>
        }
        lede="A minute after you hang up: who called, what they wanted, what's waiting on me, and the full transcript below it."
      />
      <Reveal className="mt-14 max-w-2xl">
        <div className="card -rotate-[0.4deg] px-6 pb-7 pt-5 md:px-8">
          <span className="tape -top-3 left-10 -rotate-3" />
          <p className="label border-b-2 border-redpen/50 pb-2.5 !text-[11px]">
            Subject · <span className="normal-case tracking-normal text-graphite">{sampleSummary.subject}</span>
          </p>
          <p className="label mt-5 !text-[11px]">The gist</p>
          <p className="mt-1.5 text-[17px] leading-relaxed text-graphite">{sampleSummary.gist}</p>
          <Part title="Needs you" items={sampleSummary.needsYou} red />
          <Part title="What Gojo told them" items={sampleSummary.told} />
          <Part title="Flags" items={sampleSummary.flags} />
        </div>
        <p className="hand mt-6 rotate-[0.6deg] text-[22px]">illustrative: a sample, not a real call</p>
      </Reveal>
    </div>
  </section>
);
