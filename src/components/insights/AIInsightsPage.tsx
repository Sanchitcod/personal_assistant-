import React from 'react';
import {
  ArrowUp,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  FileText,
  HelpCircle,
  History,
  MessageSquare,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { askAIAssistant } from '@/services/aiClient';
import type {
  AIChatMessage,
  AIInsight,
  AppDataset,
  DateRangeFilter,
  ReportingPeriod,
} from '@/types/domain';

interface AIInsightsPageProps {
  dataset: AppDataset;
  periodFilter: DateRangeFilter;
  onPeriodChange: (next: DateRangeFilter) => void;
  aiMode: string;
  initialFocusedInsight?: AIInsight | null;
  onClearFocusedInsight?: () => void;
}

interface ConversationThread {
  id: string;
  title: string;
  updatedAt: string;
  messages: AIChatMessage[];
}

const CONVERSATIONS_KEY = 'morrow_ai_conversations_v1';

const SUGGESTED_PROMPTS = [
  'How much did I save this month?',
  'How has my health changed?',
  'Where am I spending the most?',
  'What should I focus on next month?',
];

function loadThreads(): ConversationThread[] {
  if (typeof window === 'undefined' || !window.localStorage) return [];
  try {
    const raw = window.localStorage.getItem(CONVERSATIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveThreads(threads: ConversationThread[]) {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(CONVERSATIONS_KEY, JSON.stringify(threads.slice(0, 25)));
  } catch {
    // ignore storage errors
  }
}

export function AIInsightsPage({
  dataset,
  periodFilter,
  onPeriodChange,
  aiMode,
  initialFocusedInsight,
  onClearFocusedInsight,
}: AIInsightsPageProps) {
  const [threads, setThreads] = React.useState<ConversationThread[]>(() => loadThreads());
  const [activeThreadId, setActiveThreadId] = React.useState<string | null>(null);
  const [historyOpen, setHistoryOpen] = React.useState(false);

  const [input, setInput] = React.useState('');
  const [loading, setLoading] = React.useState(false);
  const [copiedId, setCopiedId] = React.useState<string | null>(null);
  const copyTimerRef = React.useRef<number | null>(null);

  React.useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);
  const [expandedEvidenceIds, setExpandedEvidenceIds] = React.useState<Set<string>>(
    () => new Set()
  );

  // Subtle ChatGPT-style progressive streaming reveal for the newest assistant reply
  const [streamingMsgId, setStreamingMsgId] = React.useState<string | null>(null);
  const [streamingVisibleChars, setStreamingVisibleChars] = React.useState<number>(0);

  const textareaRef = React.useRef<HTMLTextAreaElement>(null);
  const endRef = React.useRef<HTMLDivElement>(null);

  const activeThread = React.useMemo(
    () => threads.find((t) => t.id === activeThreadId) || null,
    [threads, activeThreadId]
  );

  const messages = activeThread?.messages || [];

  // Auto-resize multiline composer
  React.useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 150)}px`;
  }, [input]);

  // Smooth progressive text reveal on newly arrived assistant message
  React.useEffect(() => {
    if (!streamingMsgId) return;
    const msg = messages.find((m) => m.id === streamingMsgId);
    if (!msg) {
      setStreamingMsgId(null);
      return;
    }
    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) {
      setStreamingMsgId(null);
      return;
    }
    if (streamingVisibleChars >= msg.content.length) {
      setStreamingMsgId(null);
      return;
    }
    const timer = window.setTimeout(() => {
      setStreamingVisibleChars((c) => Math.min(msg.content.length, c + 6));
    }, 18);
    return () => window.clearTimeout(timer);
  }, [streamingMsgId, streamingVisibleChars, messages]);

  React.useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, loading, streamingVisibleChars]);

  React.useEffect(() => {
    if (initialFocusedInsight) {
      setInput(`Explain "${initialFocusedInsight.title}" and show the supporting evidence.`);
      onClearFocusedInsight?.();
      textareaRef.current?.focus();
    }
  }, [initialFocusedInsight, onClearFocusedInsight]);

  const updateThreads = (next: ConversationThread[]) => {
    setThreads(next);
    saveThreads(next);
  };

  const handleNewChat = () => {
    setActiveThreadId(null);
    setInput('');
    setHistoryOpen(false);
    setStreamingMsgId(null);
    textareaRef.current?.focus();
  };

  const handleDeleteThread = (id: string) => {
    const next = threads.filter((t) => t.id !== id);
    updateThreads(next);
    if (activeThreadId === id) setActiveThreadId(null);
  };

  const toggleEvidence = (msgId: string) => {
    setExpandedEvidenceIds((prev) => {
      const next = new Set(prev);
      if (next.has(msgId)) next.delete(msgId);
      else next.add(msgId);
      return next;
    });
  };

  const handleCopy = async (msg: AIChatMessage) => {
    try {
      await navigator.clipboard.writeText(msg.content);
      setCopiedId(msg.id);
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const sendMessage = async (
    rawText: string,
    opts?: { challengeInsight?: AIInsight; regenerateFromHistory?: AIChatMessage[] }
  ) => {
    const text = rawText.trim();
    if (!text || loading) return;

    let threadId = activeThreadId;
    let baseHistory = opts?.regenerateFromHistory ?? messages;

    const userMsg: AIChatMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      content: text,
      timestamp: new Date().toISOString(),
      challengedInsightId: opts?.challengeInsight?.id,
    };

    const nextMessages = opts?.regenerateFromHistory
      ? [...baseHistory]
      : [...baseHistory, userMsg];

    const nowIso = new Date().toISOString();
    if (!threadId) {
      threadId = `conv_${Date.now()}`;
      const newThread: ConversationThread = {
        id: threadId,
        title: text.slice(0, 48),
        updatedAt: nowIso,
        messages: nextMessages,
      };
      setActiveThreadId(threadId);
      updateThreads([newThread, ...threads]);
    } else {
      updateThreads(
        threads.map((t) =>
          t.id === threadId ? { ...t, updatedAt: nowIso, messages: nextMessages } : t
        )
      );
    }

    setInput('');
    setLoading(true);
    setHistoryOpen(false);

    try {
      const res = await askAIAssistant(
        text,
        dataset,
        periodFilter,
        nextMessages,
        opts?.challengeInsight
      );

      const assistantMsg: AIChatMessage = {
        id: `a_${Date.now()}`,
        role: 'assistant',
        content: res.reply,
        timestamp: new Date().toISOString(),
        structuredInsight: res.insight,
      };

      const finalMessages = [...nextMessages, assistantMsg];
      setThreads((prev) => {
        const updated = prev.map((t) =>
          t.id === threadId
            ? { ...t, updatedAt: new Date().toISOString(), messages: finalMessages }
            : t
        );
        saveThreads(updated);
        return updated;
      });
      setStreamingVisibleChars(0);
      setStreamingMsgId(assistantMsg.id);
    } finally {
      setLoading(false);
    }
  };

  const handleRegenerate = (assistantMsgIndex: number) => {
    const priorHistory = messages.slice(0, assistantMsgIndex);
    const lastUser = [...priorHistory].reverse().find((m) => m.role === 'user');
    if (!lastUser) return;
    sendMessage(lastUser.content, { regenerateFromHistory: priorHistory });
  };

  const handleChallenge = (insight: AIInsight) => {
    sendMessage(
      `Challenge the conclusion "${insight.title}". What assumptions, missing records, or alternative explanations could weaken it?`,
      { challengeInsight: insight }
    );
  };

  const handleComposerKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage(input);
    }
  };

  const engineLabel =
    aiMode === 'gemini'
      ? 'Gemini API active'
      : aiMode === 'openai'
        ? 'OpenAI API active'
        : 'Local analytical engine';

  return (
    <div className="relative flex min-h-[calc(100vh-5.5rem)] flex-col">
      {/* Minimal Top Bar */}
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[#303830] pb-4">
        <div className="flex items-center gap-3">
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-[22px] font-semibold tracking-tight text-[#F1F3ED]">
                AI Analyst
              </h1>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#303830] bg-[#1C221D] px-2.5 py-0.5 text-[11px] font-medium text-[#9EA79D]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#789575]" aria-hidden="true" />
                {engineLabel}
              </span>
            </div>
            <p className="text-[12.5px] text-[#9EA79D]">
              Your personal intelligence, grounded in your data.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <select
            aria-label="Analysis reporting period"
            value={periodFilter.period}
            onChange={(e) =>
              onPeriodChange({
                ...periodFilter,
                period: e.target.value as ReportingPeriod,
              })
            }
            className="h-8.5 rounded-[8px] border border-[#303830] bg-[#1C221D] px-2.5 text-[12px] text-[#F1F3ED] focus:border-[#789575] focus:outline-none cursor-pointer"
          >
            <option value="30d">Last 30 days</option>
            <option value="90d">Last 90 days</option>
            <option value="ytd">Year to Date</option>
            <option value="all">All History</option>
          </select>

          <button
            type="button"
            onClick={() => setHistoryOpen((prev) => !prev)}
            className="morrow-press inline-flex h-8.5 items-center gap-1.5 rounded-[8px] border border-[#303830] bg-[#1C221D] px-3 text-[12px] font-medium text-[#F1F3ED] hover:bg-[#242C24] cursor-pointer"
          >
            <History className="h-3.5 w-3.5 text-[#789575]" />
            History{threads.length > 0 ? ` (${threads.length})` : ''}
          </button>

          <button
            type="button"
            onClick={handleNewChat}
            className="morrow-press inline-flex h-8.5 items-center gap-1.5 rounded-[8px] bg-[#242C24] border border-[#384238] px-3 text-[12px] font-medium text-[#E5E8CE] hover:bg-[#2E382E] cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            New chat
          </button>
        </div>
      </header>

      {/* Collapsible Conversation History Popover */}
      {historyOpen && (
        <div className="morrow-modal-enter absolute right-0 top-14 z-30 w-80 rounded-[12px] border border-[#384238] bg-[#1C221D] p-3 shadow-xl">
          <div className="mb-2 flex items-center justify-between px-1">
            <span className="text-[12px] font-semibold text-[#F1F3ED]">
              Previous Conversations
            </span>
            <button
              type="button"
              onClick={() => setHistoryOpen(false)}
              className="text-[11px] text-[#9EA79D] hover:text-[#F1F3ED] cursor-pointer"
            >
              Close
            </button>
          </div>
          {threads.length === 0 ? (
            <p className="py-5 text-center text-[12px] text-[#9EA79D]">
              No saved conversations yet.
            </p>
          ) : (
            <div className="max-h-72 space-y-1 overflow-y-auto">
              {threads.map((t) => (
                <div
                  key={t.id}
                  className={cn(
                    'flex items-center justify-between gap-2 rounded-[8px] px-2.5 py-2 text-[12.5px] transition-colors',
                    t.id === activeThreadId
                      ? 'bg-[#242C24] text-[#F1F3ED]'
                      : 'text-[#9EA79D] hover:bg-[#171B17] hover:text-[#F1F3ED]'
                  )}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setActiveThreadId(t.id);
                      setHistoryOpen(false);
                    }}
                    className="flex min-w-0 flex-1 items-center gap-2 text-left cursor-pointer"
                  >
                    <MessageSquare className="h-3.5 w-3.5 shrink-0 text-[#789575]" />
                    <span className="truncate">{t.title}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteThread(t.id)}
                    aria-label={`Delete conversation ${t.title}`}
                    className="shrink-0 p-1 text-[#9EA79D] hover:text-[#F1F3ED] cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Central Conversation Area */}
      <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-between py-6">
        {messages.length === 0 ? (
          /* Minimal ChatGPT-style Empty State */
          <div className="my-auto flex flex-col items-center px-2 py-12 text-center">
            <h2 className="text-[28px] sm:text-[32px] font-semibold tracking-tight text-[#F1F3ED]">
              How can I help you understand your life?
            </h2>
            <p className="mt-2.5 max-w-lg text-[14.5px] leading-relaxed text-[#9EA79D]">
              Ask anything about your finances, health, habits or progress. I&apos;ll find
              answers in your records.
            </p>

            {/* Four Compact Suggested Prompt Buttons */}
            <div className="mt-8 grid w-full max-w-xl grid-cols-1 gap-2.5 sm:grid-cols-2">
              {SUGGESTED_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => sendMessage(prompt)}
                  className="morrow-press rounded-[12px] border border-[#303830] bg-[#1C221D] px-4 py-3 text-left text-[13.5px] text-[#F1F3ED] transition-colors hover:border-[#789575]/60 hover:bg-[#242C24] cursor-pointer"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        ) : (
          /* Clean Conversational Thread */
          <div className="space-y-7 pb-8">
            {messages.map((msg, idx) => {
              const isUser = msg.role === 'user';
              const isStreaming = msg.id === streamingMsgId;
              const displayText = isStreaming
                ? msg.content.slice(0, streamingVisibleChars)
                : msg.content;
              const evidenceOpen = expandedEvidenceIds.has(msg.id);
              const insight = msg.structuredInsight;

              if (isUser) {
                return (
                  <div key={msg.id} className="flex justify-end">
                    <div className="max-w-[82%] rounded-[18px] bg-[#242C24] border border-[#303830] px-4 py-2.5 text-[14.5px] leading-relaxed text-[#F1F3ED] whitespace-pre-wrap">
                      {msg.content}
                    </div>
                  </div>
                );
              }

              return (
                <div key={msg.id} className="flex flex-col items-start gap-2.5">
                  <div className="max-w-full text-[15px] leading-[1.65] text-[#F1F3ED] whitespace-pre-wrap">
                    {displayText}
                    {isStreaming && (
                      <span className="ml-0.5 inline-block h-4 w-1.5 animate-pulse bg-[#789575] align-middle" />
                    )}
                  </div>

                  {/* Subtle Action Controls */}
                  {!isStreaming && (
                    <div className="flex flex-wrap items-center gap-1 text-[12px] text-[#9EA79D]">
                      <button
                        type="button"
                        onClick={() => handleCopy(msg)}
                        className="morrow-press inline-flex items-center gap-1 rounded-[6px] px-2 py-1 hover:bg-[#1C221D] hover:text-[#F1F3ED] cursor-pointer"
                      >
                        {copiedId === msg.id ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-[#789575]" />
                            Copied
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" />
                            Copy
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => handleRegenerate(idx)}
                        className="morrow-press inline-flex items-center gap-1 rounded-[6px] px-2 py-1 hover:bg-[#1C221D] hover:text-[#F1F3ED] cursor-pointer"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        Regenerate
                      </button>

                      {insight && (
                        <button
                          type="button"
                          onClick={() => handleChallenge(insight)}
                          className="morrow-press inline-flex items-center gap-1 rounded-[6px] px-2 py-1 hover:bg-[#1C221D] hover:text-[#F1F3ED] cursor-pointer"
                        >
                          <HelpCircle className="h-3.5 w-3.5" />
                          Challenge
                        </button>
                      )}

                      {insight && (
                        <button
                          type="button"
                          onClick={() => toggleEvidence(msg.id)}
                          className="morrow-press ml-1 inline-flex items-center gap-1 rounded-[6px] border border-[#303830] bg-[#1C221D] px-2.5 py-1 text-[#E5E8CE] hover:border-[#789575] cursor-pointer"
                        >
                          {evidenceOpen ? (
                            <ChevronUp className="h-3.5 w-3.5" />
                          ) : (
                            <ChevronDown className="h-3.5 w-3.5" />
                          )}
                          View supporting data
                        </button>
                      )}
                    </div>
                  )}

                  {/* Collapsible Supporting Data Drawer */}
                  {insight && evidenceOpen && (
                    <div className="morrow-modal-enter w-full rounded-[12px] border border-[#303830] bg-[#171B17] p-4 text-[12.5px] text-[#9EA79D] space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-[#F1F3ED]">
                          {insight.dateRange} • {insight.domain}
                        </span>
                        <span className="rounded-[6px] border border-[#303830] bg-[#242C24] px-2 py-0.5 text-[11px] text-[#E5E8CE]">
                          Confidence: {insight.confidence}
                        </span>
                      </div>

                      {insight.supportingData.length > 0 && (
                        <div>
                          <p className="mb-1 text-[11.5px] font-semibold uppercase tracking-wider text-[#E5E8CE]">
                            Calculated Metrics
                          </p>
                          <ul className="space-y-1 text-[#F1F3ED] tabular-nums">
                            {insight.supportingData.map((line, i) => (
                              <li key={i}>• {line}</li>
                            ))}
                          </ul>
                        </div>
                      )}

                      <div>
                        <span className="font-semibold text-[#F1F3ED]">Reasoning: </span>
                        {insight.reasoning}
                      </div>

                      <div>
                        <span className="font-semibold text-[#F1F3ED]">Limitations: </span>
                        {insight.limitations}
                      </div>

                      {insight.evidenceRefs && insight.evidenceRefs.length > 0 && (
                        <div>
                          <p className="mb-1.5 text-[11.5px] font-semibold uppercase tracking-wider text-[#E5E8CE]">
                            Source Records
                          </p>
                          <div className="space-y-1">
                            {insight.evidenceRefs.map((ref) => (
                              <div
                                key={ref.id}
                                className="flex items-center justify-between gap-2 rounded-[8px] border border-[#303830] bg-[#1C221D] px-3 py-1.5 text-[12px]"
                              >
                                <span className="flex min-w-0 items-center gap-2 text-[#F1F3ED]">
                                  <FileText className="h-3.5 w-3.5 shrink-0 text-[#789575]" />
                                  <span className="text-[#9EA79D] tabular-nums">
                                    {ref.date}
                                  </span>
                                  <span className="truncate">{ref.label}</span>
                                </span>
                                <span className="shrink-0 font-medium text-[#E5E8CE] tabular-nums">
                                  {ref.value}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}

            {loading && (
              <div className="flex items-center gap-2 text-[14px] text-[#9EA79D]">
                <span className="h-2 w-2 rounded-full bg-[#789575] animate-pulse" />
                Searching your records and calculating figures…
              </div>
            )}

            <div ref={endRef} />
          </div>
        )}

        {/* Anchored ChatGPT-Style Input Composer */}
        <div className="sticky bottom-0 pt-2 bg-[#111411]">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage(input);
            }}
            className="flex flex-col rounded-[16px] border border-[#303830] bg-[#1C221D] p-2.5 transition-colors focus-within:border-[#789575]"
          >
            <textarea
              ref={textareaRef}
              rows={1}
              aria-label="Ask anything about your finances, health or progress"
              placeholder="Ask anything about your finances, health or progress..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleComposerKeyDown}
              disabled={loading}
              className="w-full resize-none bg-transparent px-2 py-1.5 text-[14.5px] leading-relaxed text-[#F1F3ED] placeholder:text-[#9EA79D]/65 focus:outline-none disabled:opacity-60"
            />
            <div className="mt-1.5 flex items-center justify-between px-1">
              <span className="text-[11px] text-[#9EA79D]/80">
                Enter to send · Shift + Enter for new line
              </span>
              <button
                type="submit"
                disabled={loading || !input.trim()}
                aria-label="Send message"
                className="morrow-press flex h-8 w-8 items-center justify-center rounded-full bg-[#789575] text-[#111411] hover:bg-[#88A685] disabled:bg-[#242C24] disabled:text-[#9EA79D] cursor-pointer"
              >
                <ArrowUp className="h-4 w-4" />
              </button>
            </div>
          </form>

          <p className="mt-2 text-center text-[11px] text-[#9EA79D]/75">
            MORROW computes metrics deterministically from your records and distinguishes correlation from causation.
          </p>
        </div>
      </div>
    </div>
  );
}
