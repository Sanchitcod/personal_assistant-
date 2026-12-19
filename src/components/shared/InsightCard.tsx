import React from 'react';
import {
  ChevronDown,
  ChevronUp,
  FileText,
  HelpCircle,
  MessageSquarePlus,
  Sparkles,
} from 'lucide-react';
import { Badge, Button, Card } from '@/components/ui/primitives';
import type { AIInsight } from '@/types/domain';

interface InsightCardProps {
  insight: AIInsight;
  onChallenge?: (insight: AIInsight) => void;
  onAskFollowUp?: (insight: AIInsight) => void;
  compact?: boolean;
}

const DOMAIN_LABELS: Record<AIInsight['domain'], string> = {
  finance: 'Finance',
  health: 'Health',
  'cross-domain': 'Cross-Domain',
};

const CONFIDENCE_LABELS: Record<AIInsight['confidence'], string> = {
  high: 'High confidence',
  medium: 'Medium confidence',
  low: 'Limited evidence',
};

export function InsightCard({
  insight,
  onChallenge,
  onAskFollowUp,
  compact = false,
}: InsightCardProps) {
  const [expanded, setExpanded] = React.useState(false);

  return (
    <Card className="flex flex-col justify-between p-5 transition-colors hover:border-[#D4DAD0]">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={insight.domain === 'cross-domain' ? 'sage' : 'pale'}>
              <Sparkles className="h-3 w-3" />
              {DOMAIN_LABELS[insight.domain]}
            </Badge>
            <Badge variant="neutral">{insight.dateRange}</Badge>
          </div>
          <Badge variant="outline">{CONFIDENCE_LABELS[insight.confidence]}</Badge>
        </div>

        <h4 className="mt-3 text-[16px] font-semibold leading-snug text-[#252A25]">
          {insight.title}
        </h4>
        <p className="mt-1.5 text-[14px] leading-relaxed text-[#252A25]/90">
          {insight.observation}
        </p>

        {insight.supportingData.length > 0 && (
          <ul className="mt-3 space-y-1 rounded-[8px] border border-[#E8EBE5] bg-[#F8F9F6] px-3 py-2.5">
            {insight.supportingData.map((line, i) => (
              <li
                key={i}
                className="flex items-start gap-2 text-[12px] text-[#252A25]"
              >
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#789575]" />
                <span>{line}</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="mt-4 pt-3 border-t border-[#E8EBE5]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#789575] hover:text-[#678364] cursor-pointer"
          >
            {expanded ? (
              <>
                <ChevronUp className="h-3.5 w-3.5" />
                Hide reasoning &amp; evidence
              </>
            ) : (
              <>
                <ChevronDown className="h-3.5 w-3.5" />
                Reasoning &amp; evidence ({insight.evidenceRefs?.length ?? insight.evidenceIds.length})
              </>
            )}
          </button>

          {!compact && (onChallenge || onAskFollowUp) && (
            <div className="flex items-center gap-1.5">
              {onChallenge && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => onChallenge(insight)}
                  className="h-7 px-2.5 text-[12px]"
                >
                  <HelpCircle className="h-3.5 w-3.5" />
                  Challenge
                </Button>
              )}
              {onAskFollowUp && (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => onAskFollowUp(insight)}
                  className="h-7 px-2.5 text-[12px]"
                >
                  <MessageSquarePlus className="h-3.5 w-3.5" />
                  Follow up
                </Button>
              )}
            </div>
          )}
        </div>

        {expanded && (
          <div className="mt-3 space-y-2.5 rounded-[8px] bg-[#F8F9F6] p-3 text-[12px] text-[#747A73]">
            <div>
              <span className="font-semibold text-[#252A25]">Reasoning: </span>
              {insight.reasoning}
            </div>
            <div>
              <span className="font-semibold text-[#252A25]">Limitations: </span>
              {insight.limitations}
            </div>
            {insight.evidenceRefs && insight.evidenceRefs.length > 0 ? (
              <div>
                <p className="mb-1.5 font-semibold text-[#252A25]">
                  Traceable source records:
                </p>
                <div className="space-y-1">
                  {insight.evidenceRefs.map((ref) => (
                    <div
                      key={ref.id}
                      className="flex items-center justify-between gap-2 rounded-[8px] border border-[#E8EBE5] bg-white px-2.5 py-1.5 text-[12px]"
                    >
                      <span className="flex items-center gap-1.5 truncate text-[#252A25]">
                        <FileText className="h-3 w-3 shrink-0 text-[#789575]" />
                        <span className="text-[#747A73]">{ref.date}</span>
                        <span className="truncate">{ref.label}</span>
                      </span>
                      <span className="shrink-0 font-medium text-[#252A25]">
                        {ref.value}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <p className="italic">
                Derived from aggregate period summaries (no single-record citations attached).
              </p>
            )}
          </div>
        )}
      </div>
    </Card>
  );
}
