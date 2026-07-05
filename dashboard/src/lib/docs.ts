import fs from "node:fs";
import path from "node:path";

const DOCS_DIR = path.join(process.cwd(), "..", "docs_corpus");

export interface CorpusDoc {
  slug: string;
  file: string;
  title: string;
  sections: string[];
  words: number;
  content: string;
}

export function listDocs(): CorpusDoc[] {
  if (!fs.existsSync(DOCS_DIR)) return [];
  return fs
    .readdirSync(DOCS_DIR)
    .filter((f) => f.endsWith(".md"))
    .map((file) => {
      const content = fs.readFileSync(path.join(DOCS_DIR, file), "utf-8");
      const title = content.match(/^# (.+)$/m)?.[1]?.trim() ?? file;
      const sections = [...content.matchAll(/^## (.+)$/gm)].map((m) => m[1].trim());
      return {
        slug: file.replace(/\.md$/, ""),
        file,
        title,
        sections,
        words: content.split(/\s+/).length,
        content,
      };
    })
    .sort((a, b) => a.title.localeCompare(b.title));
}

export function getDoc(slug: string): CorpusDoc | null {
  return listDocs().find((d) => d.slug === slug) ?? null;
}
