import { useEffect, useMemo, useState } from 'react';
import clsx from 'clsx';
import {
  BarChart3,
  Bug,
  CalendarCheck2,
  Database,
  Eye,
  EyeOff,
  Menu,
  MessageSquareText,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  ShieldCheck,
  Sun,
  Users,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { rankStudentsWithRisk, summarizeRiskCounts } from '@/domain/risk-engine';
import type { NavView } from '@/domain/types';
import { useWorkbenchStore, type DevDatasetMode } from '@/store/useWorkbenchStore';

const NAV_ITEMS: Array<{
  id: NavView;
  label: string;
  shortLabel: string;
  Icon: typeof CalendarCheck2;
}> = [
  { id: 'today', label: '今日作战台', shortLabel: '今日', Icon: CalendarCheck2 },
  { id: 'students', label: '学员分层漏斗', shortLabel: '学员', Icon: Users },
  { id: 'scripts', label: '话术与学情评语', shortLabel: '话术', Icon: MessageSquareText },
  { id: 'troubleshoot', label: '晚高峰报错速查', shortLabel: '答疑', Icon: Bug },
  { id: 'reports', label: 'KPI与一键日报', shortLabel: '日报', Icon: BarChart3 },
  { id: 'data', label: '数据导入与隐私', shortLabel: '数据', Icon: Database },
];

interface AppShellProps {
  children: React.ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  const activeView = useWorkbenchStore((s) => s.activeView);
  const setActiveView = useWorkbenchStore((s) => s.setActiveView);
  const theme = useWorkbenchStore((s) => s.theme);
  const toggleTheme = useWorkbenchStore((s) => s.toggleTheme);
  const privacyMasked = useWorkbenchStore((s) => s.privacyMasked);
  const togglePrivacyMask = useWorkbenchStore((s) => s.togglePrivacyMask);
  const sidebarCollapsed = useWorkbenchStore((s) => s.sidebarCollapsed);
  const toggleSidebar = useWorkbenchStore((s) => s.toggleSidebar);
  const setCommandOpen = useWorkbenchStore((s) => s.setCommandOpen);
  const data = useWorkbenchStore((s) => s.data);
  const todayIso = useWorkbenchStore((s) => s.todayIso);
  const devDatasetMode = useWorkbenchStore((s) => s.devDatasetMode);
  const setDevDatasetMode = useWorkbenchStore((s) => s.setDevDatasetMode);

  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const riskSummary = useMemo(() => {
    const evaluated = rankStudentsWithRisk(data.students, data.tierRules, todayIso);
    return summarizeRiskCounts(evaluated, todayIso, data.tierRules);
  }, [data.students, data.tierRules, todayIso]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen(true);
      } else if (e.altKey && e.key.toLowerCase() === 'p') {
        e.preventDefault();
        togglePrivacyMask();
        toast.info('已切换隐私遮罩状态', { duration: 1500 });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [setCommandOpen, togglePrivacyMask]);

  const currentNav = NAV_ITEMS.find((n) => n.id === activeView) ?? NAV_ITEMS[0];

  const renderNavLinks = (collapsed: boolean, onSelect?: () => void) => (
    <nav aria-label="主工作区导航" className="flex-1 space-y-1 px-2.5 py-3">
      {NAV_ITEMS.map(({ id, label, Icon }) => {
        const active = activeView === id;
        const showRedBadge = id === 'students' && riskSummary.red > 0;
        return (
          <button
            key={id}
            type="button"
            onClick={() => {
              setActiveView(id);
              onSelect?.();
            }}
            title={collapsed ? label : undefined}
            className={clsx(
              'pressable flex w-full cursor-pointer items-center justify-between gap-2.5 rounded-xl px-3 py-2 text-xs font-medium',
              active
                ? 'bg-[var(--accent-soft)] text-[var(--accent-text)]'
                : 'text-[var(--text-secondary)] hover-surface hover:text-[var(--text-primary)]',
            )}
          >
            <span className="flex min-w-0 items-center gap-2.5">
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              {!collapsed && <span className="truncate">{label}</span>}
            </span>
            {!collapsed && showRedBadge && (
              <span className="tabular-nums shrink-0 rounded-full bg-[var(--risk-red-bg)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--risk-red-text)]">
                {riskSummary.red}
              </span>
            )}
          </button>
        );
      })}
    </nav>
  );

  return (
    <div className="flex min-h-dvh w-full bg-[var(--bg-app)] text-[var(--text-primary)]">
      {/* 桌面侧边栏 */}
      <aside
        className={clsx(
          'hidden shrink-0 flex-col border-r border-[var(--border-subtle)] bg-[var(--bg-sidebar)] lg:flex',
          sidebarCollapsed ? 'w-[68px]' : 'w-[228px]',
        )}
      >
        <div className="flex h-14 items-center justify-between gap-2 border-b border-[var(--border-subtle)] px-3.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-primary)] font-bold text-white shadow-[var(--shadow-xs)]">
              核
            </div>
            {!sidebarCollapsed && (
              <div className="min-w-0">
                <div className="truncate text-sm font-bold leading-tight">核桃课导台</div>
                <div className="truncate text-[11px] text-[var(--text-muted)]">
                  {data.cityLabel} · 纯本地版
                </div>
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={toggleSidebar}
            aria-label={sidebarCollapsed ? '展开侧边栏' : '收起侧边栏'}
            className="pressable shrink-0 cursor-pointer rounded-lg p-1.5 text-[var(--text-muted)] hover-surface"
          >
            {sidebarCollapsed ? (
              <PanelLeftOpen className="h-4 w-4" />
            ) : (
              <PanelLeftClose className="h-4 w-4" />
            )}
          </button>
        </div>

        {renderNavLinks(sidebarCollapsed)}

        {!sidebarCollapsed && (
          <div className="border-t border-[var(--border-subtle)] p-3">
            <div className="flex items-center gap-2 rounded-xl bg-[var(--bg-subtle)] px-2.5 py-2 text-[11px] text-[var(--text-secondary)]">
              <ShieldCheck className="h-4 w-4 shrink-0 text-[var(--risk-green-dot)]" />
              <div className="min-w-0 leading-snug">
                <div className="font-medium text-[var(--text-primary)]">本机离线存储</div>
                <div className="truncate text-[var(--text-muted)]">数据零外传 · 脱敏运行</div>
              </div>
            </div>
          </div>
        )}
      </aside>

      {/* 移动端/半屏侧滑菜单 */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          onClick={() => setMobileNavOpen(false)}
        >
          <div className="fixed inset-0 bg-black/40" />
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative z-10 flex w-64 flex-col bg-[var(--bg-sidebar)] shadow-xl"
          >
            <div className="flex h-14 items-center justify-between border-b border-[var(--border-subtle)] px-4">
              <div className="flex items-center gap-2 font-bold">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--accent-primary)] text-xs text-white">
                  核
                </span>
                <span>核桃课导工作台</span>
              </div>
              <button
                type="button"
                aria-label="关闭导航菜单"
                onClick={() => setMobileNavOpen(false)}
                className="rounded-lg p-1.5 text-[var(--text-muted)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {renderNavLinks(false, () => setMobileNavOpen(false))}
          </div>
        </div>
      )}

      {/* 右侧主区域 */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* 顶栏 */}
        <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 px-4 backdrop-blur-sm">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="打开导航菜单"
              className="pressable shrink-0 cursor-pointer rounded-lg p-1.5 text-[var(--text-secondary)] hover-surface lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <span className="truncate text-sm font-semibold text-[var(--text-primary)]">
              {currentNav.label}
            </span>
            <span className="hidden shrink-0 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px] text-[var(--text-secondary)] sm:inline-flex">
              {data.cityLabel} · {data.mentorName}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              className="pressable inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-2.5 py-1.5 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              <Search className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden md:inline">搜学员 / 报错 / 话术...</span>
              <kbd className="hidden rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] px-1.5 py-0.5 font-mono text-[10px] sm:inline">
                Ctrl+K
              </kbd>
            </button>

            <button
              type="button"
              onClick={() => {
                togglePrivacyMask();
                toast.info(privacyMasked ? '已恢复正常显示' : '隐私遮罩已开启（工位防窥）', {
                  duration: 1600,
                });
              }}
              aria-label="切换隐私遮罩"
              title="隐私遮罩（快捷键 Alt+P）"
              className={clsx(
                'pressable inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-medium',
                privacyMasked
                  ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)] text-[var(--accent-text)]'
                  : 'border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover-surface',
              )}
            >
              {privacyMasked ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              <span className="hidden sm:inline">{privacyMasked ? '已打码' : '隐私遮罩'}</span>
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? '切换浅色模式' : '切换深色护眼模式'}
              title={theme === 'dark' ? '切换浅色模式' : '切换夜间护眼模式'}
              className="pressable cursor-pointer rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-1.5 text-[var(--text-secondary)] hover-surface"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </header>

        {/* 演示模式温和提示条 */}
        {data.isDemoData && devDatasetMode === 'live' && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--accent-soft)]/50 px-4 py-2 text-xs text-[var(--accent-text)]">
            <span>
              当前装载 <strong>36 名南京课导仿真演示学员</strong>，方便快速点选体验全流程；正式使用时可一键清空并导入你的脱敏 Excel / CSV。
            </span>
            <button
              type="button"
              onClick={() => setActiveView('data')}
              className="cursor-pointer font-semibold underline underline-offset-2"
            >
              去数据中心切换真实名单 →
            </button>
          </div>
        )}

        {/* 主内容区 */}
        <main className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col px-4 py-4 pb-16 sm:px-6">
          {children}
        </main>
      </div>

      {/* 仅开发态可见的 break-ui 极端数据压测开关（生产构建自动 tree-shake 移除） */}
      {import.meta.env.DEV && (
        <div
          className="fixed bottom-3 left-1/2 z-40 flex -translate-x-1/2 items-center gap-1 rounded-full border border-neutral-300 bg-neutral-100/95 p-1 text-[11px] text-neutral-700 shadow-md backdrop-blur-sm dark:border-neutral-700 dark:bg-neutral-900/95 dark:text-neutral-200"
          role="group"
          aria-label="开发态压测数据切换"
        >
          {(
            [
              { id: 'live', label: '演示/实时' },
              { id: 'worst-case', label: '650人极端压测' },
              { id: 'empty', label: '空状态' },
            ] as Array<{ id: DevDatasetMode; label: string }>
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setDevDatasetMode(item.id)}
              className={clsx(
                'cursor-pointer whitespace-nowrap rounded-full px-2.5 py-1 font-medium',
                devDatasetMode === item.id
                  ? 'bg-white text-neutral-900 shadow-xs dark:bg-neutral-700 dark:text-white'
                  : 'text-neutral-500 hover:text-neutral-900 dark:text-neutral-400',
              )}
            >
              {item.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
