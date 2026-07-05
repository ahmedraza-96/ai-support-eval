import Link from "next/link";
import { listDocs } from "@/lib/docs";

export const metadata = { title: "Knowledge Base — NovaNet Evals" };

export default function DocsPage() {
  const docs = listDocs();

  return (
    <div className="space-y-8">
      <div className="rise rise-1">
        <div className="label-mono mb-1.5">
          {docs.length} documents · the agent&apos;s entire world
        </div>
        <h1 className="text-2xl font-bold tracking-tight">Knowledge Base</h1>
        <p className="mt-2 max-w-2xl text-sm text-[var(--muted)]">
          Everything the support agent is allowed to know. Answers are grounded in these
          documents and cited by filename — if it isn&apos;t here, the agent must say so
          instead of guessing. This corpus is also the ground truth the eval judge grades
          against.
        </p>
      </div>

      <div className="rise rise-2 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {docs.map((doc) => (
          <Link
            key={doc.slug}
            href={`/docs/${doc.slug}`}
            className="panel group flex flex-col p-5 transition-all hover:border-[var(--accent)] hover:shadow-[0_0_20px_rgba(45,212,167,0.08)]"
          >
            <div className="label-mono mb-3 text-[var(--info)]">{doc.file}</div>
            <h2 className="text-[1.02rem] font-bold leading-snug group-hover:text-[var(--accent)]">
              {doc.title}
            </h2>
            <ul className="mt-3 flex-1 space-y-1">
              {doc.sections.slice(0, 4).map((s) => (
                <li key={s} className="truncate text-xs text-[var(--muted)]">
                  · {s}
                </li>
              ))}
              {doc.sections.length > 4 && (
                <li className="text-xs text-[#4d5a6e]">+ {doc.sections.length - 4} more</li>
              )}
            </ul>
            <div className="label-mono mt-4">
              {doc.sections.length} sections · ~{doc.words} words
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
