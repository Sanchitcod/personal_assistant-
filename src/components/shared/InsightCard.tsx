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
    <Card className="flex flex-col justify-between p-5 transition-colors hover:border-[#424E42]">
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

        <h4 className="mt-3 text-[15px] font-semibold leading-snug text-[#F1F3ED]">
          {insight.title}
        </h4>
        <p className="mt-1.5 text-[13.5px] leading-relaxed text-[#9EA79D]">
          {insight.observation}
        </p>

        {insight.supportingData.length > 0 && (
          <ul className="mt-3 space-y-1.5 rounded-[8px] border border-[#303830] bg-[#171B17] px-3 py-2.5">
            {insight.supportingData.map((line, i) => (
              <li
                key={i}
                className="flex items-start gap-2 text-[12px] text-[#F1F3ED]/90 tabular-nums"
              >
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#789575]" />
                <span>{line}</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="mt-4 pt-3 border-t border-[#303830]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#E5E8CE] hover:text-[#789575] transition-colors cursor-pointer"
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
          <div className="mt-3 space-y-2.5 rounded-[8px] border border-[#303830] bg-[#171B17] p-3 text-[12px] text-[#9EA79D]">
            <div>
              <span className="font-semibold text-[#F1F3ED]">Reasoning: </span>
              {insight.reasoning}
            </div>
            <div>
              <span className="font-semibold text-[#F1F3ED]">Limitations: </span>
              {insight.limitations}
            </div>
            {insight.evidenceRefs && insight.evidenceRefs.length > 0 ? (
              <div>
                <p className="mb-1.5 font-semibold text-[#F1F3ED]">
                  Traceable source records:
                </p>
                <div className="space-y-1">
                  {insight.evidenceRefs.map((ref) => (
                    <div
                      key={ref.id}
                      className="flex items-center justify-between gap-2 rounded-[6px] border border-[#303830] bg-[#1C221D] px-2.5 py-1.5 text-[12px]"
                    >
                      <span className="flex items-center gap-1.5 truncate text-[#F1F3ED]">
                        <FileText className="h-3 w-3 shrink-0 text-[#789575]" />
                        <span className="text-[#9EA79D] tabular-nums">{ref.date}</span>
                        <span className="truncate">{ref.label}</span>
                      </span>
                      <span className="shrink-0 font-medium text-[#E5E8CE] tabular-nums">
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
