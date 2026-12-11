import { Navigation } from "@/components/Navigation";
import { HeroSection } from "@/components/HeroSection";
import { WhoSection } from "@/components/WhoSection";
import { ProjectsSection } from "@/components/ProjectsSection";
import { ArticlesSection } from "@/components/ArticlesSection";
import { ContactSection } from "@/components/ContactSection";
import { Footer } from "@/components/Footer";
import { GojoDock } from "@/components/gojo/GojoDock";

/** The notebook, page by page. The day job is two sticky notes on page one, on purpose. */
const Index = () => (
  <div className="min-h-screen">
    <Navigation />
    <main className="relative z-10">
      <HeroSection />
      <WhoSection />
      <ProjectsSection />
      <ArticlesSection />
      <ContactSection />
    </main>
    <Footer />
    <GojoDock />
  </div>
);

export default Index;
