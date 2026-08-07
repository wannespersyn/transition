"use client";

import { useEffect, useRef, useState } from "react";

type ChatMessage = { role: "user" | "assistant"; content: string };

export function ChatPanel() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, loading]);

  async function sendMessage() {
    const content = input.trim();
    if (!content || loading) return;

    const nextMessages: ChatMessage[] = [...messages, { role: "user", content }];
    setMessages(nextMessages);
    setInput("");
    setError(null);
    setLoading(true);

    try {
      const response = await fetch("/api/assistant/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: nextMessages }),
      });

      const payload = (await response.json().catch(() => null)) as { reply?: string; error?: string } | null;

      if (!response.ok || !payload?.reply) {
        throw new Error(payload?.error || "Er ging iets mis bij het ophalen van een antwoord.");
      }

      setMessages([...nextMessages, { role: "assistant", content: payload.reply }]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Er ging iets mis bij het ophalen van een antwoord.");
    } finally {
      setLoading(false);
    }
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      sendMessage();
    }
  }

  return (
    <div className="flex h-[calc(100vh-3rem)] flex-col rounded-3xl border border-white/10 bg-[#121416] lg:h-[calc(100vh-6rem)]">
      <div className="border-b border-white/10 px-6 py-4">
        <p className="font-mono text-xs uppercase tracking-[0.24em] text-[#7C8B85]">Assistant</p>
        <p className="mt-1 text-sm text-[#7C8B85]">Vraag naar trends, correlaties of je trainingsdata.</p>
      </div>

      <div ref={scrollRef} className="flex-1 space-y-4 overflow-y-auto px-6 py-4">
        {messages.length === 0 && (
          <p className="text-sm text-[#7C8B85]">
            Bijvoorbeeld: &ldquo;Hoe evolueert mijn rustpols de laatste 4 weken?&rdquo; of &ldquo;Is er een verband tussen
            mijn slaap en rustpols?&rdquo;
          </p>
        )}

        {messages.map((message, index) => (
          <div key={index} className={message.role === "user" ? "flex justify-end" : "flex justify-start"}>
            <p
              className={[
                "max-w-[85%] whitespace-pre-wrap rounded-2xl px-4 py-3 text-sm",
                message.role === "user"
                  ? "bg-[#5a3325] text-[#ff8a3d]"
                  : "bg-white/5 text-[#eaf2ee]",
              ].join(" ")}
            >
              {message.content}
            </p>
          </div>
        ))}

        {loading && (
          <div className="flex justify-start">
            <p className="rounded-2xl bg-white/5 px-4 py-3 text-sm text-[#7C8B85]">Aan het denken…</p>
          </div>
        )}

        {error && <p className="text-sm text-[#E1654A]">{error}</p>}
      </div>

      <div className="border-t border-white/10 px-6 py-4">
        <div className="flex items-end gap-3">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            rows={1}
            placeholder="Stel je vraag…"
            className="min-h-[44px] flex-1 resize-none rounded-xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-white outline-none focus:border-[#ff7a1a]"
          />
          <button
            type="button"
            onClick={sendMessage}
            disabled={loading || input.trim().length === 0}
            className="rounded-xl bg-[#C8F169] px-5 py-3 text-sm font-semibold text-[#0B0F0E] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
          >
            Verstuur
          </button>
        </div>
      </div>
    </div>
  );
}
