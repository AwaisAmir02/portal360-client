"use client";

import * as React from "react";
import { MessageSquare, Send, Sparkles, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  type AiAssistantPageContext,
  useAiAssistantChatMutation,
} from "@/hooks/use-ai-assistant";
import { apiErrorMessage } from "@/lib/api-client";
import { cn } from "@/lib/utils";

type AiAssistantPanelProps = {
  open: boolean;
  onClose: () => void;
  context: AiAssistantPageContext;
};

type ChatBubble = {
  id: string;
  role: "assistant" | "user";
  text: string;
  suggestions?: string[];
};

const QUICK_PROMPTS = [
  "Summarize what needs attention on this page.",
  "What should I do next?",
  "Show me the key risks and follow-ups.",
];

function greetingForContext(context: AiAssistantPageContext) {
  const page = context.pageTitle?.trim() || "this page";
  const selection = context.selectionLabel?.trim();
  if (selection) {
    return `Ask me anything about ${page}. Current focus: ${selection}.`;
  }
  return `Ask me anything about ${page}. I will use the current workspace context.`;
}

export function AiAssistantPanel({
  open,
  onClose,
  context,
}: AiAssistantPanelProps) {
  const chatMutation = useAiAssistantChatMutation();
  const [draft, setDraft] = React.useState("");
  const [messages, setMessages] = React.useState<ChatBubble[]>([]);
  const viewportRef = React.useRef<HTMLDivElement>(null);
  const greetingText = React.useMemo(() => greetingForContext(context), [context]);

  React.useEffect(() => {
    setMessages([
      {
        id: "assistant-greeting",
        role: "assistant",
        text: greetingText,
      },
    ]);
  }, [greetingText]);

  React.useEffect(() => {
    if (!open) return;
    const frame = window.requestAnimationFrame(() => {
      viewportRef.current?.scrollTo({
        top: viewportRef.current.scrollHeight,
        behavior: "smooth",
      });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [messages, open]);

  const submit = React.useCallback(
    async (questionText?: string) => {
      const question = (questionText ?? draft).trim();
      if (!question || chatMutation.isPending) return;
      const userMessage: ChatBubble = {
        id: `user-${Date.now()}`,
        role: "user",
        text: question,
      };
      setMessages((prev) => [...prev, userMessage]);
      setDraft("");
      try {
        const reply = await chatMutation.mutateAsync({
          question,
          ...context,
        });
        setMessages((prev) => [
          ...prev,
          {
            id: `assistant-${Date.now()}`,
            role: "assistant",
            text: reply.answer,
            suggestions: reply.suggestions,
          },
        ]);
      } catch (error) {
        setMessages((prev) => [
          ...prev,
          {
            id: `assistant-error-${Date.now()}`,
            role: "assistant",
            text: apiErrorMessage(error),
          },
        ]);
      }
    },
    [chatMutation, context, draft],
  );

  if (!open) return null;

  const latestSuggestions =
    [...messages].reverse().find((item) => item.role === "assistant" && item.suggestions?.length)
      ?.suggestions ?? [];
  const suggestionChips = latestSuggestions.length ? latestSuggestions : QUICK_PROMPTS;

  return (
    <div className="fixed inset-0 z-[120] flex justify-end">
      <button
        type="button"
        className="absolute inset-0 bg-black/25 backdrop-blur-sm"
        onClick={onClose}
        aria-label="Close chat"
      />
      <aside className="relative z-10 flex h-full w-full max-w-[520px] flex-col overflow-hidden border-l border-slate-200 bg-[#F7FAFF] shadow-[0_24px_80px_rgba(15,23,42,0.18)] dark:border-white/10 dark:bg-[#0B1220]">
        <div className="border-b border-slate-200 bg-[radial-gradient(circle_at_top_right,rgba(99,102,241,0.18),transparent_32%),linear-gradient(180deg,rgba(255,255,255,0.98),rgba(247,250,255,0.98))] px-5 py-5 dark:border-white/10 dark:bg-[radial-gradient(circle_at_top_right,rgba(99,102,241,0.22),transparent_32%),linear-gradient(180deg,rgba(15,23,42,0.98),rgba(11,18,32,0.98))]">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="inline-flex items-center gap-2 rounded-full border border-[#6366F1]/20 bg-[#6366F1]/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#4F46E5] dark:text-[#A5B4FC]">
                <MessageSquare className="size-3.5" />
                Chat
              </div>
              <h2 className="mt-3 text-2xl font-semibold tracking-tight text-slate-950 dark:text-white">
                {context.pageTitle?.trim() || "Workspace"}
              </h2>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                {context.selectionLabel ? `${context.selectionLabel} · ` : ""}
                Ask for summaries, next steps, or quick explanations.
              </p>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              className="rounded-xl text-slate-500 hover:bg-white/70 hover:text-slate-950 dark:text-slate-300 dark:hover:bg-white/5 dark:hover:text-white"
              onClick={onClose}
            >
              <X className="size-4" />
            </Button>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            {suggestionChips.map((prompt) => (
              <button
                key={prompt}
                type="button"
                className="inline-flex items-center gap-2 rounded-full border border-[#6366F1]/20 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-sm transition hover:border-[#6366F1]/30 hover:text-slate-950 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-200 dark:hover:border-white/20"
                onClick={() => void submit(prompt)}
              >
                <Sparkles className="size-3.5 text-[#6366F1]" />
                {prompt}
              </button>
            ))}
          </div>
        </div>

        <div ref={viewportRef} className="flex-1 space-y-4 overflow-y-auto px-5 py-5">
          {messages.map((message) => (
            <div
              key={message.id}
              className={cn(
                "flex",
                message.role === "user" ? "justify-end" : "justify-start",
              )}
            >
              <div
                className={cn(
                  "max-w-[88%] rounded-3xl px-4 py-3 text-sm leading-relaxed shadow-sm",
                  message.role === "user"
                    ? "rounded-br-md bg-[#4F46E5] text-white"
                    : "rounded-bl-md border border-slate-200 bg-white text-slate-900 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-100",
                )}
              >
                {message.role === "assistant" ? (
                  <div className="mb-2 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-500 dark:text-slate-400">
                    <Sparkles className="size-3.5 text-[#6366F1]" />
                    Assistant
                  </div>
                ) : null}
                <p className="whitespace-pre-wrap">{message.text}</p>
              </div>
            </div>
          ))}

          {chatMutation.isPending ? (
            <div className="flex justify-start">
              <div className="rounded-3xl rounded-bl-md border border-slate-200 bg-white px-4 py-3 text-sm text-slate-500 shadow-sm dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-300">
                Thinking…
              </div>
            </div>
          ) : null}
        </div>

        <div className="border-t border-slate-200 bg-white/85 px-5 py-4 backdrop-blur dark:border-white/10 dark:bg-[#0B1220]/90">
          <div className="rounded-[28px] border border-slate-200 bg-white p-3 shadow-[0_12px_40px_rgba(15,23,42,0.06)] dark:border-white/10 dark:bg-white/[0.04] dark:shadow-none">
            <textarea
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  void submit();
                }
              }}
              placeholder={`Ask about ${context.pageTitle?.toLowerCase() || "this page"}…`}
              className="min-h-[104px] w-full resize-none border-0 bg-transparent text-sm text-slate-950 outline-none placeholder:text-slate-400 dark:text-white dark:placeholder:text-slate-500"
            />
            <div className="mt-3 flex items-center justify-between gap-3">
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Enter to send · Shift+Enter for a new line
              </p>
              <Button
                type="button"
                className="rounded-2xl bg-[#4F46E5] px-4 text-white hover:bg-[#4338CA]"
                disabled={!draft.trim() || chatMutation.isPending}
                onClick={() => void submit()}
              >
                <Send className="mr-2 size-4" />
                Send
              </Button>
            </div>
          </div>
        </div>
      </aside>
    </div>
  );
}
