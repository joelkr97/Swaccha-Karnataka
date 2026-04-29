import { useEffect, useRef, useState } from "react";
import { Navigate } from "react-router-dom";
import { Send, Sparkles, Loader2, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

interface Msg { role: "user" | "assistant"; content: string; escalated?: boolean }

const STARTERS = [
  "How do I report a garbage complaint?",
  "When is my next pickup?",
  "What's the status of my complaints?",
  "There's hazardous waste near my home",
];

export default function Chat() {
  const { user, loading } = useAuth();
  const [messages, setMessages] = useState<Msg[]>([
    { role: "assistant", content: "Hi! I'm your **Swachh Karnataka** assistant. Ask me about complaints, pickup schedules, or report serious issues.\n\nTry one of the suggestions below to get started." },
  ]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => { scrollRef.current?.scrollTo({ top: 9e9, behavior: "smooth" }); }, [messages]);

  if (loading) return null;
  if (!user) return <Navigate to="/auth" replace />;

  async function send(text?: string) {
    const content = (text ?? input).trim();
    if (!content || sending) return;
    setInput("");
    const next = [...messages, { role: "user", content } as Msg];
    setMessages(next);
    setSending(true);
    try {
      const { data, error } = await supabase.functions.invoke("chat", {
        body: { messages: next.map(({ role, content }) => ({ role, content })) },
      });
      if (error) throw error;
      if ((data as any)?.error) throw new Error((data as any).error);
      setMessages((m) => [...m, { role: "assistant", content: (data as any).reply || "(no reply)", escalated: (data as any).escalated }]);
    } catch (e: any) {
      toast.error(e.message ?? "Chat failed");
      setMessages((m) => [...m, { role: "assistant", content: "Sorry, I had trouble responding. Please try again." }]);
    } finally { setSending(false); }
  }

  return (
    <div className="flex h-[calc(100vh-3.5rem-5rem)] flex-col">
      <div ref={scrollRef} className="flex-1 space-y-4 overflow-y-auto px-4 py-4">
        {messages.map((m, i) => (
          <div key={i} className={cn("flex animate-fade-in-up", m.role === "user" ? "justify-end" : "justify-start")}>
            <div className={cn(
              "max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed shadow-sm",
              m.role === "user" ? "bg-primary text-primary-foreground" : "border border-border bg-card",
            )}>
              {m.escalated && (
                <div className="mb-2 flex items-center gap-1.5 text-xs font-medium text-warning">
                  <ShieldAlert className="h-3.5 w-3.5" /> Escalated to admins
                </div>
              )}
              <SimpleMarkdown text={m.content} />
            </div>
          </div>
        ))}
        {sending && (
          <div className="flex justify-start">
            <div className="rounded-2xl border border-border bg-card px-4 py-3">
              <Loader2 className="h-4 w-4 animate-spin text-primary" />
            </div>
          </div>
        )}
        {messages.length <= 1 && (
          <div className="grid grid-cols-1 gap-2 pt-2 sm:grid-cols-2">
            {STARTERS.map((s) => (
              <button key={s} onClick={() => send(s)} className="rounded-2xl border border-border bg-card p-3 text-left text-sm transition-smooth hover:border-primary hover:bg-primary-soft">
                <Sparkles className="mb-1 h-3.5 w-3.5 text-primary" />
                <p>{s}</p>
              </button>
            ))}
          </div>
        )}
      </div>

      <form onSubmit={(e) => { e.preventDefault(); send(); }} className="border-t border-border bg-background/95 px-3 py-2.5 backdrop-blur">
        <div className="flex items-end gap-2">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask anything…"
            className="flex-1 rounded-full border border-border bg-secondary/60 px-4 py-2.5 text-sm outline-none focus:border-primary"
            disabled={sending}
          />
          <Button type="submit" size="icon" className="h-10 w-10 shrink-0 rounded-full" disabled={sending || !input.trim()}>
            <Send className="h-4 w-4" />
          </Button>
        </div>
      </form>
    </div>
  );
}

// Tiny markdown: **bold**, lists, line breaks. Avoids extra deps.
function SimpleMarkdown({ text }: { text: string }) {
  const html = text
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/_(.+?)_/g, "<em>$1</em>")
    .replace(/^- (.+)$/gm, "• $1")
    .replace(/\n/g, "<br/>");
  return <div dangerouslySetInnerHTML={{ __html: html }} />;
}
