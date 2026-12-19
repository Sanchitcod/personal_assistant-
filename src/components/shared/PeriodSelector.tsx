import { Calendar } from 'lucide-react';
import { Input, Select } from '@/components/ui/primitives';
import type { DateRangeFilter, ReportingPeriod } from '@/types/domain';

interface PeriodSelectorProps {
  value: DateRangeFilter;
  onChange: (next: DateRangeFilter) => void;
}

export function PeriodSelector({ value, onChange }: PeriodSelectorProps) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="relative flex items-center">
        <Calendar className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-[#789575]" />
        <Select
          aria-label="Reporting period"
          value={value.period}
          onChange={(e) =>
            onChange({
              ...value,
              period: e.target.value as ReportingPeriod,
            })
          }
          className="h-9 w-[170px] pl-8 text-[13px]"
        >
          <option value="30d">Last 30 days</option>
          <option value="90d">Last 90 days</option>
          <option value="ytd">Year to Date (2026)</option>
          <option value="all">All recorded history</option>
          <option value="custom">Custom range</option>
        </Select>
      </div>

      {value.period === 'custom' && (
        <div className="flex items-center gap-1.5">
          <Input
            type="date"
            aria-label="Start date"
            value={value.startDate || ''}
            onChange={(e) => onChange({ ...value, startDate: e.target.value })}
            className="h-9 w-[140px] text-[13px]"
          />
          <span className="text-[12px] text-[#747A73]">to</span>
          <Input
            type="date"
            aria-label="End date"
            value={value.endDate || ''}
            onChange={(e) => onChange({ ...value, endDate: e.target.value })}
            className="h-9 w-[140px] text-[13px]"
          />
        </div>
      )}
    </div>
  );
}
