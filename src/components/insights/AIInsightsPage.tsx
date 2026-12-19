import React from 'react';
import { Send, Sparkles } from 'lucide-react';
import { InsightCard } from '@/components/shared/InsightCard';
import { PeriodSelector } from '@/components/shared/PeriodSelector';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
} from '@/components/ui/primitives';
import { askAIAssistant, fetchDashboardInsights } from '@/services/aiClient';
import type {
  AIChatMessage,
  AIInsight,
  AppDataset,
  DateRangeFilter,
} from '@/types/domain';
import { generateDeterministicInsights } from '@/utils/analytics';

interface AIInsightsPageProps {
  dataset: AppDataset;
  periodFilter: DateRangeFilter;
  onPeriodChange: (next: DateRangeFilter) => void;
  aiMode: string;
  initialFocusedInsight?: AIInsight | null;
  onClearFocusedInsight?: () => void;
}

const PROMPT_GROUPS: { label: string; prompts: string[] }[] = [
  {
    label: 'Finance',
    prompts: [
      'Where am I spending most of my money?',
      'Which month had the highest expenses?',
      'How much did I save this year?',
    ],
  },
  {
    label: 'Health',
    prompts: [
      'How has my weight changed?',
      'Am I consistently meeting my protein target?',
      'Which month had the highest workout consistency?',
      'How has my sleep changed?',
    ],
  },
  {
    label: 'Cross-Domain',
    prompts: [
      'How have my financial and health habits changed together?',
      'What was my most productive month?',
      'How did my lifestyle change over the year?',
    ],
  },
];

export function AIInsightsPage({
  dataset,
  periodFilter,
  onPeriodChange,
  aiMode,
  initialFocusedInsight,
  onClearFocusedInsight,
}: AIInsightsPageProps) {
  const [question, setQuestion] = React.useState('');
  const [loading, setLoading] = React.useState(false);
  const [messages, setMessages] = React.useState<AIChatMessage[]>([]);
  const [baselineInsights, setBaselineInsights] = React.useState<AIInsight[]>(() =>
    generateDeterministicInsights(dataset, periodFilter)
  );
  const chatEndRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    let active = true;
    setBaselineInsights(generateDeterministicInsights(dataset, periodFilter));
    fetchDashboardInsights(dataset, periodFilter).then((res) => {
      if (active && res.insights.length > 0) {
        setBaselineInsights(res.insights);
      }
    });
    return () => {
      active = false;
    };
  }, [dataset, periodFilter]);

  React.useEffect(() => {
    if (initialFocusedInsight) {
      setQuestion(`Can you explain more about "${initialFocusedInsight.title}"?`);
      onClearFocusedInsight?.();
    }
  }, [initialFocusedInsight, onClearFocusedInsight]);

  React.useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const sendQuestion = async (
    text: string,
    challengeInsight?: AIInsight
  ) => {
    const trimmed = text.trim();
    if (!trimmed || loading) return;

    const userMsg: AIChatMessage = {
      id: `msg_u_${Date.now()}`,
      role: 'user',
      content: trimmed,
      timestamp: new Date().toISOString(),
      challengedInsightId: challengeInsight?.id,
    };

    setMessages((prev) => [...prev, userMsg]);
    setQuestion('');
    setLoading(true);

    try {
      const response = await askAIAssistant(
        trimmed,
        dataset,
        periodFilter,
        [...messages, userMsg],
        challengeInsight
      );
      const assistantMsg: AIChatMessage = {
        id: `msg_a_${Date.now()}`,
        role: 'assistant',
        content: response.reply,
        timestamp: new Date().toISOString(),
        structuredInsight: response.insight,
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } finally {
      setLoading(false);
    }
  };

  const handleChallenge = (insight: AIInsight) => {
    sendQuestion(
      `I want to challenge this conclusion: "${insight.title}". What evidence limitations, missing records, or alternative explanations could change this interpretation?`,
      insight
    );
  };

  const handleFollowUp = (insight: AIInsight) => {
    setQuestion(`Follow-up on "${insight.title}": `);
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <Badge variant="sage">
              <Sparkles className="h-3 w-3" />
              {aiMode === 'gemini'
                ? 'Gemini Intelligence'
                : aiMode === 'openai'
                  ? 'OpenAI Intelligence'
                  : 'Local Analytical Engine'}
            </Badge>
            <span className="text-[12px] text-[#747A73]">
              Deterministic math + evidence-grounded reasoning
            </span>
          </div>
          <h1 className="mt-1.5 text-[28px] font-semibold tracking-tight text-[#252A25]">
            AI Insights
          </h1>
          <p className="mt-1 max-w-2xl text-[14px] text-[#747A73]">
            Ask questions across your financial and health records, inspect traceable source
            evidence, or challenge any AI conclusion.
          </p>
        </div>

        <PeriodSelector value={periodFilter} onChange={onPeriodChange} />
      </div>

      {/* Main Two-Column Layout */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Interactive AI Assistant */}
        <Card className="flex flex-col lg:col-span-7">
          <CardHeader className="border-b border-[#E8EBE5]">
            <CardTitle>Ask Your Data</CardTitle>
            <CardDescription>
              Every answer returns a structured observation, supporting metrics, reasoning, and
              limitations. Correlation is distinguished from causation.
            </CardDescription>
          </CardHeader>

          <CardContent className="flex flex-1 flex-col justify-between gap-4 pt-4">
            {/* Suggested Prompts */}
            {messages.length === 0 && (
              <div className="space-y-4 py-2">
                <p className="text-[13px] font-medium text-[#252A25]">
                  Try asking a question from your actual records:
                </p>
                <div className="space-y-3">
                  {PROMPT_GROUPS.map((group) => (
                    <div key={group.label}>
                      <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#747A73]">
                        {group.label}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {group.prompts.map((p) => (
                          <button
                            key={p}
                            type="button"
                            onClick={() => sendQuestion(p)}
                            className="rounded-[8px] border border-[#E8EBE5] bg-[#F8F9F6] px-3 py-1.5 text-left text-[12px] text-[#252A25] transition-colors hover:border-[#789575] hover:bg-[#E5E8CE]/60 cursor-pointer"
                          >
                            {p}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Chat Thread */}
            {messages.length > 0 && (
              <div className="max-h-[540px] space-y-4 overflow-y-auto pr-1">
                {messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={
                      msg.role === 'user' ? 'flex justify-end' : 'flex flex-col gap-3'
                    }
                  >
                    {msg.role === 'user' ? (
                      <div className="max-w-[85%] rounded-[12px] bg-[#E5E8CE] px-4 py-2.5 text-[14px] text-[#252A25]">
                        {msg.content}
                      </div>
                    ) : (
                      <div className="space-y-3">
                        <div className="rounded-[12px] border border-[#E8EBE5] bg-[#F8F9F6] px-4 py-3 text-[14px] leading-relaxed text-[#252A25]">
                          {msg.content}
                        </div>
                        {msg.structuredInsight && (
                          <InsightCard
                            insight={msg.structuredInsight}
                            onChallenge={handleChallenge}
                            onAskFollowUp={handleFollowUp}
                          />
                        )}
                      </div>
                    )}
                  </div>
                ))}
                {loading && (
                  <div className="rounded-[12px] border border-[#E8EBE5] bg-[#F8F9F6] px-4 py-3 text-[13px] text-[#747A73]">
                    Analyzing deterministic metrics and source evidence…
                  </div>
                )}
                <div ref={chatEndRef} />
              </div>
            )}

            {/* Input Form */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendQuestion(question);
              }}
              className="flex items-center gap-2 border-t border-[#E8EBE5] pt-4"
            >
              <Input
                aria-label="Ask AI assistant about your finance and health data"
                placeholder="Ask a finance, health, or cross-domain question..."
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                disabled={loading}
              />
              <Button type="submit" disabled={loading || !question.trim()}>
                <Send className="h-4 w-4" />
                Ask
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Right: Active Period Evidence Cards */}
        <div className="space-y-4 lg:col-span-5">
          <div>
            <h2 className="text-[18px] font-semibold text-[#252A25]">
              Automated Pattern Briefs
            </h2>
            <p className="text-[13px] text-[#747A73]">
              Challenge any brief to test its assumptions against your records.
            </p>
          </div>
          <div className="space-y-4">
            {baselineInsights.map((ins) => (
              <InsightCard
                key={ins.id}
                insight={ins}
                onChallenge={handleChallenge}
                onAskFollowUp={handleFollowUp}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
