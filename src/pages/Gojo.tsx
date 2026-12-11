import { Footer } from "@/components/Footer";
import { GojoDock } from "@/components/gojo/GojoDock";
import { GojoHero } from "@/components/gojo/page/GojoHero";
import { GojoCallSteps, GojoRules } from "@/components/gojo/page/GojoHow";
import { GojoInbox } from "@/components/gojo/page/GojoInbox";
import { GojoLimits } from "@/components/gojo/page/GojoLimits";
import { GojoNav } from "@/components/gojo/page/GojoNav";
import { useRouteTitle } from "@/seo/useRouteTitle";

/**
 * /gojo: what Samarth's voice agent is, what it will and won't say, how a
 * call goes, what Samarth receives, and the limits. Reached from "Learn
 * more about Gojo" in the panel. The panel itself is docked here too.
 */
const Gojo = () => {
  useRouteTitle("/gojo");
  return (
    <div className="min-h-screen">
      <GojoNav />
      <main className="relative z-10">
        <GojoHero />
        <GojoRules />
        <GojoCallSteps />
        <GojoInbox />
        <GojoLimits />
      </main>
      <Footer />
      <GojoDock showLearnMore={false} />
    </div>
  );
};

export default Gojo;
