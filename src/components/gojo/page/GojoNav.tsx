import { useEffect, useState } from "react";
import { Mic } from "lucide-react";
import { openGojo } from "../useGojo";

const sections = [
  { id: "rules", label: "Rules" },
  { id: "call", label: "A call" },
  { id: "inbox", label: "Inbox" },
  { id: "limits", label: "Limits" },
];

/** /gojo's header: same paper and type as the product pages' ProductNav, with a call button for a download. */
export const GojoNav = () => {
  const [isScrolled, setIsScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setIsScrolled(window.scrollY > 40);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 transition-colors duration-300 ${
        isScrolled ? "border-b border-graphite/15 bg-paper/90 backdrop-blur-md" : ""
      }`}
    >
      <nav className="mx-auto flex h-14 w-full max-w-[1180px] items-center justify-between gap-4 px-5 md:pl-24 md:pr-10">
        <div className="flex min-w-0 items-baseline gap-3">
          <a href="#top" className="whitespace-nowrap font-serif text-[20px] font-medium tracking-tight text-graphite">
            Gojo
          </a>
          <a href="/" className="label hidden !text-[10.5px] transition-colors hover:!text-redpen sm:inline">
            by Samarth Saraswat
          </a>
        </div>
        <div className="flex items-center gap-6">
          {sections.map((s) => (
            <a
              key={s.id}
              href={`#${s.id}`}
              className="hidden font-mono text-[12px] font-medium uppercase tracking-[0.12em] text-graphite-soft transition-colors hover:text-graphite lg:inline"
            >
              {s.label}
            </a>
          ))}
          <button type="button" onClick={openGojo} className="btn-stamp !gap-1.5 !px-3.5 !py-1.5 !text-[11px]">
            <Mic size={13} /> Call Gojo
          </button>
        </div>
      </nav>
    </header>
  );
};
