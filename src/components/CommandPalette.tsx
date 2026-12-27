import { useEffect, useMemo } from 'react';
import { Command } from 'cmdk';
import {
  Bug,
  Eye,
  EyeOff,
  FileText,
  MessageSquareText,
  Moon,
  Search,
  Sun,
  Upload,
  User,
} from 'lucide-react';
import { toast } from 'sonner';
import { buildStudentVariables, renderScriptTemplate } from '@/domain/template-engine';
import { useWorkbenchStore } from '@/store/useWorkbenchStore';
import { copyTextToClipboard } from '@/utils/clipboard';

export function CommandPalette() {
  const open = useWorkbenchStore((s) => s.commandOpen);
  const setOpen = useWorkbenchStore((s) => s.setCommandOpen);
  const data = useWorkbenchStore((s) => s.data);
  const theme = useWorkbenchStore((s) => s.theme);
  const privacyMasked = useWorkbenchStore((s) => s.privacyMasked);
  const toggleTheme = useWorkbenchStore((s) => s.toggleTheme);
  const togglePrivacyMask = useWorkbenchStore((s) => s.togglePrivacyMask);
  const setActiveView = useWorkbenchStore((s) => s.setActiveView);
  const openStudentDrawer = useWorkbenchStore((s) => s.openStudentDrawer);
  const scriptTargetStudentId = useWorkbenchStore((s) => s.scriptTargetStudentId);
  const incrementScriptUsage = useWorkbenchStore((s) => s.incrementScriptUsage);
  const incrementTroubleshootUsage = useWorkbenchStore(
    (s) => s.incrementTroubleshootUsage,
  );

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, setOpen]);

  const boundStudent = useMemo(
    () =>
      data.students.find((s) => s.id === scriptTargetStudentId) ??
      data.students[0] ??
      null,
    [data.students, scriptTargetStudentId],
  );

  // 限制展示前 60 名活跃学员供检索（避免 650 人压测下渲染过多 DOM 节点）
  const searchableStudents = useMemo(
    () => data.students.filter((s) => !s.archived).slice(0, 80),
    [data.students],
  );

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/45 px-4 pt-[12vh]"
      onClick={() => setOpen(false)}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl overflow-hidden rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)]"
        style={{ boxShadow: 'var(--shadow-modal)' }}
      >
        <Command label="全局快捷指挥棒">
          <div className="flex items-center gap-2 border-b border-[var(--border-subtle)] px-3.5 py-2.5">
            <Search className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
            <Command.Input
              autoFocus
              placeholder="搜学员直达抽屉、搜报错/话术一键复制、或输入动作（日报 / 隐私 / 深色）..."
              className="w-full bg-transparent text-sm text-[var(--text-primary)] outline-none placeholder:text-[var(--text-muted)]"
            />
            <kbd className="shrink-0 rounded border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--text-muted)]">
              ESC
            </kbd>
          </div>

          <Command.List className="max-h-[60vh] overflow-y-auto p-2 text-xs">
            <Command.Empty className="py-8 text-center text-[var(--text-muted)]">
              没有找到匹配项，试试输入学员名、缩进、续费或日报
            </Command.Empty>

            <Command.Group heading="快捷动作" className="px-2 py-1 text-[11px] font-semibold text-[var(--text-muted)]">
              <Command.Item
                value="切换隐私遮罩 打码 老板键"
                onSelect={() => {
                  togglePrivacyMask();
                  setOpen(false);
                  toast.success(privacyMasked ? '已关闭隐私遮罩' : '已开启全局隐私遮罩');
                }}
                className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-[var(--text-primary)] aria-selected:bg-[var(--accent-soft)] aria-selected:text-[var(--accent-text)]"
              >
                {privacyMasked ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                <span>{privacyMasked ? '关闭全局隐私遮罩' : '开启全局隐私遮罩（Alt+P）'}</span>
              </Command.Item>

              <Command.Item
                value="切换深色模式 浅色主题 护眼"
                onSelect={() => {
                  toggleTheme();
                  setOpen(false);
                }}
                className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-[var(--text-primary)] aria-selected:bg-[var(--accent-soft)] aria-selected:text-[var(--accent-text)]"
              >
                {theme === 'dark' ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
                <span>{theme === 'dark' ? '切换为清爽日光模式' : '切换为晚高峰夜间护眼模式'}</span>
              </Command.Item>

              <Command.Item
                value="生成今日工作日报 KPI 复盘"
                onSelect={() => {
                  setActiveView('reports');
                  setOpen(false);
                }}
                className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-[var(--text-primary)] aria-selected:bg-[var(--accent-soft)] aria-selected:text-[var(--accent-text)]"
              >
                <FileText className="h-3.5 w-3.5" />
                <span>前往 KPI 复盘与一键日报</span>
              </Command.Item>

              <Command.Item
                value="导入表格 Excel CSV 备份快照"
                onSelect={() => {
                  setActiveView('data');
                  setOpen(false);
                }}
                className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-[var(--text-primary)] aria-selected:bg-[var(--accent-soft)] aria-selected:text-[var(--accent-text)]"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>前往表格脱敏导入与本地快照</span>
              </Command.Item>
            </Command.Group>

            <Command.Group heading="直达学员抽屉" className="mt-2 px-2 py-1 text-[11px] font-semibold text-[var(--text-muted)]">
              {searchableStudents.map((stu) => (
                <Command.Item
                  key={stu.id}
                  value={`${stu.nickname} ${stu.maskedId} ${stu.parentTitle} ${stu.cohort} ${stu.subject}`}
                  onSelect={() => {
                    openStudentDrawer(stu.id);
                    setOpen(false);
                  }}
                  className="flex cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-[var(--text-primary)] aria-selected:bg-[var(--accent-soft)] aria-selected:text-[var(--accent-text)]"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <User className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" />
                    <span className="truncate font-medium">
                      {privacyMasked ? `${Array.from(stu.nickname)[0] ?? '学'}**` : stu.nickname}
                    </span>
                    <span className="font-mono text-[11px] text-[var(--text-muted)]">
                      {stu.maskedId}
                    </span>
                  </div>
                  <span className="shrink-0 text-[11px] text-[var(--text-muted)]">
                    {stu.programTrack} · {stu.subject}
                  </span>
                </Command.Item>
              ))}
            </Command.Group>

            <Command.Group heading="晚高峰报错秒复制" className="mt-2 px-2 py-1 text-[11px] font-semibold text-[var(--text-muted)]">
              {data.troubleshootCards.map((card) => (
                <Command.Item
                  key={card.id}
                  value={`${card.title} ${card.subject} ${card.keywords.join(' ')}`}
                  onSelect={async () => {
                    await copyTextToClipboard(card.parentReply);
                    incrementTroubleshootUsage(card.id);
                    setOpen(false);
                    toast.success(`已复制排障回复：${card.title}`);
                  }}
                  className="flex cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-[var(--text-primary)] aria-selected:bg-[var(--accent-soft)] aria-selected:text-[var(--accent-text)]"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <Bug className="h-3.5 w-3.5 shrink-0 text-[var(--accent-primary)]" />
                    <span className="truncate">{card.title}</span>
                  </div>
                  <span className="shrink-0 text-[11px] text-[var(--text-muted)]">
                    回车直接复制
                  </span>
                </Command.Item>
              ))}
            </Command.Group>

            <Command.Group heading="常用话术秒复制" className="mt-2 px-2 py-1 text-[11px] font-semibold text-[var(--text-muted)]">
              {data.scripts.map((scr) => (
                <Command.Item
                  key={scr.id}
                  value={`${scr.title} ${scr.category} ${scr.tags.join(' ')}`}
                  onSelect={async () => {
                    const text = renderScriptTemplate(
                      scr.content,
                      buildStudentVariables(boundStudent, data.mentorName),
                    ).rendered;
                    await copyTextToClipboard(text);
                    incrementScriptUsage(scr.id);
                    setOpen(false);
                    toast.success(`已复制话术：${scr.title}`);
                  }}
                  className="flex cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-[var(--text-primary)] aria-selected:bg-[var(--accent-soft)] aria-selected:text-[var(--accent-text)]"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <MessageSquareText className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" />
                    <span className="truncate">{scr.title}</span>
                  </div>
                  <span className="shrink-0 text-[11px] text-[var(--text-muted)]">
                    {scr.category}
                  </span>
                </Command.Item>
              ))}
            </Command.Group>
          </Command.List>
        </Command>
      </div>
    </div>
  );
}
