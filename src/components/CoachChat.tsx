import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import type { UIMessage, ChatStatus } from "ai";
import {
  Conversation,
  ConversationContent,
  ConversationScrollButton,
} from "@/components/ai-elements/conversation";
import { Message, MessageContent, MessageResponse } from "@/components/ai-elements/message";
import {
  PromptInput,
  PromptInputTextarea,
  PromptInputFooter,
  PromptInputSubmit,
} from "@/components/ai-elements/prompt-input";
import { Shimmer } from "@/components/ai-elements/shimmer";
import { Button } from "@/components/ui/button";
import { loadCoachHistory } from "@/lib/coach.functions";
import { coachContext, coachEventSchema } from "@/lib/coach";
import { useStore } from "@/lib/store";
import { todayKey } from "@/lib/nutrition";
import { supabase } from "@/integrations/supabase/client";

export function CoachChat() {
  const load = useServerFn(loadCoachHistory);
  const store = useStore();
  const [messages, setMessages] = useState<UIMessage[]>([]);
  const [status, setStatus] = useState<ChatStatus>("ready");
  const [input, setInput] = useState("");
  const [error, setError] = useState("");
  const [loaded, setLoaded] = useState(false);
  const textarea = useRef<HTMLTextAreaElement>(null);
  const abort = useRef<AbortController | null>(null);
  useEffect(() => {
    let active = true;
    void load()
      .then((rows) => {
        if (active) {
          setMessages(
            rows.map((row) => ({
              id: row.id,
              role: row.role,
              parts: [{ type: "text", text: row.content }],
            })),
          );
          setLoaded(true);
          textarea.current?.focus();
        }
      })
      .catch(() => {
        if (active) setError("Couldn't load your conversation. Refresh to try again.");
      });
    return () => {
      active = false;
      abort.current?.abort();
    };
  }, [load]);
  async function send(text: string) {
    if (!loaded || !text.trim() || status === "submitted" || status === "streaming") return;
    const userMessage: UIMessage = {
      id: crypto.randomUUID(),
      role: "user",
      parts: [{ type: "text", text }],
    };
    const assistantId = crypto.randomUUID();
    setMessages((old) => [...old, userMessage]);
    setInput("");
    setError("");
    setStatus("submitted");
    textarea.current?.focus();
    const control = new AbortController();
    abort.current = control;
    try {
      const { data } = await supabase.auth.getSession();
      if (!data.session) throw new Error("Please sign in again.");
      const date = todayKey();
      const response = await fetch("/api/coach", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${data.session.access_token}`,
        },
        body: JSON.stringify({
          text,
          context: JSON.stringify(
            coachContext(store.meals, store.profile, date, store.water[date] ?? 0),
          ),
        }),
        signal: control.signal,
      });
      if (!response.ok || !response.body) throw new Error("Couldn't reach Tavi. Please try later.");
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let answer = "";
      let done = false;
      while (true) {
        const chunk = await reader.read();
        if (chunk.done) break;
        buffer += decoder.decode(chunk.value, { stream: true });
        let end = buffer.indexOf("\n\n");
        while (end >= 0) {
          const block = buffer.slice(0, end);
          buffer = buffer.slice(end + 2);
          const event = coachEventSchema.parse(JSON.parse(block.replace(/^data: /, "")));
          if (event.type === "delta") {
            answer += event.text;
            setStatus("streaming");
            const current = answer;
            setMessages((old) => {
              const found = old.some((message) => message.id === assistantId);
              const message: UIMessage = {
                id: assistantId,
                role: "assistant",
                parts: [{ type: "text", text: current }],
              };
              return found
                ? old.map((m) => (m.id === assistantId ? message : m))
                : [...old, message];
            });
          }
          if (event.type === "done") done = true;
          if (event.type === "error") throw new Error(event.message);
          end = buffer.indexOf("\n\n");
        }
      }
      if (!done) throw new Error("Response interrupted; it may not have been saved.");
      setStatus("ready");
    } catch (err) {
      setStatus("error");
      setError(
        control.signal.aborted
          ? "Stopped. Partial response isn't saved."
          : err instanceof Error
            ? err.message
            : "Something went wrong.",
      );
    } finally {
      abort.current = null;
      textarea.current?.focus();
    }
  }
  return (
    <div className="space-y-4">
      <p className="text-xs text-muted-foreground">
        AI guidance, not medical advice. Based on meals logged on this device.
      </p>
      <Conversation className="h-[min(38dvh,650px)] min-h-48">
        <ConversationContent className="px-0">
          {!loaded && !error && <Shimmer>Loading your conversation…</Shimmer>}
          {loaded && messages.length === 0 && (
            <div className="py-8">
              <h2 className="text-2xl">What’s on your mind?</h2>
              <p className="mt-2 text-sm text-muted-foreground">
                A balanced plate, a quick snack, or a check-in on today.
              </p>
            </div>
          )}
          {messages.map((message) => (
            <Message from={message.role} key={message.id}>
              <MessageContent
                className={
                  message.role === "user"
                    ? "bg-primary text-primary-foreground group-[.is-user]:bg-primary group-[.is-user]:text-primary-foreground"
                    : ""
                }
              >
                {message.parts.map((part, index) =>
                  part.type === "text" ? (
                    <MessageResponse key={index}>{part.text}</MessageResponse>
                  ) : null,
                )}
              </MessageContent>
            </Message>
          ))}
          {status === "submitted" && <Shimmer>Tavi is thinking…</Shimmer>}
        </ConversationContent>
        <ConversationScrollButton />
      </Conversation>
      {loaded && messages.length === 0 && (
        <div className="flex flex-wrap gap-2">
          {[
            "Summarize my intake today",
            "What could I eat next?",
            "Suggest a protein-rich snack",
          ].map((prompt) => (
            <Button
              key={prompt}
              variant="outline"
              size="sm"
              onClick={() => void send(prompt)}
              disabled={status === "submitted" || status === "streaming"}
            >
              {prompt}
            </Button>
          ))}
        </div>
      )}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <PromptInput onSubmit={({ text }) => send(text)}>
        <PromptInputTextarea
          ref={textarea}
          autoFocus
          aria-label="Message Tavi"
          maxLength={2000}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask Tavi about your nutrition…"
        />
        <PromptInputFooter className="justify-end">
          <PromptInputSubmit
            status={status}
            disabled={
              !loaded || (!input.trim() && status !== "submitted" && status !== "streaming")
            }
            onStop={() => abort.current?.abort()}
          />
        </PromptInputFooter>
      </PromptInput>
    </div>
  );
}
