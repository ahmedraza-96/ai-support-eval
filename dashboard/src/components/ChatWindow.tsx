"use client";

import { useEffect, useRef, useState } from "react";

// Same-origin proxy (see next.config.ts rewrites) unless explicitly overridden.
const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "/api/backend";

interface Chunk {
  text: string;
  source: string;
  section: string;
}

interface Message {
  role: "user" | "agent" | "error";
  content: string;
  citations?: string[];
  chunks?: Chunk[];
  latencyMs?: number;
  tokens?: { prompt: number; completion: number };
}

const STARTERS = [
  "My internet has been down since morning — do I get a refund?",
  "What plans do you offer and how much do they cost?",
  "How do I return my rented router after cancelling?",
  "Do you offer TV bundles?",
];

function AgentText({ text }: { text: string }) {
  // Light formatting: **bold** and [file.md] citation pills, keep line breaks.
  const parts = text.split(/(\*\*[^*]+\*\*|\[[\w-]+\.md(?:[^\]]*)?\])/g);
  return (
    <p className="whitespace-pre-wrap leading-relaxed">
      {parts.map((part, i) => {
        if (part.startsWith("**") && part.endsWith("**")) {
          return <strong key={i}>{part.slice(2, -2)}</strong>;
        }
        const cite = part.match(/^\[([\w-]+\.md)[^\]]*\]$/);
        if (cite) {
          return (
            <a
              key={i}
              href={`/docs/${cite[1].replace(/\.md$/, "")}`}
              className="mx-0.5 inline-block rounded-md border border-[var(--line-strong)] bg-[var(--panel-2)] px-1.5 py-px align-baseline text-[0.7rem] text-[var(--info)] no-underline hover:border-[var(--info)]"
              style={{ fontFamily: "var(--font-mono)" }}
            >
              {cite[1]}
            </a>
          );
        }
        return <span key={i}>{part}</span>;
      })}
    </p>
  );
}

export default function ChatWindow() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, loading]);

  async function send(question: string) {
    if (!question.trim() || loading) return;
    setInput("");
    setMessages((m) => [...m, { role: "user", content: question }]);
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question }),
      });
      if (!res.ok) throw new Error(`API returned ${res.status}`);
      const data = await res.json();
      setMessages((m) => [
        ...m,
        {
          role: "agent",
          content: data.answer,
          citations: data.citations,
          chunks: data.retrieved_chunks,
          latencyMs: data.latency_ms,
          tokens: data.token_usage,
        },
      ]);
    } catch (err) {
      setMessages((m) => [
        ...m,
        {
          role: "error",
          content:
            `Could not reach the agent (${err instanceof Error ? err.message : "unknown error"}). ` +
            "Make sure the FastAPI server is running on :8000. If it is, this is likely a " +
            "free-tier rate limit — wait a few seconds and try again.",
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="panel flex h-[calc(100vh-15rem)] min-h-[480px] flex-col overflow-hidden">
      {/* Transcript */}
      <div ref={scrollRef} className="flex-1 space-y-5 overflow-y-auto p-6">
        {messages.length === 0 && (
          <div className="flex h-full flex-col items-center justify-center gap-6">
            <div className="text-center">
              <div className="label-mono mb-2">grounded · cited · gated</div>
              <h2 className="text-xl font-bold">Ask the NovaNet support agent</h2>
              <p className="mt-1 text-sm text-[var(--muted)]">
                Answers come only from the knowledge base — every claim is cited.
              </p>
            </div>
            <div className="grid w-full max-w-xl gap-2 sm:grid-cols-2">
              {STARTERS.map((q) => (
                <button
                  key={q}
                  onClick={() => send(q)}
                  className="rounded-xl border border-[var(--line)] bg-[var(--panel-2)] px-4 py-3 text-left text-[0.83rem] text-[var(--muted)] transition-all hover:border-[var(--accent)] hover:text-[var(--text)]"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((msg, i) => (
          <div key={i} className={msg.role === "user" ? "flex justify-end" : "flex justify-start"}>
            {msg.role === "user" ? (
              <div className="max-w-[75%] rounded-2xl rounded-br-md bg-[var(--accent-dim)] px-4 py-2.5 text-[0.925rem] text-[var(--text)]">
                {msg.content}
              </div>
            ) : msg.role === "error" ? (
              <div className="max-w-[85%] rounded-2xl border border-[rgba(255,107,107,0.4)] bg-[var(--fail-dim)] px-4 py-3 text-[0.85rem] text-[var(--rose)]">
                {msg.content}
              </div>
            ) : (
              <div className="max-w-[85%]">
                <div className="rounded-2xl rounded-bl-md border border-[var(--line)] bg-[var(--panel-2)] px-4 py-3 text-[0.925rem]">
                  <AgentText text={msg.content} />
                </div>
                <div className="mt-1.5 flex flex-wrap items-center gap-2 pl-1">
                  {msg.latencyMs !== undefined && (
                    <span className="label-mono">{(msg.latencyMs / 1000).toFixed(1)}s</span>
                  )}
                  {msg.tokens && (
                    <span className="label-mono">
                      {msg.tokens.prompt}→{msg.tokens.completion} tok
                    </span>
                  )}
                  {msg.chunks && msg.chunks.length > 0 && (
                    <details className="group">
                      <summary className="label-mono cursor-pointer list-none text-[var(--info)] hover:underline">
                        {msg.chunks.length} sources retrieved ▾
                      </summary>
                      <div className="mt-2 space-y-2">
                        {msg.chunks.map((c, j) => (
                          <div
                            key={j}
                            className="rounded-lg border border-[var(--line)] bg-[var(--panel)] p-3"
                          >
                            <div className="label-mono mb-1 text-[var(--info)]">
                              {c.source} · {c.section}
                            </div>
                            <p className="text-xs leading-relaxed text-[var(--muted)]">
                              {c.text.length > 380 ? c.text.slice(0, 380) + "…" : c.text}
                            </p>
                          </div>
                        ))}
                      </div>
                    </details>
                  )}
                </div>
              </div>
            )}
          </div>
        ))}

        {loading && (
          <div className="flex items-center gap-1.5 rounded-2xl border border-[var(--line)] bg-[var(--panel-2)] px-4 py-3.5 w-fit">
            <span className="typing-dot h-1.5 w-1.5 rounded-full bg-[var(--accent)]" />
            <span className="typing-dot h-1.5 w-1.5 rounded-full bg-[var(--accent)]" />
            <span className="typing-dot h-1.5 w-1.5 rounded-full bg-[var(--accent)]" />
          </div>
        )}
      </div>

      {/* Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          send(input);
        }}
        className="flex gap-2 border-t border-[var(--line)] bg-[var(--panel)] p-4"
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about plans, billing, outages, returns…"
          className="flex-1 rounded-xl border border-[var(--line)] bg-[var(--bg)] px-4 py-2.5 text-[0.925rem] outline-none transition-colors placeholder:text-[#4d5a6e] focus:border-[var(--accent)]"
        />
        <button
          type="submit"
          disabled={loading || !input.trim()}
          className="rounded-xl bg-[var(--accent)] px-5 py-2.5 text-sm font-semibold text-[#06281f] transition-all hover:brightness-110 disabled:opacity-30"
        >
          Send
        </button>
      </form>
    </div>
  );
}
