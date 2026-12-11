/**
 * Everything Gojo knows, built from the same data files the pages render.
 * Change a project's copy and Gojo knows on the next deploy. It fits in
 * one prompt (a few thousand tokens), so there is no retrieval step.
 *
 * Imports are relative, and only from data files with no "@/" imports of
 * their own (saProduct.ts has one), because Vercel bundles this for a
 * function, outside Vite. Survive AI is covered by its projects.ts entry.
 */
import { SITE_URL, profile, links, jobs, facts, skillGroups } from "../../src/data/profile.js";
import { projects } from "../../src/data/projects.js";
import { features as ddFeatures, faqs as ddFaqs } from "../../src/data/ddProduct.js";
import { houseRules } from "../../src/data/gojo.js";

const faqLines = (faqs: { q: string; a: string }[]) => faqs.map((f) => `- Q: ${f.q} A: ${f.a}`);

export function knowledge(): string {
  return [
    `# ${profile.name}`,
    profile.summary,
    "",
    "## Work",
    ...jobs.map((j) => `- ${j.when}: ${j.role} at ${j.where}. ${j.what}`),
    "",
    "## Facts",
    ...facts.map((f) => `- ${f.key}: ${f.value}`),
    "",
    "## Skills",
    ...skillGroups.map((g) => `- ${g.title}: ${g.skills.join(", ")}`),
    "",
    "## Projects (all open source)",
    ...projects.flatMap((p) => [
      `### ${p.title} (${p.kind})`,
      p.oneLiner,
      ...p.body,
      ...p.specs.map((s) => `- ${s.key}: ${s.value}`),
      "",
    ]),
    "## Desi Dictation in detail",
    ...ddFeatures.map((f) => `- ${f.title}: ${f.body}`),
    ...faqLines(ddFaqs),
    "",
    "## Contact",
    `- The "Raise a ticket" form at the bottom of ${SITE_URL}, or ${profile.email}.`,
    `- LinkedIn: ${links.linkedin}. Writing: ${links.substack}.`,
    "",
    "## About Gojo itself",
    "- Gojo is a voice agent Samarth built on Sarvam: Saaras v4 hears, Sarvam 105B thinks, Bulbul v4 speaks. It runs on Vercel functions with no database.",
    ...houseRules.map((r) => `- ${r}`),
  ].join("\n");
}
