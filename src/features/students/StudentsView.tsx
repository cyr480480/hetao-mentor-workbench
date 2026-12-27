import { useMemo, useState } from 'react';
import { Dialog } from '@base-ui/react/dialog';
import clsx from 'clsx';
import {
  Check,
  FilterX,
  MessageSquareText,
  Plus,
  Search,
  SlidersHorizontal,
  Sparkles,
  UserPlus,
  X,
} from 'lucide-react';
import { Virtuoso } from 'react-virtuoso';
import { toast } from 'sonner';
import { CopyButton } from '@/components/CopyButton';
import { PrivacyText } from '@/components/PrivacyText';
import { RiskBadge } from '@/components/RiskBadge';
import { formatShortRelativeDate } from '@/domain/date-utils';
import {
  DEFAULT_TIER_RULES,
  rankStudentsWithRisk,
  summarizeRiskCounts,
  type EvaluatedStudent,
} from '@/domain/risk-engine';
import { buildStudentVariables, renderScriptTemplate } from '@/domain/template-engine';
import type {
  ProgramTrack,
  RenewalStatus,
  RiskTier,
  Subject,
  TierRules,
} from '@/domain/types';
import { useWorkbenchStore } from '@/store/useWorkbenchStore';

export function StudentsView() {
  const data = useWorkbenchStore((s) => s.data);
  const todayIso = useWorkbenchStore((s) => s.todayIso);
  const filters = useWorkbenchStore((s) => s.studentFilters);
  const setStudentFilters = useWorkbenchStore((s) => s.setStudentFilters);
  const resetStudentFilters = useWorkbenchStore((s) => s.resetStudentFilters);
  const openStudentDrawer = useWorkbenchStore((s) => s.openStudentDrawer);
  const quickMarkTouched = useWorkbenchStore((s) => s.quickMarkTouched);
  const updateTierRules = useWorkbenchStore((s) => s.updateTierRules);
  const addStudent = useWorkbenchStore((s) => s.addStudent);
  const navigateToScriptsForStudent = useWorkbenchStore(
    (s) => s.navigateToScriptsForStudent,
  );

  const [rulesOpen, setRulesOpen] = useState(false);
  const [draftRules, setDraftRules] = useState<TierRules>(data.tierRules);
  const [addOpen, setAddOpen] = useState(false);
  const [newStu, setNewStu] = useState({
    maskedId: '',
    nickname: '',
    parentTitle: '',
    programTrack: '正价班' as ProgramTrack,
    subject: 'Python' as Subject,
    cohort: '南京Python新班',
    currentUnit: '第1课',
    remainingLessons: 20,
    daysUntilExpiry: 90,
  });

  const evaluated = useMemo(
    () => rankStudentsWithRisk(data.students, data.tierRules, todayIso),
    [data.students, data.tierRules, todayIso],
  );

  const summary = useMemo(
    () => summarizeRiskCounts(evaluated, todayIso, data.tierRules),
    [evaluated, todayIso, data.tierRules],
  );

  const cohorts = useMemo(() => {
    const set = new Set(data.students.map((s) => s.cohort).filter(Boolean));
    return [...set].sort((a, b) => a.localeCompare(b, 'zh-CN'));
  }, [data.students]);

  const filtered = useMemo(() => {
    const kw = filters.search.trim().toLowerCase();
    return evaluated.filter(({ student, risk }) => {
      if (filters.tier !== 'all' && risk.tier !== filters.tier) return false;
      if (filters.track !== 'all' && student.programTrack !== filters.track) return false;
      if (filters.subject !== 'all' && student.subject !== filters.subject) return false;
      if (filters.cohort !== 'all' && student.cohort !== filters.cohort) return false;
      if (filters.untouchedOnly && student.lastContactDate === todayIso) return false;
      if (filters.homeworkPendingOnly && !student.homeworkPending) return false;
      if (
        filters.renewalStatus !== 'all' &&
        student.renewalStatus !== filters.renewalStatus
      ) {
        return false;
      }
      if (kw) {
        const hay = [
          student.nickname,
          student.maskedId,
          student.parentTitle,
          student.cohort,
          student.currentUnit,
          student.stuckDetail,
          ...risk.reasons,
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(kw)) return false;
      }
      return true;
    });
  }, [evaluated, filters, todayIso]);

  const defaultRemindScript = useMemo(
    () =>
      data.scripts.find((s) => s.category === '催课催作业') ??
      data.scripts[0] ??
      null,
    [data.scripts],
  );

  const buildQuickCopyText = (item: EvaluatedStudent) => {
    const { student } = item;
    const picked =
      student.refundRisk
        ? data.scripts.find((s) => s.category === '异议退费安抚')
        : student.renewalStatus === '待沟通' || student.renewalStatus === '高意向'
          ? data.scripts.find((s) => s.category === '续费促单')
          : defaultRemindScript;
    if (!picked) {
      return `${student.parentTitle}您好，同步一下${student.nickname}本周学习进度~`;
    }
    return renderScriptTemplate(
      picked.content,
      buildStudentVariables(student, data.mentorName),
    ).rendered;
  };

  const handleSaveRules = (e: React.FormEvent) => {
    e.preventDefault();
    updateTierRules(draftRules);
    setRulesOpen(false);
    toast.success('分层预警规则已更新，全体学员已重新分层');
  };

  const handleAddStudent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStu.nickname.trim()) {
      toast.error('请输入学员昵称');
      return;
    }
    addStudent({
      maskedId:
        newStu.maskedId.trim() || `NJ-${String(Math.floor(1000 + Math.random() * 9000))}`,
      nickname: newStu.nickname.trim(),
      parentTitle: newStu.parentTitle.trim() || `${newStu.nickname.trim()}家长`,
      parentStyleTags: [],
      programTrack: newStu.programTrack,
      subject: newStu.subject,
      cohort: newStu.cohort.trim() || '未分班',
      currentUnit: newStu.currentUnit.trim() || '待同步单元',
      completionRate: 100,
      remainingLessons: Number(newStu.remainingLessons) || 0,
      daysUntilExpiry:
        newStu.programTrack === '正价班' ? Number(newStu.daysUntilExpiry) || 30 : null,
      campDay: newStu.programTrack === '体验营' ? data.campCurrentDay : null,
      daysInactive: 0,
      homeworkPending: false,
      levelStuck: false,
      stuckDetail: '',
      highlightDetail: '',
      refundRisk: false,
      renewalStatus: '未到期',
      nextFollowUpDate: null,
      lastContactDate: null,
      lastFeedbackDate: null,
      manualTierOverride: null,
      snoozeUntil: null,
      archived: false,
      notes: '',
    });
    setAddOpen(false);
    setNewStu((prev) => ({ ...prev, maskedId: '', nickname: '', parentTitle: '' }));
    toast.success('已新增脱敏学员档案');
  };

  const tierTabs: Array<{
    key: RiskTier | 'all';
    label: string;
    count: number;
    dotColor?: string;
  }> = [
    { key: 'all', label: '全部学员', count: summary.total },
    { key: 'red', label: '红灯·必跟', count: summary.red, dotColor: 'var(--risk-red-dot)' },
    {
      key: 'yellow',
      label: '黄灯·待处理',
      count: summary.yellow,
      dotColor: 'var(--risk-yellow-dot)',
    },
    {
      key: 'green',
      label: '绿灯·常规',
      count: summary.green,
      dotColor: 'var(--risk-green-dot)',
    },
    {
      key: 'gray',
      label: '灰灯·归档',
      count: summary.gray,
      dotColor: 'var(--risk-gray-dot)',
    },
  ];

  const hasActiveFilter =
    filters.tier !== 'all' ||
    filters.track !== 'all' ||
    filters.subject !== 'all' ||
    filters.cohort !== 'all' ||
    filters.untouchedOnly ||
    filters.homeworkPendingOnly ||
    filters.renewalStatus !== 'all' ||
    filters.search.trim() !== '';

  return (
    <div className="flex h-full min-h-0 flex-col gap-4">
      {/* 顶部标题与操作 */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold text-[var(--text-primary)]">
            学员分层漏斗与名册
          </h1>
          <p className="text-xs text-[var(--text-secondary)]">
            自动按续费窗口、沉睡天数、作业与卡关分层排序；支持 600+ 学员流畅滚动与右侧抽屉秒记跟进
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Dialog.Root
            open={rulesOpen}
            onOpenChange={(open) => {
              setRulesOpen(open);
              if (open) setDraftRules(data.tierRules);
            }}
          >
            <Dialog.Trigger className="pressable inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover-surface">
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span>自定义分层规则</span>
            </Dialog.Trigger>
            <Dialog.Portal>
              <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/40" />
              <Dialog.Popup className="dialog-surface fixed left-1/2 top-1/2 z-50 w-[92vw] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-xl">
                <div className="flex items-center justify-between">
                  <Dialog.Title className="text-base font-semibold text-[var(--text-primary)]">
                    自定义南京组风险分层阈值
                  </Dialog.Title>
                  <Dialog.Close
                    aria-label="关闭弹窗"
                    className="cursor-pointer rounded-lg p-1 text-[var(--text-muted)] hover-surface"
                  >
                    <X className="h-4 w-4" />
                  </Dialog.Close>
                </div>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">
                  调整数值后，所有学员红/黄/绿灯与今日作战台队列会立即重算。
                </p>
                <form onSubmit={handleSaveRules} className="mt-4 space-y-3">
                  <label className="flex items-center justify-between gap-3 text-xs">
                    <span>正价班距到期 ≤ N 天触发红灯</span>
                    <input
                      type="number"
                      min={1}
                      max={60}
                      value={draftRules.renewalExpiryDaysThreshold}
                      onChange={(e) =>
                        setDraftRules((r) => ({
                          ...r,
                          renewalExpiryDaysThreshold: Number(e.target.value) || 1,
                        }))
                      }
                      className="tabular-nums w-20 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-right"
                    />
                  </label>
                  <label className="flex items-center justify-between gap-3 text-xs">
                    <span>正价班剩余课时 ≤ N 节触发红灯</span>
                    <input
                      type="number"
                      min={1}
                      max={20}
                      value={draftRules.remainingLessonsThreshold}
                      onChange={(e) =>
                        setDraftRules((r) => ({
                          ...r,
                          remainingLessonsThreshold: Number(e.target.value) || 1,
                        }))
                      }
                      className="tabular-nums w-20 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-right"
                    />
                  </label>
                  <label className="flex items-center justify-between gap-3 text-xs">
                    <span>连续未登录 ≥ N 天触发红灯</span>
                    <input
                      type="number"
                      min={1}
                      max={30}
                      value={draftRules.inactiveDaysThreshold}
                      onChange={(e) =>
                        setDraftRules((r) => ({
                          ...r,
                          inactiveDaysThreshold: Number(e.target.value) || 1,
                        }))
                      }
                      className="tabular-nums w-20 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-right"
                    />
                  </label>
                  <label className="flex items-center justify-between gap-3 text-xs">
                    <span>体验营第 N 天起未达标触发红灯</span>
                    <input
                      type="number"
                      min={1}
                      max={5}
                      value={draftRules.campCriticalDayThreshold}
                      onChange={(e) =>
                        setDraftRules((r) => ({
                          ...r,
                          campCriticalDayThreshold: Number(e.target.value) || 1,
                        }))
                      }
                      className="tabular-nums w-20 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-right"
                    />
                  </label>
                  <label className="flex items-center justify-between gap-3 text-xs">
                    <span>超 N 天未发学情反馈触发黄灯</span>
                    <input
                      type="number"
                      min={3}
                      max={60}
                      value={draftRules.feedbackOverdueDays}
                      onChange={(e) =>
                        setDraftRules((r) => ({
                          ...r,
                          feedbackOverdueDays: Number(e.target.value) || 7,
                        }))
                      }
                      className="tabular-nums w-20 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-right"
                    />
                  </label>

                  <div className="flex items-center justify-between pt-2">
                    <button
                      type="button"
                      onClick={() => setDraftRules({ ...DEFAULT_TIER_RULES })}
                      className="cursor-pointer text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    >
                      恢复默认阈值
                    </button>
                    <div className="flex gap-2">
                      <Dialog.Close className="pressable cursor-pointer rounded-lg border border-[var(--border-strong)] px-3 py-1.5 text-xs">
                        取消
                      </Dialog.Close>
                      <button
                        type="submit"
                        className="pressable cursor-pointer rounded-lg bg-[var(--accent-primary)] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[var(--accent-primary-hover)]"
                      >
                        应用规则
                      </button>
                    </div>
                  </div>
                </form>
              </Dialog.Popup>
            </Dialog.Portal>
          </Dialog.Root>

          <Dialog.Root open={addOpen} onOpenChange={setAddOpen}>
            <Dialog.Trigger className="pressable inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[var(--accent-primary)] px-3 py-1.5 text-xs font-medium text-white hover:bg-[var(--accent-primary-hover)]">
              <UserPlus className="h-3.5 w-3.5" />
              <span>新增学员</span>
            </Dialog.Trigger>
            <Dialog.Portal>
              <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/40" />
              <Dialog.Popup className="dialog-surface fixed left-1/2 top-1/2 z-50 w-[92vw] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-xl">
                <div className="flex items-center justify-between">
                  <Dialog.Title className="text-base font-semibold text-[var(--text-primary)]">
                    新增脱敏学员档案
                  </Dialog.Title>
                  <Dialog.Close
                    aria-label="关闭弹窗"
                    className="cursor-pointer rounded-lg p-1 text-[var(--text-muted)] hover-surface"
                  >
                    <X className="h-4 w-4" />
                  </Dialog.Close>
                </div>
                <form onSubmit={handleAddStudent} className="mt-4 space-y-3 text-xs">
                  <div className="grid grid-cols-2 gap-2.5">
                    <label className="block">
                      <span className="text-[var(--text-secondary)]">学员昵称 *</span>
                      <input
                        required
                        value={newStu.nickname}
                        onChange={(e) =>
                          setNewStu((s) => ({ ...s, nickname: e.target.value }))
                        }
                        placeholder="如：小核桃"
                        className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5"
                      />
                    </label>
                    <label className="block">
                      <span className="text-[var(--text-secondary)]">脱敏编号（非手机号）</span>
                      <input
                        value={newStu.maskedId}
                        onChange={(e) =>
                          setNewStu((s) => ({ ...s, maskedId: e.target.value }))
                        }
                        placeholder="留空自动生成 NJ-xxxx"
                        className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5"
                      />
                    </label>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <label className="block">
                      <span className="text-[var(--text-secondary)]">家长称呼</span>
                      <input
                        value={newStu.parentTitle}
                        onChange={(e) =>
                          setNewStu((s) => ({ ...s, parentTitle: e.target.value }))
                        }
                        placeholder="如：小核桃妈妈"
                        className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5"
                      />
                    </label>
                    <label className="block">
                      <span className="text-[var(--text-secondary)]">班级 / 营期</span>
                      <input
                        value={newStu.cohort}
                        onChange={(e) =>
                          setNewStu((s) => ({ ...s, cohort: e.target.value }))
                        }
                        className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5"
                      />
                    </label>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <label className="block">
                      <span className="text-[var(--text-secondary)]">班型</span>
                      <select
                        value={newStu.programTrack}
                        onChange={(e) =>
                          setNewStu((s) => ({
                            ...s,
                            programTrack: e.target.value as ProgramTrack,
                          }))
                        }
                        className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5"
                      >
                        <option value="正价班">正价班</option>
                        <option value="体验营">体验营</option>
                      </select>
                    </label>
                    <label className="block">
                      <span className="text-[var(--text-secondary)]">科目</span>
                      <select
                        value={newStu.subject}
                        onChange={(e) =>
                          setNewStu((s) => ({ ...s, subject: e.target.value as Subject }))
                        }
                        className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5"
                      >
                        <option value="图形化">图形化</option>
                        <option value="Python">Python</option>
                        <option value="C++">C++</option>
                      </select>
                    </label>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <label className="block">
                      <span className="text-[var(--text-secondary)]">剩余课时</span>
                      <input
                        type="number"
                        min={0}
                        value={newStu.remainingLessons}
                        onChange={(e) =>
                          setNewStu((s) => ({
                            ...s,
                            remainingLessons: Number(e.target.value),
                          }))
                        }
                        className="tabular-nums mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5"
                      />
                    </label>
                    <label className="block">
                      <span className="text-[var(--text-secondary)]">当前单元</span>
                      <input
                        value={newStu.currentUnit}
                        onChange={(e) =>
                          setNewStu((s) => ({ ...s, currentUnit: e.target.value }))
                        }
                        className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5"
                      />
                    </label>
                  </div>
                  <div className="flex justify-end gap-2 pt-2">
                    <Dialog.Close className="pressable cursor-pointer rounded-lg border border-[var(--border-strong)] px-3 py-1.5">
                      取消
                    </Dialog.Close>
                    <button
                      type="submit"
                      className="pressable inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[var(--accent-primary)] px-3.5 py-1.5 font-medium text-white hover:bg-[var(--accent-primary-hover)]"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      确认添加
                    </button>
                  </div>
                </form>
              </Dialog.Popup>
            </Dialog.Portal>
          </Dialog.Root>
        </div>
      </div>

      {/* 四态灯级分流 Tab */}
      <div className="flex flex-wrap items-center gap-2">
        {tierTabs.map((tab) => {
          const active = filters.tier === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setStudentFilters({ tier: tab.key })}
              className={clsx(
                'pressable inline-flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium',
                active
                  ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)] text-[var(--accent-text)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover-surface',
              )}
            >
              {tab.dotColor && (
                <span
                  className="h-2 w-2 shrink-0 rounded-full"
                  style={{ backgroundColor: tab.dotColor }}
                  aria-hidden="true"
                />
              )}
              <span className="whitespace-nowrap">{tab.label}</span>
              <span className="tabular-nums rounded-full bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[11px] font-semibold text-[var(--text-primary)]">
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* 多维筛选条 */}
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
        <div className="relative min-w-[200px] flex-1">
          <Search
            className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={filters.search}
            onChange={(e) => setStudentFilters({ search: e.target.value })}
            placeholder="搜昵称 / 编号 / 家长 / 班级 / 卡点..."
            className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] py-1.5 pl-8 pr-3 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
          />
        </div>

        <select
          aria-label="筛选班型"
          value={filters.track}
          onChange={(e) =>
            setStudentFilters({ track: e.target.value as ProgramTrack | 'all' })
          }
          className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs"
        >
          <option value="all">全部班型</option>
          <option value="正价班">正价班</option>
          <option value="体验营">体验营</option>
        </select>

        <select
          aria-label="筛选科目"
          value={filters.subject}
          onChange={(e) =>
            setStudentFilters({ subject: e.target.value as Subject | 'all' })
          }
          className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs"
        >
          <option value="all">全部科目</option>
          <option value="图形化">图形化</option>
          <option value="Python">Python</option>
          <option value="C++">C++</option>
        </select>

        <select
          aria-label="筛选班级"
          value={filters.cohort}
          onChange={(e) => setStudentFilters({ cohort: e.target.value })}
          className="max-w-[180px] rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs"
        >
          <option value="all">全部班级/营期</option>
          {cohorts.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <select
          aria-label="筛选续费状态"
          value={filters.renewalStatus}
          onChange={(e) =>
            setStudentFilters({ renewalStatus: e.target.value as RenewalStatus | 'all' })
          }
          className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs"
        >
          <option value="all">全部意向</option>
          <option value="高意向">高意向</option>
          <option value="待沟通">待沟通</option>
          <option value="犹豫异议">犹豫异议</option>
          <option value="已续费">已续费</option>
          <option value="已转化">已转化</option>
        </select>

        <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2.5 py-1.5 text-xs select-none">
          <input
            type="checkbox"
            checked={filters.untouchedOnly}
            onChange={(e) => setStudentFilters({ untouchedOnly: e.target.checked })}
            className="accent-[var(--accent-primary)]"
          />
          <span className="whitespace-nowrap">仅今日未触达</span>
        </label>

        <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2.5 py-1.5 text-xs select-none">
          <input
            type="checkbox"
            checked={filters.homeworkPendingOnly}
            onChange={(e) => setStudentFilters({ homeworkPendingOnly: e.target.checked })}
            className="accent-[var(--accent-primary)]"
          />
          <span className="whitespace-nowrap">仅未交作业</span>
        </label>

        {hasActiveFilter && (
          <button
            type="button"
            onClick={resetStudentFilters}
            className="pressable inline-flex cursor-pointer items-center gap-1 rounded-lg px-2 py-1.5 text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)]"
          >
            <FilterX className="h-3.5 w-3.5" />
            <span>清空筛选</span>
          </button>
        )}
      </div>

      {/* 虚拟滚动学员名册 */}
      <div className="flex min-h-[420px] flex-1 flex-col overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-4 py-2 text-xs text-[var(--text-secondary)]">
          <span>
            当前匹配 <strong className="tabular-nums text-[var(--text-primary)]">{filtered.length}</strong>{' '}
            名学员（点击任意行展开右侧详情抽屉）
          </span>
          <span className="hidden sm:inline text-[11px] text-[var(--text-muted)]">
            按紧急度排序：红灯未触达 → 红灯已触达 → 黄灯 → 绿灯
          </span>
        </div>

        {filtered.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-2 p-10 text-center">
            <p className="text-sm font-medium text-[var(--text-primary)]">
              当前条件下没有匹配的学员
            </p>
            <p className="text-xs text-[var(--text-muted)]">
              可以清空筛选条件，或前往「数据与隐私」导入你的脱敏 Excel / CSV 名单。
            </p>
            {hasActiveFilter && (
              <button
                type="button"
                onClick={resetStudentFilters}
                className="pressable mt-2 cursor-pointer rounded-lg border border-[var(--border-strong)] px-3 py-1.5 text-xs font-medium hover-surface"
              >
                重置全部筛选
              </button>
            )}
          </div>
        ) : (
          <Virtuoso
            style={{ flex: 1, minHeight: 420 }}
            data={filtered}
            itemContent={(_index, item) => {
              const { student, risk } = item;
              const touchedToday = student.lastContactDate === todayIso;
              return (
                <div
                  onClick={() => openStudentDrawer(student.id)}
                  className="hover-surface flex cursor-pointer flex-wrap items-start justify-between gap-3 border-b border-[var(--border-subtle)] px-4 py-3 lg:flex-nowrap lg:items-center"
                >
                  {/* 左侧：学员信息与原因 */}
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <RiskBadge tier={risk.tier} compact />
                      <span
                        className="max-w-[220px] truncate text-sm font-semibold text-[var(--text-primary)]"
                        title={student.nickname}
                      >
                        <PrivacyText value={student.nickname} kind="student" />
                      </span>
                      <span className="shrink-0 rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--text-muted)]">
                        {student.maskedId}
                      </span>
                      <span className="shrink-0 whitespace-nowrap rounded border border-[var(--border-subtle)] px-1.5 py-0.5 text-[11px] text-[var(--text-secondary)]">
                        {student.programTrack} · {student.subject}
                      </span>
                      {touchedToday && (
                        <span className="inline-flex shrink-0 items-center gap-0.5 whitespace-nowrap rounded-full bg-[var(--risk-green-bg)] px-2 py-0.5 text-[11px] font-medium text-[var(--risk-green-text)]">
                          <Check className="h-3 w-3" />
                          今日已触达
                        </span>
                      )}
                      {risk.referralCandidate && (
                        <span className="inline-flex shrink-0 items-center gap-0.5 whitespace-nowrap rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[11px] font-medium text-[var(--accent-text)]">
                          <Sparkles className="h-3 w-3" />
                          可引导晒单
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--text-secondary)]">
                      <span className="max-w-[240px] truncate" title={student.cohort}>
                        {student.cohort}
                      </span>
                      <span className="max-w-[240px] truncate text-[var(--text-muted)]" title={student.currentUnit}>
                        {student.currentUnit || '未同步单元'}
                      </span>
                      <span className="tabular-nums whitespace-nowrap">
                        完课 {student.completionRate}% · 余 {student.remainingLessons} 节
                      </span>
                      <span className="tabular-nums whitespace-nowrap text-[var(--text-muted)]">
                        上次：{formatShortRelativeDate(student.lastContactDate, todayIso)}
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {risk.reasons.slice(0, 3).map((reason) => (
                        <span
                          key={reason}
                          className="max-w-full truncate rounded bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px] text-[var(--text-secondary)]"
                          title={reason}
                        >
                          {reason}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* 右侧：固定不收缩的高频行内操作 */}
                  <div className="flex shrink-0 items-center gap-1.5">
                    <CopyButton
                      text={buildQuickCopyText(item)}
                      label="复制话术"
                      copiedLabel="已复制"
                      toastMessage={`已复制 ${student.nickname} 的专属跟进话术`}
                    />
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        quickMarkTouched(
                          student.id,
                          '企微私聊',
                          `已完成当日企微触达（${risk.reasons[0] ?? '日常维护'}）`,
                        );
                        toast.success(`已标记 ${student.nickname} 今日已触达`);
                      }}
                      className="pressable inline-flex shrink-0 cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-primary)] hover-surface"
                    >
                      <Check className="h-3.5 w-3.5 text-[var(--risk-green-dot)]" />
                      <span>已跟进</span>
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        navigateToScriptsForStudent(student.id, '阶段学情反馈');
                      }}
                      title="为该学员生成学情评语"
                      aria-label={`为${student.nickname}生成学情评语`}
                      className="pressable shrink-0 cursor-pointer rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    >
                      <MessageSquareText className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            }}
          />
        )}
      </div>
    </div>
  );
}
