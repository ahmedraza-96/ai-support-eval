import Link from "next/link";
import { notFound } from "next/navigation";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { getDoc, listDocs } from "@/lib/docs";

export function generateStaticParams() {
  return listDocs().map((d) => ({ slug: d.slug }));
}

export default async function DocPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const doc = getDoc(slug);
  if (!doc) notFound();

  // Drop the H1 — the page renders its own title.
  const body = doc.content.replace(/^# .+$/m, "").trim();
  const others = listDocs().filter((d) => d.slug !== slug);

  return (
    <div className="grid gap-10 lg:grid-cols-[1fr_240px]">
      <article>
        <div className="rise rise-1 mb-8">
          <Link href="/docs" className="label-mono text-[var(--info)] hover:underline">
            ← knowledge base
          </Link>
          <div className="mt-3 flex items-baseline gap-3">
            <h1 className="text-2xl font-bold tracking-tight">{doc.title}</h1>
          </div>
          <div className="label-mono mt-2">
            {doc.file} · {doc.sections.length} sections · ~{doc.words} words
          </div>
        </div>
        <div className="rise rise-2 panel kb-prose p-8">
          <ReactMarkdown remarkPlugins={[remarkGfm]}>{body}</ReactMarkdown>
        </div>
      </article>

      <aside className="rise rise-3 hidden lg:block">
        <div className="sticky top-24">
          <div className="label-mono mb-3">other documents</div>
          <ul className="space-y-2 border-l border-[var(--line)] pl-4">
            {others.map((d) => (
              <li key={d.slug}>
                <Link
                  href={`/docs/${d.slug}`}
                  className="text-xs text-[var(--muted)] transition-colors hover:text-[var(--accent)]"
                >
                  {d.title}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </aside>
    </div>
  );
}
