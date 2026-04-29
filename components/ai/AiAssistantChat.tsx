"use client";

import * as React from "react";
import { Send } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  type AiAssistantPageContext,
  type AiAssistantRelatedRecord,
  useAiAssistantChatMutation,
  useAiAssistantConfirmTaskMutation,
} from "@/hooks/use-ai-assistant";
import { apiErrorMessage } from "@/lib/api-client";
import { AiAssistantMessageBubble } from "./AiAssistantMessageBubble";
import { AiAssistantSuggestions } from "./AiAssistantSuggestions";

const DEFAULT_CHIPS = [
  "How many tasks are pending?",
  "What’s overdue right now?",
  "Summarize today’s team chat",
  "What meetings are coming up?",
];

type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  text: string;
  suggestions?: string[];
  relatedRecords?: AiAssistantRelatedRecord[];
  pendingAction?: {
    kind: "create_task";
    summary: string;
    confirmToken: string;
  };
  isError?: boolean;
};

type Props = {
  context: AiAssistantPageContext;
  className?: string;
  inputId?: string;
};

export function AiAssistantChat({ context, className, inputId }: Props) {
  const chatMutation = useAiAssistantChatMutation();
  const confirmMutation = useAiAssistantConfirmTaskMutation();
  const [draft, setDraft] = React.useState("");
  const [copyId, setCopyId] = React.useState<string | null>(null);
  const viewportRef = React.useRef<HTMLDivElement>(null);

  const greeting = React.useMemo(() => {
    const page = context.pageTitle?.trim() || "your workspace";
    return `Ask anything about ${page} — tasks, CRM, inbox, files, and meetings. Answers use only data you’re allowed to see in Portal360.`;
  }, [context.pageTitle]);

  const [messages, setMessages] = React.useState<ChatMessage[]>(() => [
    { id: "greet", role: "assistant", text: greeting },
  ]);

  React.useEffect(() => {
    setMessages([{ id: "greet", role: "assistant", text: greeting }]);
  }, [greeting]);

  React.useEffect(() => {
    const id = window.requestAnimationFrame(() => {
      viewportRef.current?.scrollTo({
        top: viewportRef.current.scrollHeight,
        behavior: "smooth",
      });
    });
    return () => window.cancelAnimationFrame(id);
  }, [messages]);

  const submit = React.useCallback(
    async (text?: string) => {
      const msg = (text ?? draft).trim();
      if (!msg || chatMutation.isPending) return;
      setDraft("");
      const userMsg: ChatMessage = {
        id: `u-${Date.now()}`,
        role: "user",
        text: msg,
      };
      setMessages((prev) => [...prev, userMsg]);
      try {
        const reply = await chatMutation.mutateAsync({
          message: msg,
          ...context,
        });
        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: "assistant",
            text: reply.answer,
            suggestions: reply.suggestions,
            relatedRecords: reply.relatedRecords,
            pendingAction: reply.pendingAction,
          },
        ]);
      } catch (err) {
        setMessages((prev) => [
          ...prev,
          {
            id: `e-${Date.now()}`,
            role: "assistant",
            text: apiErrorMessage(err),
            isError: true,
          },
        ]);
      }
    },
    [chatMutation, context, draft],
  );

  const latestAssistant = [...messages]
    .reverse()
    .find((m) => m.role === "assistant");
  const chips =
    latestAssistant?.suggestions?.length &&
    !latestAssistant.isError &&
    !chatMutation.isPending
      ? latestAssistant.suggestions
      : DEFAULT_CHIPS;

  const handleCopy = React.useCallback((id: string, text: string) => {
    void navigator.clipboard.writeText(text);
    setCopyId(id);
    window.setTimeout(() => setCopyId(null), 2000);
  }, []);

  const pendingMessage = [...messages]
    .reverse()
    .find((m) => m.pendingAction?.confirmToken);

  return (
    <div className={cn("flex min-h-0 flex-1 flex-col", className)}>
      <div
        ref={viewportRef}
        className="min-h-0 flex-1 space-y-4 overflow-y-auto overflow-x-hidden px-0.5 py-2 [-webkit-overflow-scrolling:touch]"
      >
        {messages.map((m) => (
          <AiAssistantMessageBubble
            key={m.id}
            role={m.role}
            text={m.text}
            variant={m.id === "greet" ? "welcome" : "default"}
            relatedRecords={
              m.role === "assistant" && !m.isError ? m.relatedRecords : undefined
            }
            isError={m.isError}
            onCopy={
              m.role === "assistant" && !m.isError
                ? () => handleCopy(m.id, m.text)
                : undefined
            }
            copied={copyId === m.id}
          />
        ))}
        {chatMutation.isPending ? (
          <AiAssistantMessageBubble role="assistant" text="" isLoading />
        ) : null}
      </div>

      {pendingMessage?.pendingAction ? (
        <div className="shrink-0 rounded-2xl border border-amber-300/40 bg-gradient-to-br from-amber-50/95 to-orange-50/50 px-3.5 py-3 shadow-sm dark:border-amber-500/25 dark:from-amber-950/50 dark:to-orange-950/30">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-amber-900/90 dark:text-amber-100/90">
            Confirm action
          </p>
          <p className="mt-1 text-sm font-medium text-amber-950 dark:text-amber-50">
            {pendingMessage.pendingAction.summary}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              className="h-9 rounded-xl bg-emerald-600 px-4 font-semibold text-white shadow-md shadow-emerald-600/25 hover:bg-emerald-700"
              disabled={confirmMutation.isPending}
              onClick={() => {
                const token = pendingMessage.pendingAction?.confirmToken;
                if (!token) return;
                void (async () => {
                  try {
                    const res = await confirmMutation.mutateAsync(token);
                    setMessages((prev) =>
                      prev.map((row) =>
                        row.id === pendingMessage.id
                          ? { ...row, pendingAction: undefined }
                          : row,
                      ),
                    );
                    setMessages((prev) => [
                      ...prev,
                      {
                        id: `ok-${Date.now()}`,
                        role: "assistant",
                        text: res.message,
                      },
                    ]);
                  } catch (err) {
                    setMessages((prev) => [
                      ...prev,
                      {
                        id: `ce-${Date.now()}`,
                        role: "assistant",
                        text: apiErrorMessage(err),
                        isError: true,
                      },
                    ]);
                  }
                })();
              }}
            >
              {confirmMutation.isPending ? "Creating…" : "Confirm"}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-9 rounded-xl border-amber-300/60 bg-white/80 dark:border-amber-600/40 dark:bg-transparent"
              onClick={() =>
                setMessages((prev) =>
                  prev.map((row) =>
                    row.id === pendingMessage.id
                      ? { ...row, pendingAction: undefined }
                      : row,
                  ),
                )
              }
            >
              Dismiss
            </Button>
          </div>
        </div>
      ) : null}

      <AiAssistantSuggestions
        prompts={chips}
        disabled={chatMutation.isPending}
        onPick={(p) => void submit(p)}
        className="shrink-0 pb-2 pt-1"
      />

      <div className="relative shrink-0 overflow-hidden rounded-2xl border border-border/55 bg-card/90 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] dark:border-white/[0.08] dark:bg-zinc-900/80">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-violet-400/30 to-transparent dark:via-violet-400/20" />
        <textarea
          id={inputId}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              void submit();
            }
          }}
          rows={2}
          placeholder="Message your workspace assistant…"
          className="w-full resize-none border-0 bg-transparent px-3.5 py-3 text-[13px] outline-none placeholder:text-muted-foreground/80"
        />
        <div className="flex items-center justify-between gap-2 border-t border-border/40 px-2.5 py-2 dark:border-white/[0.06]">
          <span className="pl-1 text-[10px] text-muted-foreground">
            <kbd className="rounded border border-border/60 bg-muted/50 px-1 py-0.5 font-mono text-[9px]">
              Enter
            </kbd>{" "}
            send ·{" "}
            <kbd className="rounded border border-border/60 bg-muted/50 px-1 py-0.5 font-mono text-[9px]">
              Shift+Enter
            </kbd>{" "}
            newline
          </span>
          <Button
            type="button"
            size="sm"
            className="h-9 gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-4 font-semibold text-white shadow-md shadow-violet-500/25 transition-all hover:brightness-105 disabled:opacity-40"
            disabled={!draft.trim() || chatMutation.isPending}
            onClick={() => void submit()}
          >
            <Send className="size-3.5" />
            Send
          </Button>
        </div>
      </div>
    </div>
  );
}
