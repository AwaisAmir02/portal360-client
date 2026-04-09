"use client";

import * as React from "react";
import { ArrowUpRight, Bot, Sparkles, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  type AiAssistantPageContext,
  useAiAssistantChatMutation,
  useAiAssistantStatusQuery,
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

function greetingForContext(context: AiAssistantPageContext) {
  const page = context.pageTitle?.trim() || "this page";
  const selection = context.selectionLabel?.trim();
  if (selection) {
    return `Ask anything about ${page}. Current focus: ${selection}.`;
  }
  return `Ask anything about ${page}. I will answer using the current workspace context.`;
}

export function AiAssistantPanel({
  open,
  onClose,
  context,
}: AiAssistantPanelProps) {
  const statusQuery = useAiAssistantStatusQuery();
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

  const configured = statusQuery.data?.configured;
  const workspace = statusQuery.data?.workspace || "Portal360";
  const latestSuggestions =
    [...messages].reverse().find((item) => item.role === "assistant" && item.suggestions?.length)
      ?.suggestions ?? [];

  return (
    <div className="fixed inset-0 z-[120] flex justify-end">
      <button
        type="button"
        className="absolute inset-0 bg-black/45 backdrop-blur-sm md:bg-black/15"
        onClick={onClose}
        aria-label="Close AI assistant"
      />
      <aside className="relative z-10 flex h-full w-full max-w-[430px] flex-col border-l border-white/10 bg-[#0B111B]/98 shadow-[0_24px_80px_rgba(2,6,23,0.55)] backdrop-blur-2xl">
        <div className="border-b border-white/10 px-4 py-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="inline-flex items-center gap-2 rounded-full border border-[#6366F1]/30 bg-[#6366F1]/10 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.22em] text-[#A5B4FC]">
                <Sparkles className="size-3.5" />
                AI Assistant
              </div>
              <h2 className="mt-3 text-lg font-semibold text-white">
                {context.pageTitle?.trim() || "Workspace Copilot"}
              </h2>
              <p className="mt-1 text-sm text-slate-400">
                {workspace}
                {context.selectionLabel ? ` · ${context.selectionLabel}` : ""}
              </p>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              className="rounded-xl text-slate-300 hover:bg-white/5 hover:text-white"
              onClick={onClose}
            >
              <X className="size-4" />
            </Button>
          </div>

          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            <Card className="border-white/10 bg-white/[0.03]">
              <CardContent className="px-4 py-3">
                <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-slate-500">
                  Context
                </p>
                <p className="mt-2 text-sm font-medium text-white">
                  {context.pageKey?.replace(/-/g, " ") || "workspace"}
                </p>
              </CardContent>
            </Card>
            <Card className="border-white/10 bg-white/[0.03]">
              <CardContent className="px-4 py-3">
                <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-slate-500">
                  Runtime
                </p>
                <p
                  className={cn(
                    "mt-2 text-sm font-medium",
                    configured ? "text-emerald-300" : "text-amber-300",
                  )}
                >
                  {configured ? "Azure OpenAI ready" : "Config required"}
                </p>
              </CardContent>
            </Card>
          </div>
        </div>

        {!configured ? (
          <div className="border-b border-white/10 px-4 py-4">
            <div className="rounded-2xl border border-amber-500/20 bg-amber-500/10 p-4 text-sm text-amber-100">
              Set <code className="font-mono text-[12px]">AZURE_OPENAI_ENDPOINT</code>,{" "}
              <code className="font-mono text-[12px]">AZURE_OPENAI_API_KEY</code>, and{" "}
              <code className="font-mono text-[12px]">AZURE_OPENAI_DEPLOYMENT</code> in backend env.
            </div>
          </div>
        ) : null}

        <div ref={viewportRef} className="flex-1 space-y-4 overflow-y-auto px-4 py-4">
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
                  "max-w-[88%] rounded-2xl px-4 py-3 text-sm leading-relaxed shadow-sm",
                  message.role === "user"
                    ? "rounded-br-md bg-[#6366F1] text-white"
                    : "rounded-bl-md border border-white/10 bg-white/[0.04] text-slate-100",
                )}
              >
                {message.role === "assistant" ? (
                  <div className="mb-2 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-400">
                    <Bot className="size-3.5" />
                    Portal AI
                  </div>
                ) : null}
                <p className="whitespace-pre-wrap">{message.text}</p>
              </div>
            </div>
          ))}

          {chatMutation.isPending ? (
            <div className="flex justify-start">
              <div className="rounded-2xl rounded-bl-md border border-white/10 bg-white/[0.04] px-4 py-3 text-sm text-slate-300">
                Thinking…
              </div>
            </div>
          ) : null}
        </div>

        {latestSuggestions.length ? (
          <div className="border-t border-white/10 px-4 py-3">
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-500">
              Suggestions
            </p>
            <div className="flex flex-wrap gap-2">
              {latestSuggestions.map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-white/[0.07]"
                  onClick={() => void submit(suggestion)}
                >
                  {suggestion}
                  <ArrowUpRight className="size-3" />
                </button>
              ))}
            </div>
          </div>
        ) : null}

        <div className="border-t border-white/10 px-4 py-4">
          <div className="rounded-[24px] border border-white/10 bg-black/20 p-3 shadow-inner shadow-black/20">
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
              className="min-h-[92px] w-full resize-none border-0 bg-transparent text-sm text-white outline-none placeholder:text-slate-500"
            />
            <div className="mt-3 flex items-center justify-between gap-3">
              <p className="text-[11px] text-slate-500">
                Enter send · Shift+Enter new line
              </p>
              <Button
                type="button"
                className="rounded-2xl bg-[#6366F1] px-4 text-white hover:bg-[#585AE6]"
                disabled={!draft.trim() || chatMutation.isPending || !configured}
                onClick={() => void submit()}
              >
                Ask AI
              </Button>
            </div>
          </div>
        </div>
      </aside>
    </div>
  );
}
