import React from 'react';
import {
  Activity,
  CalendarRange,
  LayoutDashboard,
  Menu,
  Settings,
  Sparkles,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import { Badge, Button } from '@/components/ui/primitives';
import { cn } from '@/lib/utils';
import type { NavigationTab } from '@/types/domain';

interface AppShellProps {
  activeTab: NavigationTab;
  onSelectTab: (tab: NavigationTab) => void;
  isDemoData: boolean;
  onClearDemoData: () => void;
  aiMode: string;
  children: React.ReactNode;
}

const NAV_ITEMS: { id: NavigationTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'finance', label: 'Finance', icon: Wallet },
  { id: 'health', label: 'Health', icon: Activity },
  { id: 'insights', label: 'AI Insights', icon: Sparkles },
  { id: 'year-in-review', label: 'Year in Review', icon: CalendarRange },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export function AppShell({
  activeTab,
  onSelectTab,
  isDemoData,
  onClearDemoData,
  aiMode,
  children,
}: AppShellProps) {
  const [mobileOpen, setMobileOpen] = React.useState(false);

  const handleNavClick = (id: NavigationTab) => {
    onSelectTab(id);
    setMobileOpen(false);
  };

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between px-4 py-6">
      <div>
        {/* Brand */}
        <div className="flex items-center gap-2.5 px-2 pb-6">
          <div className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-[#789575] text-white font-semibold text-[16px]">
            V
          </div>
          <div>
            <p className="text-[16px] font-semibold tracking-tight text-[#252A25]">
              Verve
            </p>
            <p className="text-[11px] text-[#747A73]">Finance &amp; Health AI</p>
          </div>
        </div>

        {/* Navigation */}
        <nav aria-label="Main navigation" className="space-y-1">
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
                  'flex w-full items-center gap-3 rounded-[8px] px-3 py-2.5 text-[14px] font-medium transition-colors cursor-pointer',
                  active
                    ? 'bg-[#E5E8CE] text-[#252A25]'
                    : 'text-[#747A73] hover:bg-[#F8F9F6] hover:text-[#252A25]'
                )}
              >
                <Icon
                  className={cn(
                    'h-4 w-4 shrink-0',
                    active ? 'text-[#789575]' : 'text-[#747A73]'
                  )}
                />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Bottom Intelligence Status */}
      <div className="rounded-[12px] border border-[#E8EBE5] bg-[#F8F9F6] p-3.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[12px] font-medium text-[#252A25]">
            Intelligence Engine
          </span>
          <span className="h-2 w-2 rounded-full bg-[#789575]" aria-hidden="true" />
        </div>
        <p className="mt-1 text-[11px] leading-relaxed text-[#747A73]">
          {aiMode === 'gemini'
            ? 'Connected to Gemini API via secure server proxy.'
            : aiMode === 'openai'
              ? 'Connected to OpenAI API via secure server proxy.'
              : 'Local Analytical Mode (evidence-grounded deterministic synthesis).'}
        </p>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F8F9F6] text-[#252A25]">
      {/* Desktop Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-[#E8EBE5] bg-white lg:block">
        {sidebarContent}
      </aside>

      {/* Mobile Header */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-[#E8EBE5] bg-white px-4 py-3 lg:hidden">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-[8px] bg-[#789575] text-white font-semibold text-[14px]">
            V
          </div>
          <span className="text-[15px] font-semibold text-[#252A25]">Verve</span>
        </div>
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
          className="rounded-[8px] border border-[#E8EBE5] p-2 text-[#252A25] hover:bg-[#F8F9F6]"
        >
          {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
        </button>
      </header>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div
            className="fixed inset-0 bg-[#252A25]/30"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="fixed inset-y-0 left-0 w-64 border-r border-[#E8EBE5] bg-white">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <main className="lg:pl-64">
        {isDemoData && (
          <div className="border-b border-[#E8EBE5] bg-[#E5E8CE]/60 px-4 py-2.5 sm:px-8">
            <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[13px] text-[#252A25]">
                <Badge variant="sage">Demo Data</Badge>
                <span>
                  Viewing sample 2026 records so you can explore charts &amp; AI insights immediately.
                </span>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={onClearDemoData}
                className="h-7 bg-white text-[12px]"
              >
                <Trash2 className="h-3.5 w-3.5 text-[#789575]" />
                Clear &amp; start fresh
              </Button>
            </div>
          </div>
        )}

        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-8 sm:py-8">{children}</div>
      </main>
    </div>
  );
}
