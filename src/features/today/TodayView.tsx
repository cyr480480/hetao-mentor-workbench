import { useEffect, useMemo, useState } from 'react';
import { Dialog } from '@base-ui/react/dialog';
import clsx from 'clsx';
import {
  AlertTriangle,
  ArrowRight,
  BookOpenCheck,
  Check,
  CheckCircle2,
  Clock3,
  Plus,
  Sparkles,
  Target,
  Trash2,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { CopyButton } from '@/components/CopyButton';
import { PrivacyText } from '@/components/PrivacyText';
import { RiskBadge } from '@/components/RiskBadge';
import { computeKpiSummary } from '@/domain/report-generator';
import { rankStudentsWithRisk, summarizeRiskCounts } from '@/domain/risk-engine';
import {
  buildDailySop,
  formatMinutesCountdown,
  getShiftRuntimeStatus,
  SHIFT_CONFIGS,
} from '@/domain/sop-scheduler';
import { buildStudentVariables, renderScriptTemplate } from '@/domain/template-engine';
import type { ShiftId, SopActionLink, SopPhase } from '@/domain/types';
import { useWorkbenchStore } from '@/store/useWorkbenchStore';

const PHASES: SopPhase[] = [
  '班前复盘',
  '社群运营',
  '晚高峰答疑',
  '家长沟通',
  '日清收尾',
];

export function TodayView() {
  const data = useWorkbenchStore((s) => s.data);
  const todayIso = useWorkbenchStore((s) => s.todayIso);
  const setActiveShift = useWorkbenchStore((s) => s.setActiveShift);
  const setCampCurrentDay = useWorkbenchStore((s) => s.setCampCurrentDay);
  const toggleSopTask = useWorkbenchStore((s) => s.toggleSopTask);
  const toggleSopTemplateEnabled = useWorkbenchStore((s) => s.toggleSopTemplateEnabled);
  const addSopItem = useWorkbenchStore((s) => s.addSopItem);
  const deleteSopItem = useWorkbenchStore((s) => s.deleteSopItem);
  const setActiveView = useWorkbenchStore((s) => s.setActiveView);
  const navigateToStudentsFilter = useWorkbenchStore((s) => s.navigateToStudentsFilter);
  const navigateToScriptsForStudent = useWorkbenchStore(
    (s) => s.navigateToScriptsForStudent,
  );
  const openStudentDrawer = useWorkbenchStore((s) => s.openStudentDrawer);
  const quickMarkTouched = useWorkbenchStore((s) => s.quickMarkTouched);

  const [now, setNow] = useState(() => new Date());
  const [addSopOpen, setAddSopOpen] = useState(false);
  const [newSop, setNewSop] = useState({
    templateId: data.sopTemplates[0]?.id ?? 'sop-regular-daily',
    timeSlot: '16:30-17:00',
    phase: '社群运营' as SopPhase,
    title: '',
    detail: '',
  });

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  const shiftStatus = useMemo(
    () => getShiftRuntimeStatus(data.activeShift, now),
    [data.activeShift, now],
  );

  const dailyTasks = useMemo(
    () =>
      buildDailySop(
        data.sopTemplates,
        data.sopCompletionsByDate[todayIso],
        data.campCurrentDay,
      ),
    [data.sopTemplates, data.sopCompletionsByDate, todayIso, data.campCurrentDay],
  );

  const evaluated = useMemo(
    () => rankStudentsWithRisk(data.students, data.tierRules, todayIso),
    [data.students, data.tierRules, todayIso],
  );

  const riskSummary = useMemo(
    () => summarizeRiskCounts(evaluated, todayIso, data.tierRules),
    [evaluated, todayIso, data.tierRules],
  );

  const kpi = useMemo(() => computeKpiSummary(data, todayIso), [data, todayIso]);

  const urgentRedQueue = useMemo(
    () => evaluated.filter((x) => x.risk.tier === 'red').slice(0, 8),
    [evaluated],
  );

  const todayLogs = useMemo(
    () => data.followUpLogs.filter((l) => l.date === todayIso).slice(0, 4),
    [data.followUpLogs, todayIso],
  );

  const handleActionLink = (link: SopActionLink) => {
    if (link.type === 'students-filter') {
      navigateToStudentsFilter({
        tier: link.filterTier ?? 'all',
        track: link.filterTrack ?? 'all',
        homeworkPendingOnly: Boolean(link.filterHomeworkPending),
      });
      return;
    }
    if (link.type === 'scripts') {
      navigateToScriptsForStudent(null, link.scriptCategory ?? '全部');
      return;
    }
    if (link.type === 'troubleshoot') {
      setActiveView('troubleshoot');
      return;
    }
    setActiveView('reports');
  };

  const handleCreateSop = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSop.title.trim()) {
      toast.error('请填写 SOP 任务标题');
      return;
    }
    addSopItem(newSop.templateId, {
      timeSlot: newSop.timeSlot.trim() || '17:00-17:30',
      phase: newSop.phase,
      title: newSop.title.trim(),
      detail: newSop.detail.trim() || '自定义日常执行动作',
    });
    setAddSopOpen(false);
    setNewSop((prev) => ({ ...prev, title: '', detail: '' }));
    toast.success('已添加自定义 SOP 任务');
  };

  const buildUrgentCopy = (studentId: string) => {
    const student = data.students.find((s) => s.id === studentId);
    if (!student) return '';
    const tpl =
      student.refundRisk
        ? data.scripts.find((s) => s.category === '异议退费安抚')
        : student.programTrack === '正价班' &&
            (student.renewalStatus === '待沟通' || student.renewalStatus === '高意向')
          ? data.scripts.find((s) => s.category === '续费促单')
          : data.scripts.find((s) => s.category === '催课催作业') ?? data.scripts[0];
    if (!tpl) return '';
    return renderScriptTemplate(
      tpl.content,
      buildStudentVariables(student, data.mentorName),
    ).rendered;
  };

  return (
    <div className="space-y-4">
      {/* 南京班次节奏头栏 */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 shadow-[var(--shadow-xs)]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--accent-text)]">
                <Clock3 className="h-3.5 w-3.5" />
                当前阶段：{shiftStatus.currentPhase}
              </span>
              <span className="tabular-nums text-xs text-[var(--text-secondary)]">
                {todayIso} · 距离日清：
                <strong className="text-[var(--text-primary)]">
                  {formatMinutesCountdown(shiftStatus.minutesToClosure)}
                </strong>
              </span>
            </div>
            <p className="text-xs text-[var(--text-secondary)]">{shiftStatus.phaseTip}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div
              className="inline-flex rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-0.5"
              role="group"
              aria-label="切换南京班次"
            >
              {(Object.keys(SHIFT_CONFIGS) as ShiftId[]).map((sid) => {
                const cfg = SHIFT_CONFIGS[sid];
                const active = data.activeShift === sid;
                return (
                  <button
                    key={sid}
                    type="button"
                    onClick={() => setActiveShift(sid)}
                    className={clsx(
                      'pressable cursor-pointer whitespace-nowrap rounded-lg px-2.5 py-1 text-xs font-medium',
                      active
                        ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-[var(--shadow-xs)]'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]',
                    )}
                  >
                    {cfg.shortLabel}
                  </button>
                );
              })}
            </div>

            <div className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2.5 py-1 text-xs">
              <span className="text-[var(--text-muted)]">体验营节奏</span>
              <select
                aria-label="选择体验营当前天数"
                value={data.campCurrentDay}
                onChange={(e) => setCampCurrentDay(Number(e.target.value))}
                className="cursor-pointer bg-transparent font-semibold text-[var(--text-primary)]"
              >
                {[1, 2, 3, 4, 5].map((d) => (
                  <option key={d} value={d}>
                    Day {d}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* 班次时间进度条 */}
        <div className="mt-3 flex items-center gap-3">
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--bg-subtle)]">
            <div
              className="h-full rounded-full bg-[var(--accent-primary)] transition-[width] duration-300"
              style={{ width: `${shiftStatus.progressPercent}%` }}
            />
          </div>
          <span className="tabular-nums shrink-0 text-[11px] text-[var(--text-muted)]">
            班次进度 {shiftStatus.progressPercent}%
          </span>
        </div>
      </section>

      {/* 4 张 KPI 脉搏卡 */}
      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 shadow-[var(--shadow-xs)]">
          <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
            <span>今日 SOP 日清</span>
            <CheckCircle2 className="h-4 w-4 text-[var(--accent-primary)]" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="tabular-nums text-2xl font-bold text-[var(--text-primary)]">
              {kpi.todaySopDone}/{kpi.todaySopTotal}
            </span>
            <span className="tabular-nums text-xs font-medium text-[var(--accent-text)]">
              {kpi.todaySopRate}%
            </span>
          </div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[var(--bg-subtle)]">
            <div
              className="h-full rounded-full bg-[var(--accent-primary)]"
              style={{ width: `${kpi.todaySopRate}%` }}
            />
          </div>
        </div>

        <button
          type="button"
          onClick={() =>
            navigateToStudentsFilter({ tier: 'red', untouchedOnly: true })
          }
          className="pressable hover-surface cursor-pointer rounded-xl border border-[var(--risk-red-border)] bg-[var(--bg-surface)] p-4 text-left shadow-[var(--shadow-xs)]"
        >
          <div className="flex items-center justify-between text-xs text-[var(--risk-red-text)]">
            <span className="font-medium">红灯·今日必跟</span>
            <AlertTriangle className="h-4 w-4" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="tabular-nums text-2xl font-bold text-[var(--text-primary)]">
              {riskSummary.red - riskSummary.redTouchedToday}
            </span>
            <span className="tabular-nums text-xs text-[var(--text-secondary)]">
              待触达（已清 {riskSummary.redTouchedToday}/{riskSummary.red}）
            </span>
          </div>
          <div className="mt-2 flex items-center gap-1 text-[11px] font-medium text-[var(--risk-red-text)]">
            <span>直达未触达红灯名单</span>
            <ArrowRight className="h-3 w-3" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => navigateToStudentsFilter({ homeworkPendingOnly: true })}
          className="pressable hover-surface cursor-pointer rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 text-left shadow-[var(--shadow-xs)]"
        >
          <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
            <span>作业催交 & 卡关答疑</span>
            <BookOpenCheck className="h-4 w-4 text-[var(--risk-yellow-dot)]" />
          </div>
          <div className="mt-2 flex items-baseline gap-3">
            <span className="tabular-nums text-2xl font-bold text-[var(--text-primary)]">
              {riskSummary.homeworkPendingCount}
            </span>
            <span className="tabular-nums text-xs text-[var(--text-secondary)]">
              未交作业 · <strong>{riskSummary.levelStuckCount}</strong> 人卡壳
            </span>
          </div>
          <div className="mt-2 flex items-center gap-1 text-[11px] font-medium text-[var(--text-secondary)]">
            <span>查看待催作业学员</span>
            <ArrowRight className="h-3 w-3" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => setActiveView('reports')}
          className="pressable hover-surface cursor-pointer rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 text-left shadow-[var(--shadow-xs)]"
        >
          <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
            <span>本月续费 / 转化业绩</span>
            <Target className="h-4 w-4 text-[var(--risk-green-dot)]" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="tabular-nums text-2xl font-bold text-[var(--text-primary)]">
              {kpi.renewalDone}/{kpi.renewalTarget}
            </span>
            <span className="tabular-nums text-xs text-[var(--text-secondary)]">
              续费 · 转化 {kpi.conversionDone}/{kpi.conversionTarget}
            </span>
          </div>
          <div className="mt-2 flex items-center gap-1 text-[11px] font-medium text-[var(--risk-green-text)]">
            <span>查看 KPI 复盘与一键日报</span>
            <ArrowRight className="h-3 w-3" />
          </div>
        </button>
      </section>

      {/* 主双栏区：左侧每日 SOP 时间轴 + 右侧红灯优先队列 */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        {/* 左侧：每日 SOP 时间轴 */}
        <section className="flex flex-col rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 shadow-[var(--shadow-xs)] xl:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                今日 SOP 时间轴与日清清单
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                勾选按天独立保存；可按当前业务节奏自由叠加启用 4 套模板
              </p>
            </div>
            <Dialog.Root open={addSopOpen} onOpenChange={setAddSopOpen}>
              <Dialog.Trigger className="pressable inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs font-medium hover-surface">
                <Plus className="h-3.5 w-3.5" />
                <span>加一条任务</span>
              </Dialog.Trigger>
              <Dialog.Portal>
                <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/40" />
                <Dialog.Popup className="dialog-surface fixed left-1/2 top-1/2 z-50 w-[92vw] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-xl">
                  <div className="flex items-center justify-between">
                    <Dialog.Title className="text-base font-semibold">
                      添加自定义 SOP 任务
                    </Dialog.Title>
                    <Dialog.Close
                      aria-label="关闭弹窗"
                      className="cursor-pointer rounded-lg p-1 text-[var(--text-muted)] hover-surface"
                    >
                      <X className="h-4 w-4" />
                    </Dialog.Close>
                  </div>
                  <form onSubmit={handleCreateSop} className="mt-4 space-y-3 text-xs">
                    <label className="block">
                      <span className="text-[var(--text-secondary)]">归属模板</span>
                      <select
                        value={newSop.templateId}
                        onChange={(e) =>
                          setNewSop((s) => ({ ...s, templateId: e.target.value }))
                        }
                        className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5"
                      >
                        {data.sopTemplates.map((tpl) => (
                          <option key={tpl.id} value={tpl.id}>
                            {tpl.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <div className="grid grid-cols-2 gap-2.5">
                      <label className="block">
                        <span className="text-[var(--text-secondary)]">建议时段</span>
                        <input
                          value={newSop.timeSlot}
                          onChange={(e) =>
                            setNewSop((s) => ({ ...s, timeSlot: e.target.value }))
                          }
                          placeholder="16:30-17:00"
                          className="tabular-nums mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5"
                        />
                      </label>
                      <label className="block">
                        <span className="text-[var(--text-secondary)]">所属阶段</span>
                        <select
                          value={newSop.phase}
                          onChange={(e) =>
                            setNewSop((s) => ({
                              ...s,
                              phase: e.target.value as SopPhase,
                            }))
                          }
                          className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5"
                        >
                          {PHASES.map((p) => (
                            <option key={p} value={p}>
                              {p}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>
                    <label className="block">
                      <span className="text-[var(--text-secondary)]">任务名称 *</span>
                      <input
                        required
                        value={newSop.title}
                        onChange={(e) =>
                          setNewSop((s) => ({ ...s, title: e.target.value }))
                        }
                        placeholder="如：核对南京本周 GESP 考级报名名单"
                        className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5"
                      />
                    </label>
                    <label className="block">
                      <span className="text-[var(--text-secondary)]">执行要点</span>
                      <textarea
                        rows={2}
                        value={newSop.detail}
                        onChange={(e) =>
                          setNewSop((s) => ({ ...s, detail: e.target.value }))
                        }
                        className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5"
                      />
                    </label>
                    <div className="flex justify-end gap-2 pt-2">
                      <Dialog.Close className="pressable cursor-pointer rounded-lg border border-[var(--border-strong)] px-3 py-1.5">
                        取消
                      </Dialog.Close>
                      <button
                        type="submit"
                        className="pressable cursor-pointer rounded-lg bg-[var(--accent-primary)] px-3.5 py-1.5 font-medium text-white hover:bg-[var(--accent-primary-hover)]"
                      >
                        确认添加
                      </button>
                    </div>
                  </form>
                </Dialog.Popup>
              </Dialog.Portal>
            </Dialog.Root>
          </div>

          {/* 模板开关胶囊 */}
          <div className="mt-3 flex flex-wrap gap-1.5">
            {data.sopTemplates.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                onClick={() => toggleSopTemplateEnabled(tpl.id)}
                className={clsx(
                  'pressable inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium',
                  tpl.enabled
                    ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)] text-[var(--accent-text)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-muted)]',
                )}
              >
                <span
                  className={clsx(
                    'h-1.5 w-1.5 rounded-full',
                    tpl.enabled ? 'bg-[var(--accent-primary)]' : 'bg-[var(--border-strong)]',
                  )}
                />
                <span>{tpl.category}</span>
              </button>
            ))}
          </div>

          {/* SOP 任务列表 */}
          <ul className="mt-3 space-y-2">
            {dailyTasks.length === 0 ? (
              <li className="rounded-xl border border-dashed border-[var(--border-subtle)] p-6 text-center text-xs text-[var(--text-muted)]">
                请至少启用上方一个 SOP 模板，自动生成今日任务时间轴。
              </li>
            ) : (
              dailyTasks.map((task) => (
                <li
                  key={task.id}
                  className={clsx(
                    'flex items-start gap-3 rounded-xl border p-3 transition-colors duration-150',
                    task.completed
                      ? 'border-[var(--border-subtle)] bg-[var(--bg-subtle)]/60 opacity-75'
                      : task.phase === shiftStatus.currentPhase
                        ? 'border-[var(--accent-primary)]/50 bg-[var(--accent-soft)]/25'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-surface)]',
                  )}
                >
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={task.completed}
                    aria-label={`标记完成：${task.title}`}
                    onClick={() => toggleSopTask(task.id)}
                    className={clsx(
                      'pressable mt-0.5 flex h-5 w-5 shrink-0 cursor-pointer items-center justify-center rounded-md border',
                      task.completed
                        ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-white'
                        : 'border-[var(--border-strong)] bg-[var(--bg-surface)]',
                    )}
                  >
                    {task.completed && <Check className="h-3.5 w-3.5" />}
                  </button>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="tabular-nums rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 font-mono text-[11px] font-medium text-[var(--text-secondary)]">
                        {task.timeSlot}
                      </span>
                      <span className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[11px] text-[var(--text-muted)]">
                        {task.phase}
                      </span>
                      <span className="text-[11px] text-[var(--text-muted)]">
                        · {task.category}
                      </span>
                    </div>
                    <p
                      className={clsx(
                        'mt-1 text-sm font-medium',
                        task.completed
                          ? 'line-through text-[var(--text-muted)]'
                          : 'text-[var(--text-primary)]',
                      )}
                    >
                      {task.title}
                    </p>
                    <p className="mt-0.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                      {task.detail}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    {task.actionLink && (
                      <button
                        type="button"
                        onClick={() => handleActionLink(task.actionLink!)}
                        className="pressable inline-flex cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-primary)] hover-surface"
                      >
                        <span>{task.actionLink.label}</span>
                        <ArrowRight className="h-3 w-3" />
                      </button>
                    )}
                    {task.id.startsWith('sop-custom-') && (
                      <button
                        type="button"
                        aria-label="删除自定义任务"
                        onClick={() => deleteSopItem(task.templateId, task.id)}
                        className="pressable cursor-pointer rounded-lg p-1.5 text-[var(--text-muted)] hover:text-[var(--risk-red-text)]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </li>
              ))
            )}
          </ul>
        </section>

        {/* 右侧：红灯优先处置队列 + 今日动态 */}
        <div className="flex flex-col gap-4 xl:col-span-5">
          <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 shadow-[var(--shadow-xs)]">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                  红灯优先处置队列
                </h2>
                <span className="tabular-nums rounded-full bg-[var(--risk-red-bg)] px-2 py-0.5 text-xs font-semibold text-[var(--risk-red-text)]">
                  {riskSummary.red} 人
                </span>
              </div>
              <button
                type="button"
                onClick={() => navigateToStudentsFilter({ tier: 'red' })}
                className="cursor-pointer text-xs font-medium text-[var(--accent-text)] hover:underline"
              >
                全部红灯 →
              </button>
            </div>

            {urgentRedQueue.length === 0 ? (
              <div className="mt-4 rounded-xl border border-dashed border-[var(--risk-green-border)] bg-[var(--risk-green-bg)] p-5 text-center">
                <Sparkles className="mx-auto h-5 w-5 text-[var(--risk-green-dot)]" />
                <p className="mt-1.5 text-sm font-medium text-[var(--risk-green-text)]">
                  太棒了，当前没有红灯高危学员！
                </p>
              </div>
            ) : (
              <ul className="mt-3 space-y-2.5">
                {urgentRedQueue.map(({ student, risk }) => {
                  const touched = student.lastContactDate === todayIso;
                  return (
                    <li
                      key={student.id}
                      onClick={() => openStudentDrawer(student.id)}
                      className="hover-surface cursor-pointer rounded-xl border border-[var(--border-subtle)] p-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <RiskBadge tier={risk.tier} compact />
                            <span className="max-w-[140px] truncate text-sm font-semibold text-[var(--text-primary)]">
                              <PrivacyText value={student.nickname} kind="student" />
                            </span>
                            <span className="text-[11px] text-[var(--text-muted)]">
                              {student.programTrack}·{student.subject}
                            </span>
                            {touched && (
                              <span className="rounded-full bg-[var(--risk-green-bg)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--risk-green-text)]">
                                今日已触达
                              </span>
                            )}
                          </div>
                          <p className="mt-1 truncate text-xs text-[var(--text-secondary)]">
                            {risk.reasons.slice(0, 2).join(' · ')}
                          </p>
                        </div>

                        <div className="flex shrink-0 items-center gap-1">
                          <CopyButton
                            text={buildUrgentCopy(student.id)}
                            label="话术"
                            copiedLabel="已复制"
                            toastMessage={`已复制 ${student.nickname} 的紧急跟进话术`}
                            className="min-w-[68px] px-2 py-1"
                          />
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              quickMarkTouched(
                                student.id,
                                '企微私聊',
                                `今日作战台快速触达：${risk.reasons[0] ?? '重点跟进'}`,
                              );
                              toast.success(`已记录 ${student.nickname} 今日触达`);
                            }}
                            className="pressable cursor-pointer rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2 py-1 text-xs font-medium hover-surface"
                          >
                            已跟
                          </button>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 shadow-[var(--shadow-xs)]">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                今日跟进快览
              </h2>
              <span className="tabular-nums text-xs text-[var(--text-muted)]">
                今日已触达 {kpi.todayTouchedStudents} / 目标 {data.kpiTargets.dailyTouchTarget} 人
              </span>
            </div>
            {todayLogs.length === 0 ? (
              <p className="mt-3 text-center text-xs text-[var(--text-muted)]">
                今日尚未登记跟进记录，点击任意红灯学员即可 3 秒登记。
              </p>
            ) : (
              <ul className="mt-3 space-y-2">
                {todayLogs.map((log) => {
                  const stu = data.students.find((s) => s.id === log.studentId);
                  return (
                    <li
                      key={log.id}
                      onClick={() => stu && openStudentDrawer(stu.id)}
                      className="hover-surface cursor-pointer rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-[var(--text-primary)]">
                          [{log.actionType}]{' '}
                          {stu ? <PrivacyText value={stu.nickname} kind="student" /> : log.studentId}
                        </span>
                        <span className="text-[11px] text-[var(--text-muted)]">
                          {log.temperature}
                        </span>
                      </div>
                      <p className="mt-1 line-clamp-2 text-[var(--text-secondary)]">
                        <PrivacyText value={log.summary} kind="note" />
                      </p>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
