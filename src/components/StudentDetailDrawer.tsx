import { useEffect, useMemo, useState } from 'react';
import clsx from 'clsx';
import {
  CalendarClock,
  CheckCircle2,
  MessageSquareText,
  Pin,
  Plus,
  ShieldAlert,
  Sparkles,
  Tag,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { CopyButton } from '@/components/CopyButton';
import { PrivacyText } from '@/components/PrivacyText';
import { RiskBadge } from '@/components/RiskBadge';
import { addDays, formatShortRelativeDate } from '@/domain/date-utils';
import { evaluateStudentRisk } from '@/domain/risk-engine';
import { buildStudentVariables, renderScriptTemplate } from '@/domain/template-engine';
import type {
  FollowUpActionType,
  ParentTemperature,
  RenewalStatus,
  RiskTier,
} from '@/domain/types';
import { useWorkbenchStore } from '@/store/useWorkbenchStore';

const ACTION_TYPES: FollowUpActionType[] = [
  '企微私聊',
  '电访',
  '作业点评',
  '学情反馈',
  '异议安抚',
  '群内互动',
];

const TEMPERATURES: ParentTemperature[] = ['高意向', '平稳', '犹豫', '退费风险'];

const RENEWAL_STATUSES: RenewalStatus[] = [
  '未到期',
  '待沟通',
  '高意向',
  '犹豫异议',
  '已续费',
  '已转化',
  '已放弃',
];

export function StudentDetailDrawer() {
  const selectedStudentId = useWorkbenchStore((s) => s.selectedStudentId);
  const closeStudentDrawer = useWorkbenchStore((s) => s.closeStudentDrawer);
  const data = useWorkbenchStore((s) => s.data);
  const todayIso = useWorkbenchStore((s) => s.todayIso);
  const addFollowUpLog = useWorkbenchStore((s) => s.addFollowUpLog);
  const updateStudent = useWorkbenchStore((s) => s.updateStudent);
  const navigateToScriptsForStudent = useWorkbenchStore(
    (s) => s.navigateToScriptsForStudent,
  );
  const incrementScriptUsage = useWorkbenchStore((s) => s.incrementScriptUsage);

  const student = useMemo(
    () => data.students.find((s) => s.id === selectedStudentId) ?? null,
    [data.students, selectedStudentId],
  );

  const risk = useMemo(
    () => (student ? evaluateStudentRisk(student, data.tierRules, todayIso) : null),
    [student, data.tierRules, todayIso],
  );

  const logs = useMemo(
    () =>
      student
        ? data.followUpLogs.filter((l) => l.studentId === student.id)
        : [],
    [data.followUpLogs, student],
  );

  const [actionType, setActionType] = useState<FollowUpActionType>('企微私聊');
  const [temperature, setTemperature] = useState<ParentTemperature>('平稳');
  const [summary, setSummary] = useState('');
  const [nextFollowUpDate, setNextFollowUpDate] = useState('');
  const [newTag, setNewTag] = useState('');
  const [localNotes, setLocalNotes] = useState('');
  const [selectedScriptId, setSelectedScriptId] = useState<string>('');

  useEffect(() => {
    if (!student) return;
    setLocalNotes(student.notes);
    setSummary('');
    setNextFollowUpDate(student.nextFollowUpDate ?? '');
    setTemperature(student.refundRisk ? '退费风险' : student.renewalStatus === '高意向' ? '高意向' : '平稳');

    // 根据学员当前风险智能预选最匹配话术
    const recommended =
      student.refundRisk
        ? data.scripts.find((s) => s.category === '异议退费安抚')
        : student.homeworkPending
          ? data.scripts.find((s) => s.category === '催课催作业')
          : student.renewalStatus === '待沟通' || student.renewalStatus === '高意向'
            ? data.scripts.find((s) => s.category === '续费促单')
            : data.scripts.find((s) => s.category === '阶段学情反馈');
    setSelectedScriptId(recommended?.id ?? data.scripts[0]?.id ?? '');
  }, [student, data.scripts]);

  useEffect(() => {
    if (!selectedStudentId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeStudentDrawer();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedStudentId, closeStudentDrawer]);

  const activeScript = useMemo(
    () => data.scripts.find((s) => s.id === selectedScriptId) ?? data.scripts[0] ?? null,
    [data.scripts, selectedScriptId],
  );

  const renderedScript = useMemo(() => {
    if (!activeScript || !student) return '';
    return renderScriptTemplate(
      activeScript.content,
      buildStudentVariables(student, data.mentorName),
    ).rendered;
  }, [activeScript, student, data.mentorName]);

  const handleSaveLog = (e: React.FormEvent) => {
    e.preventDefault();
    if (!student) return;
    if (!summary.trim()) {
      toast.error('请简单填写本次跟进摘要（哪怕一句话）');
      return;
    }
    addFollowUpLog({
      studentId: student.id,
      actionType,
      summary: summary.trim(),
      temperature,
      nextFollowUpDate: nextFollowUpDate || null,
    });
    setSummary('');
    toast.success(`已登记 ${student.nickname} 的跟进记录，并标记为今日已触达`);
  };

  const handleAddTag = () => {
    if (!student || !newTag.trim()) return;
    const tag = newTag.trim();
    if (student.parentStyleTags.includes(tag)) {
      setNewTag('');
      return;
    }
    updateStudent(student.id, {
      parentStyleTags: [...student.parentStyleTags, tag],
    });
    setNewTag('');
  };

  const handleRemoveTag = (tag: string) => {
    if (!student) return;
    updateStudent(student.id, {
      parentStyleTags: student.parentStyleTags.filter((t) => t !== tag),
    });
  };

  const handleManualTier = (tier: RiskTier | null) => {
    if (!student) return;
    updateStudent(student.id, { manualTierOverride: tier, snoozeUntil: null });
    toast.success(tier ? `已手动锁定灯级` : '已恢复自动规则分层');
  };

  const handleSnoozeTomorrow = () => {
    if (!student) return;
    const target = addDays(todayIso, 1);
    updateStudent(student.id, { snoozeUntil: target, manualTierOverride: null });
    toast.success(`已暂缓跟进至明日（${target}）`);
  };

  const isOpen = Boolean(student && risk);

  return (
    <>
      <div
        data-state={isOpen ? 'open' : 'closed'}
        onClick={closeStudentDrawer}
        className="drawer-backdrop fixed inset-0 z-40 bg-black/35"
        aria-hidden={!isOpen}
      />

      <aside
        role="dialog"
        aria-modal="true"
        aria-label="学员详情与跟进抽屉"
        data-state={isOpen ? 'open' : 'closed'}
        className="drawer-panel fixed inset-y-0 right-0 z-50 flex w-full max-w-[540px] flex-col border-l border-[var(--border-subtle)] bg-[var(--bg-surface)]"
        style={{ boxShadow: 'var(--shadow-drawer)' }}
      >
        {student && risk ? (
          <>
            {/* 头部：固定不随滚动消失 */}
            <div className="flex items-start justify-between gap-3 border-b border-[var(--border-subtle)] px-5 py-4">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="truncate text-lg font-semibold text-[var(--text-primary)]">
                    <PrivacyText value={student.nickname} kind="student" />
                  </h2>
                  <span className="shrink-0 rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 font-mono text-xs text-[var(--text-muted)]">
                    {student.maskedId}
                  </span>
                  <RiskBadge tier={risk.tier} />
                </div>
                <p className="mt-1 break-words text-xs text-[var(--text-secondary)]">
                  <PrivacyText value={student.parentTitle} kind="parent" /> ·{' '}
                  {student.programTrack} · {student.subject} · {student.cohort}
                </p>
              </div>
              <button
                type="button"
                onClick={closeStudentDrawer}
                aria-label="关闭抽屉"
                className="pressable shrink-0 cursor-pointer rounded-lg p-1.5 text-[var(--text-muted)] hover-surface"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* 内容滚动区 */}
            <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
              {/* 触发原因与关键指标 */}
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3.5">
                <div className="flex flex-wrap gap-1.5">
                  {risk.reasons.map((reason) => (
                    <span
                      key={reason}
                      className="inline-flex max-w-full items-center rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-0.5 text-xs text-[var(--text-primary)] break-words"
                      style={{ overflowWrap: 'anywhere' }}
                    >
                      {reason}
                    </span>
                  ))}
                </div>

                <div className="mt-3 grid grid-cols-4 gap-2 text-center">
                  <div className="rounded-lg bg-[var(--bg-surface)] px-2 py-2">
                    <div className="text-[11px] text-[var(--text-muted)]">完课率</div>
                    <div className="tabular-nums text-sm font-semibold">
                      {student.completionRate}%
                    </div>
                  </div>
                  <div className="rounded-lg bg-[var(--bg-surface)] px-2 py-2">
                    <div className="text-[11px] text-[var(--text-muted)]">剩余课时</div>
                    <div className="tabular-nums text-sm font-semibold">
                      {student.remainingLessons} 节
                    </div>
                  </div>
                  <div className="rounded-lg bg-[var(--bg-surface)] px-2 py-2">
                    <div className="text-[11px] text-[var(--text-muted)]">
                      {student.programTrack === '体验营' ? '营期进度' : '距到期'}
                    </div>
                    <div className="tabular-nums text-sm font-semibold">
                      {student.programTrack === '体验营'
                        ? `Day${student.campDay ?? 1}`
                        : student.daysUntilExpiry !== null
                          ? `${student.daysUntilExpiry} 天`
                          : '—'}
                    </div>
                  </div>
                  <div className="rounded-lg bg-[var(--bg-surface)] px-2 py-2">
                    <div className="text-[11px] text-[var(--text-muted)]">上次触达</div>
                    <div className="tabular-nums text-sm font-semibold">
                      {formatShortRelativeDate(student.lastContactDate, todayIso)}
                    </div>
                  </div>
                </div>

                <div className="mt-2.5 text-xs text-[var(--text-secondary)] break-words" style={{ overflowWrap: 'anywhere' }}>
                  <span className="font-medium text-[var(--text-primary)]">当前单元：</span>
                  {student.currentUnit || '暂未记录'}
                </div>
                {student.stuckDetail && (
                  <div
                    className="mt-1.5 rounded-lg border border-[var(--risk-yellow-border)] bg-[var(--risk-yellow-bg)] px-2.5 py-1.5 text-xs text-[var(--risk-yellow-text)]"
                    style={{ overflowWrap: 'anywhere' }}
                  >
                    <strong>卡点详情：</strong>
                    {student.stuckDetail}
                  </div>
                )}
              </div>

              {/* 快捷状态调控 */}
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[var(--text-secondary)]">
                    学情与续费状态微调
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        updateStudent(student.id, { homeworkPending: !student.homeworkPending })
                      }
                      className={clsx(
                        'pressable cursor-pointer rounded-md border px-2 py-1 text-xs font-medium',
                        student.homeworkPending
                          ? 'border-[var(--risk-yellow-border)] bg-[var(--risk-yellow-bg)] text-[var(--risk-yellow-text)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]',
                      )}
                    >
                      {student.homeworkPending ? '作业待交（点此消警）' : '作业已交'}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateStudent(student.id, { levelStuck: !student.levelStuck })
                      }
                      className={clsx(
                        'pressable cursor-pointer rounded-md border px-2 py-1 text-xs font-medium',
                        student.levelStuck
                          ? 'border-[var(--risk-yellow-border)] bg-[var(--risk-yellow-bg)] text-[var(--risk-yellow-text)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]',
                      )}
                    >
                      {student.levelStuck ? '关卡卡壳中' : '闯关正常'}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateStudent(student.id, { refundRisk: !student.refundRisk })
                      }
                      className={clsx(
                        'pressable inline-flex cursor-pointer items-center gap-1 rounded-md border px-2 py-1 text-xs font-medium',
                        student.refundRisk
                          ? 'border-[var(--risk-red-border)] bg-[var(--risk-red-bg)] text-[var(--risk-red-text)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]',
                      )}
                    >
                      <ShieldAlert className="h-3 w-3" />
                      {student.refundRisk ? '退费预警中' : '无退费预警'}
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <label className="block">
                    <span className="text-[11px] text-[var(--text-muted)]">续费 / 转化状态</span>
                    <select
                      value={student.renewalStatus}
                      onChange={(e) =>
                        updateStudent(student.id, {
                          renewalStatus: e.target.value as RenewalStatus,
                        })
                      }
                      className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
                    >
                      {RENEWAL_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </label>

                  <div>
                    <span className="text-[11px] text-[var(--text-muted)]">灯级手动干预</span>
                    <div className="mt-1 flex gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          handleManualTier(student.manualTierOverride === 'red' ? null : 'red')
                        }
                        className={clsx(
                          'pressable inline-flex flex-1 cursor-pointer items-center justify-center gap-1 rounded-lg border px-2 py-1.5 text-xs',
                          student.manualTierOverride === 'red'
                            ? 'border-[var(--risk-red-border)] bg-[var(--risk-red-bg)] text-[var(--risk-red-text)]'
                            : 'border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-secondary)]',
                        )}
                      >
                        <Pin className="h-3 w-3" />
                        {student.manualTierOverride === 'red' ? '取消置顶' : '置顶红灯'}
                      </button>
                      <button
                        type="button"
                        onClick={handleSnoozeTomorrow}
                        className="pressable inline-flex flex-1 cursor-pointer items-center justify-center gap-1 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2 py-1.5 text-xs text-[var(--text-secondary)] hover-surface"
                      >
                        <CalendarClock className="h-3 w-3" />
                        明日再跟
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* 3秒登记跟进 */}
              <form
                onSubmit={handleSaveLog}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5"
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold text-[var(--text-primary)]">
                    3 秒登记本次跟进（自动标为今日已触达）
                  </h3>
                  <span className="text-[11px] text-[var(--text-muted)]">归属 {todayIso}</span>
                </div>

                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {ACTION_TYPES.map((type) => (
                    <button
                      key={type}
                      type="button"
                      onClick={() => setActionType(type)}
                      className={clsx(
                        'pressable cursor-pointer rounded-md border px-2 py-1 text-xs',
                        actionType === type
                          ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)] font-medium text-[var(--accent-text)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]',
                      )}
                    >
                      {type}
                    </button>
                  ))}
                </div>

                <textarea
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  rows={2}
                  placeholder="记录沟通要点、家长顾虑或孩子进步（如：已电访讲解L2衔接，妈妈说周末确认续费）"
                  className="mt-2.5 w-full resize-none rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                />

                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      aria-label="家长意向温度"
                      value={temperature}
                      onChange={(e) => setTemperature(e.target.value as ParentTemperature)}
                      className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2 py-1.5 text-xs text-[var(--text-primary)]"
                    >
                      {TEMPERATURES.map((t) => (
                        <option key={t} value={t}>
                          意向：{t}
                        </option>
                      ))}
                    </select>
                    <label className="inline-flex items-center gap-1 text-xs text-[var(--text-muted)]">
                      <span>下次回访</span>
                      <input
                        type="date"
                        value={nextFollowUpDate}
                        onChange={(e) => setNextFollowUpDate(e.target.value)}
                        className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2 py-1 text-xs text-[var(--text-primary)]"
                      />
                    </label>
                  </div>

                  <button
                    type="submit"
                    className="pressable inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[var(--accent-primary)] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[var(--accent-primary-hover)]"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    保存跟进
                  </button>
                </div>
              </form>

              {/* 专属话术直通区 */}
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
                    <MessageSquareText className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                    <span>专属话术一键带入</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigateToScriptsForStudent(student.id)}
                    className="pressable inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-[var(--accent-text)] hover:underline"
                  >
                    <Sparkles className="h-3 w-3" />
                    去学情评语生成器
                  </button>
                </div>

                <div className="mt-2 flex items-center gap-2">
                  <select
                    aria-label="选择快捷话术模板"
                    value={activeScript?.id ?? ''}
                    onChange={(e) => setSelectedScriptId(e.target.value)}
                    className="min-w-0 flex-1 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
                  >
                    {data.scripts.map((scr) => (
                      <option key={scr.id} value={scr.id}>
                        [{scr.category}] {scr.title}
                      </option>
                    ))}
                  </select>
                  {activeScript && (
                    <CopyButton
                      text={renderedScript}
                      variant="primary"
                      label="复制话术"
                      onCopied={() => incrementScriptUsage(activeScript.id)}
                    />
                  )}
                </div>

                <pre
                  className="mt-2 whitespace-pre-wrap rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5 font-sans text-xs leading-relaxed text-[var(--text-secondary)]"
                  style={{ overflowWrap: 'anywhere' }}
                >
                  {renderedScript}
                </pre>
              </div>

              {/* 家长沟通偏好标签 & 本地备注 */}
              <div className="space-y-3">
                <div>
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-secondary)]">
                    <Tag className="h-3.5 w-3.5" />
                    <span>家长沟通偏好标签（导入表格绝不覆盖）</span>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {student.parentStyleTags.map((tag) => (
                      <span
                        key={tag}
                        className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2.5 py-0.5 text-xs text-[var(--text-primary)]"
                      >
                        <span>{tag}</span>
                        <button
                          type="button"
                          onClick={() => handleRemoveTag(tag)}
                          aria-label={`移除标签 ${tag}`}
                          className="cursor-pointer text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    ))}
                    <div className="inline-flex items-center gap-1">
                      <input
                        value={newTag}
                        onChange={(e) => setNewTag(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleAddTag();
                          }
                        }}
                        placeholder="添加偏好标签..."
                        className="w-28 rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-0.5 text-xs"
                      />
                      <button
                        type="button"
                        onClick={handleAddTag}
                        aria-label="新增标签"
                        className="pressable cursor-pointer rounded-full border border-[var(--border-strong)] p-1 text-[var(--text-secondary)] hover-surface"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[var(--text-secondary)]">
                      课导私人备忘（纯本地保存）
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        updateStudent(student.id, { notes: localNotes });
                        toast.success('本地备注已保存');
                      }}
                      className="pressable cursor-pointer text-xs font-medium text-[var(--accent-text)] hover:underline"
                    >
                      保存备注
                    </button>
                  </div>
                  <textarea
                    value={localNotes}
                    onChange={(e) => setLocalNotes(e.target.value)}
                    onBlur={() => {
                      if (localNotes !== student.notes) {
                        updateStudent(student.id, { notes: localNotes });
                      }
                    }}
                    rows={2}
                    placeholder="记录孩子性格、家庭决策人或续费切入点..."
                    className="mt-1.5 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-xs text-[var(--text-primary)]"
                  />
                </div>
              </div>

              {/* 历史跟进时间线 */}
              <div>
                <h3 className="text-xs font-semibold text-[var(--text-secondary)]">
                  历史跟进时间线（{logs.length} 条）
                </h3>
                {logs.length === 0 ? (
                  <p className="mt-2 rounded-lg border border-dashed border-[var(--border-subtle)] px-3 py-4 text-center text-xs text-[var(--text-muted)]">
                    暂无历史跟进记录，可在上方 3 秒登记第一条。
                  </p>
                ) : (
                  <ul className="mt-2 space-y-2">
                    {logs.map((log) => (
                      <li
                        key={log.id}
                        className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
                          <div className="flex items-center gap-1.5">
                            <span className="rounded bg-[var(--bg-surface)] px-1.5 py-0.5 font-medium text-[var(--text-primary)]">
                              {log.actionType}
                            </span>
                            <span>意向：{log.temperature}</span>
                          </div>
                          <span className="tabular-nums">{log.date}</span>
                        </div>
                        <p
                          className="mt-1.5 text-xs leading-relaxed text-[var(--text-primary)]"
                          style={{ overflowWrap: 'anywhere' }}
                        >
                          <PrivacyText value={log.summary} kind="note" />
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </>
        ) : null}
      </aside>
    </>
  );
}
