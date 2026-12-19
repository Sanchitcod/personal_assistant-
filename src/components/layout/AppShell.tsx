import React from 'react';
import {
  Activity,
  CalendarRange,
  ChevronRight,
  LayoutDashboard,
  Menu,
  Settings,
  Sparkles,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/primitives';
import { cn } from '@/lib/utils';
import type { NavigationTab } from '@/types/domain';

interface AppShellProps {
  activeTab: NavigationTab;
  onSelectTab: (tab: NavigationTab) => void;
  isDemoData: boolean;
  onClearDemoData: () => void;
  aiMode: string;
  displayName?: string;
  contentTheme?: 'dark' | 'light';
  children: React.ReactNode;
}

const NAV_ITEMS: { id: NavigationTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'finance', label: 'Finance', icon: Wallet },
  { id: 'health', label: 'Health', icon: Activity },
  { id: 'insights', label: 'AI Analyst', icon: Sparkles },
  { id: 'year-in-review', label: 'Year in Review', icon: CalendarRange },
  { id: 'settings', label: 'Settings', icon: Settings },
];

function MorrowMark({ className = 'h-7 w-7' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 28 28"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <path d="M14 2L26 14L14 26L2 14L14 2Z" fill="#242C24" stroke="#303830" strokeWidth="1" />
      <path d="M14 2L26 14L14 14V2Z" fill="#E5E8CE" fillOpacity="0.92" />
      <path d="M14 2L2 14H14V2Z" fill="#789575" />
      <path d="M14 26L26 14H14V26Z" fill="#5A7457" />
      <path d="M14 26L2 14H14V26Z" fill="#2E3A2D" />
    </svg>
  );
}

export function AppShell({
  activeTab,
  onSelectTab,
  isDemoData,
  onClearDemoData,
  aiMode,
  displayName = 'Member',
  contentTheme = 'dark',
  children,
}: AppShellProps) {
  const [mobileOpen, setMobileOpen] = React.useState(false);

  const handleNavClick = (id: NavigationTab) => {
    onSelectTab(id);
    setMobileOpen(false);
  };

  const initial = (displayName || 'M').trim().charAt(0).toUpperCase();

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between px-3.5 py-5">
      <div>
        {/* MORROW Brand */}
        <div className="flex items-center gap-3 px-2 pb-5">
          <MorrowMark className="h-8 w-8 shrink-0" />
          <div className="min-w-0">
            <p className="text-[15px] font-semibold tracking-[0.14em] text-[#F1F3ED]">
              MORROW
            </p>
            <p className="text-[11px] text-[#9EA79D] truncate">
              Your life, in perspective.
            </p>
          </div>
        </div>

        {/* Navigation */}
        <nav aria-label="Main navigation" className="mt-2 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'morrow-press group relative flex w-full items-center gap-3 rounded-[10px] px-3 py-2.5 text-[13.5px] font-medium cursor-pointer',
                  active
                    ? 'bg-[#242C24] text-[#F1F3ED] border border-[#789575]/40'
                    : 'text-[#9EA79D] border border-transparent hover:bg-[#1C221D] hover:text-[#F1F3ED]'
                )}
              >
                <Icon
                  className={cn(
                    'h-4 w-4 shrink-0 transition-colors',
                    active ? 'text-[#E5E8CE]' : 'text-[#9EA79D] group-hover:text-[#F1F3ED]'
                  )}
                />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Bottom Profile Pill (matches reference sidebar) */}
      <div className="space-y-3">
        <div className="px-2 text-[11px] text-[#9EA79D]/80 flex items-center justify-between">
          <span>Analyst Engine</span>
          <span className="inline-flex items-center gap-1.5 text-[#E5E8CE]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#789575]" aria-hidden="true" />
            {aiMode === 'gemini' ? 'Gemini' : aiMode === 'openai' ? 'OpenAI' : 'Local'}
          </span>
        </div>

        <button
          type="button"
          onClick={() => handleNavClick('settings')}
          className="morrow-press flex w-full items-center justify-between gap-2.5 rounded-[12px] border border-[#303830] bg-[#1C221D] p-2.5 text-left hover:border-[#424E42] hover:bg-[#242C24] cursor-pointer"
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#789575]/40 bg-[#242C24] text-[12px] font-semibold text-[#E5E8CE]">
              {initial}
            </div>
            <div className="min-w-0">
              <p className="truncate text-[13px] font-medium text-[#F1F3ED]">
                {displayName || 'Member'}
              </p>
              <p className="truncate text-[11px] text-[#9EA79D]">Personal Plan</p>
            </div>
          </div>
          <ChevronRight className="h-4 w-4 shrink-0 text-[#9EA79D]" />
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#111411] text-[#F1F3ED]">
      {/* Desktop Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 border-r border-[#303830] bg-[#171B17] lg:block">
        {sidebarContent}
      </aside>

      {/* Mobile Header */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-[#303830] bg-[#171B17]/95 px-4 py-3 backdrop-blur-sm lg:hidden">
        <div className="flex items-center gap-2.5">
          <MorrowMark className="h-7 w-7" />
          <span className="text-[14px] font-semibold tracking-[0.14em] text-[#F1F3ED]">
            MORROW
          </span>
        </div>
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
          className="morrow-press rounded-[8px] border border-[#303830] bg-[#1C221D] p-2 text-[#F1F3ED] hover:bg-[#242C24]"
        >
          {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
        </button>
      </header>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div
            className="morrow-backdrop-enter fixed inset-0 bg-[#090B09]/70 backdrop-blur-[1px]"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="morrow-drawer-enter fixed inset-y-0 left-0 w-60 border-r border-[#303830] bg-[#171B17]">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <main
        className={cn(
          'min-h-screen transition-colors duration-250 lg:pl-60',
          contentTheme === 'light'
            ? 'bg-[#F8F9F6] text-[#252A25]'
            : 'bg-[#111411] text-[#F1F3ED]'
        )}
      >
        {isDemoData && (
          <div
            className={cn(
              'border-b px-4 py-2 sm:px-8',
              contentTheme === 'light'
                ? 'border-[#E5E9E1] bg-[#E5E8CE]/45'
                : 'border-[#303830] bg-[#171B17]'
            )}
          >
            <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-2">
              <div
                className={cn(
                  'flex items-center gap-2.5 text-[12px]',
                  contentTheme === 'light' ? 'text-[#252A25]' : 'text-[#9EA79D]'
                )}
              >
                <span
                  className={cn(
                    'inline-flex items-center rounded-[6px] border px-2 py-0.5 text-[11px] font-medium',
                    contentTheme === 'light'
                      ? 'border-[#789575]/40 bg-[#789575] text-white'
                      : 'border-[#789575]/45 bg-[#789575]/20 text-[#E5E8CE]'
                  )}
                >
                  Demo Data
                </span>
                <span>
                  Exploring sample 2026 records. Import your own CSV or clear to start fresh.
                </span>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={onClearDemoData}
                className={cn(
                  'h-7 text-[12px]',
                  contentTheme === 'light' &&
                    'border-[#D6DDD0] bg-white text-[#252A25] hover:bg-[#F3F5EF]'
                )}
              >
                <Trash2 className="h-3.5 w-3.5 text-[#789575]" />
                Start fresh
              </Button>
            </div>
          </div>
        )}

        <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-7 sm:py-6">{children}</div>
      </main>
    </div>
  );
}
