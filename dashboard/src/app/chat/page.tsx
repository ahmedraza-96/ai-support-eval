import ChatWindow from "@/components/ChatWindow";

export const metadata = { title: "Chat — NovaNet Evals" };

export default function ChatPage() {
  return (
    <div className="space-y-6">
      <div className="rise rise-1 flex items-end justify-between">
        <div>
          <div className="label-mono mb-1.5">live agent · llama-3.3-70b @ groq</div>
          <h1 className="text-2xl font-bold tracking-tight">Support Chat</h1>
        </div>
        <p className="hidden max-w-xs text-right text-xs text-[var(--muted)] sm:block">
          The same agent the eval suite grades. Citations link to the Knowledge Base.
        </p>
      </div>
      <div className="rise rise-2">
        <ChatWindow />
      </div>
    </div>
  );
}
