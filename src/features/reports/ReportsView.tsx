import { useEffect, useMemo, useState } from 'react';
import { Dialog } from '@base-ui/react/dialog';
import clsx from 'clsx';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { FileText, Settings2, Target, TrendingUp, X } from 'lucide-react';
import { toast } from 'sonner';
import { CopyButton } from '@/components/CopyButton';
import { buildDailyReport, computeKpiSummary } from '@/domain/report-generator';
import type { KpiTargets } from '@/domain/types';
import { useWorkbenchStore } from '@/store/useWorkbenchStore';

const FUNNEL_COLORS = ['#64748b', '#d97706', '#2563eb', '#16a34a'];

export function ReportsView() {
  const data = useWorkbenchStore((s) => s.data);
  const todayIso = useWorkbenchStore((s) => s.todayIso);
  const updateKpiTargets = useWorkbenchStore((s) => s.updateKpiTargets);
  const updateMentorProfile = useWorkbenchStore((s) => s.updateMentorProfile);

  const [reportFormat, setReportFormat] = useState<'compact' | 'detailed'>('compact');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [draftTargets, setDraftTargets] = useState<KpiTargets>(data.kpiTargets);
  const [draftMentorName, setDraftMentorName] = useState(data.mentorName);
  const [draftCity, setDraftCity] = useState(data.cityLabel);

  const kpi = useMemo(() => computeKpiSummary(data, todayIso), [data, todayIso]);

  const generatedReport = useMemo(
    () => buildDailyReport(data, todayIso, reportFormat),
    [data, todayIso, reportFormat],
  );

  const [editableReport, setEditableReport] = useState(generatedReport);
  useEffect(() => {
    setEditableReport(generatedReport);
  }, [generatedReport]);

  const trendData = useMemo(() => {
    const history = data.dailyHistory.map((item) => ({
      ...item,
      label: item.date.slice(5),
    }));
    const hasToday = history.some((h) => h.date === todayIso);
    if (hasToday) {
      return history.map((h) =>
        h.date === todayIso
          ? {
              ...h,
              touchedCount: kpi.todayTouchedStudents,
              redResolvedCount: kpi.redTouchedToday,
              sopCompletionRate: kpi.todaySopRate,
            }
          : h,
      );
    }
    return [
      ...history.slice(-6),
      {
        date: todayIso,
        label: todayIso.slice(5),
        touchedCount: kpi.todayTouchedStudents,
        redResolvedCount: kpi.redTouchedToday,
        sopCompletionRate: kpi.todaySopRate,
      },
    ];
  }, [data.dailyHistory, todayIso, kpi]);

  const handleSaveTargets = (e: React.FormEvent) => {
    e.preventDefault();
    updateKpiTargets(draftTargets);
    updateMentorProfile(draftMentorName, draftCity);
    setSettingsOpen(false);
    toast.success('个人 KPI 目标与日报署名已更新');
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold text-[var(--text-primary)]">
            KPI 进度复盘与一键日报中心
          </h1>
          <p className="text-xs text-[var(--text-secondary)]">
            实时追踪续费/转化缺口、完课与作业指标；20:30 下班前一键拼装格式化飞书/群日报
          </p>
        </div>

        <Dialog.Root
          open={settingsOpen}
          onOpenChange={(open) => {
            setSettingsOpen(open);
            if (open) {
              setDraftTargets(data.kpiTargets);
              setDraftMentorName(data.mentorName);
              setDraftCity(data.cityLabel);
            }
          }}
        >
          <Dialog.Trigger className="pressable inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium hover-surface">
            <Settings2 className="h-3.5 w-3.5" />
            <span>调整本月目标 & 署名</span>
          </Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/40" />
            <Dialog.Popup className="dialog-surface fixed left-1/2 top-1/2 z-50 w-[92vw] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-xl">
              <div className="flex items-center justify-between">
                <Dialog.Title className="text-base font-semibold">
                  个人 KPI 目标与日报署名设置
                </Dialog.Title>
                <Dialog.Close
                  aria-label="关闭弹窗"
                  className="cursor-pointer rounded-lg p-1 text-[var(--text-muted)] hover-surface"
                >
                  <X className="h-4 w-4" />
                </Dialog.Close>
              </div>
              <form onSubmit={handleSaveTargets} className="mt-4 space-y-3 text-xs">
                <div className="grid grid-cols-2 gap-2.5">
                  <label className="block">
                    <span className="text-[var(--text-secondary)]">课导称呼（用于话术/日报）</span>
                    <input
                      value={draftMentorName}
                      onChange={(e) => setDraftMentorName(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5"
                    />
                  </label>
                  <label className="block">
                    <span className="text-[var(--text-secondary)]">所属职场城市</span>
                    <input
                      value={draftCity}
                      onChange={(e) => setDraftCity(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5"
                    />
                  </label>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <label className="block">
                    <span className="text-[var(--text-secondary)]">本月续费目标（单）</span>
                    <input
                      type="number"
                      min={1}
                      value={draftTargets.monthlyRenewalTarget}
                      onChange={(e) =>
                        setDraftTargets((t) => ({
                          ...t,
                          monthlyRenewalTarget: Number(e.target.value) || 1,
                        }))
                      }
                      className="tabular-nums mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5"
                    />
                  </label>
                  <label className="block">
                    <span className="text-[var(--text-secondary)]">本月体验营转化目标（单）</span>
                    <input
                      type="number"
                      min={1}
                      value={draftTargets.monthlyConversionTarget}
                      onChange={(e) =>
                        setDraftTargets((t) => ({
                          ...t,
                          monthlyConversionTarget: Number(e.target.value) || 1,
                        }))
                      }
                      className="tabular-nums mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5"
                    />
                  </label>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <label className="block">
                    <span className="text-[var(--text-secondary)]">完课率目标%</span>
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={draftTargets.completionRateTarget}
                      onChange={(e) =>
                        setDraftTargets((t) => ({
                          ...t,
                          completionRateTarget: Number(e.target.value) || 85,
                        }))
                      }
                      className="tabular-nums mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2 py-1.5"
                    />
                  </label>
                  <label className="block">
                    <span className="text-[var(--text-secondary)]">作业率目标%</span>
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={draftTargets.homeworkRateTarget}
                      onChange={(e) =>
                        setDraftTargets((t) => ({
                          ...t,
                          homeworkRateTarget: Number(e.target.value) || 85,
                        }))
                      }
                      className="tabular-nums mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2 py-1.5"
                    />
                  </label>
                  <label className="block">
                    <span className="text-[var(--text-secondary)]">日均触达目标</span>
                    <input
                      type="number"
                      min={1}
                      value={draftTargets.dailyTouchTarget}
                      onChange={(e) =>
                        setDraftTargets((t) => ({
                          ...t,
                          dailyTouchTarget: Number(e.target.value) || 20,
                        }))
                      }
                      className="tabular-nums mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2 py-1.5"
                    />
                  </label>
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <Dialog.Close className="pressable cursor-pointer rounded-lg border border-[var(--border-strong)] px-3 py-1.5">
                    取消
                  </Dialog.Close>
                  <button
                    type="submit"
                    className="pressable cursor-pointer rounded-lg bg-[var(--accent-primary)] px-3.5 py-1.5 font-medium text-white hover:bg-[var(--accent-primary-hover)]"
                  >
                    保存设置
                  </button>
                </div>
              </form>
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      </div>

      {/* 4 张核心 KPI 达标卡 */}
      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
          <div className="text-xs text-[var(--text-secondary)]">本月续费进度</div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="tabular-nums text-2xl font-bold">{kpi.renewalDone}</span>
            <span className="tabular-nums text-xs text-[var(--text-muted)]">
              / {kpi.renewalTarget} 单（缺口 {kpi.renewalGap}）
            </span>
          </div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[var(--bg-subtle)]">
            <div
              className="h-full rounded-full bg-[var(--risk-green-dot)]"
              style={{
                width: `${Math.min(100, Math.round((kpi.renewalDone / Math.max(1, kpi.renewalTarget)) * 100))}%`,
              }}
            />
          </div>
        </div>

        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
          <div className="text-xs text-[var(--text-secondary)]">体验营转化进度</div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="tabular-nums text-2xl font-bold">{kpi.conversionDone}</span>
            <span className="tabular-nums text-xs text-[var(--text-muted)]">
              / {kpi.conversionTarget} 单（缺口 {kpi.conversionGap}）
            </span>
          </div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[var(--bg-subtle)]">
            <div
              className="h-full rounded-full bg-[var(--accent-primary)]"
              style={{
                width: `${Math.min(100, Math.round((kpi.conversionDone / Math.max(1, kpi.conversionTarget)) * 100))}%`,
              }}
            />
          </div>
        </div>

        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
          <div className="text-xs text-[var(--text-secondary)]">在读平均完课率</div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="tabular-nums text-2xl font-bold">{kpi.avgCompletionRate}%</span>
            <span className="tabular-nums text-xs text-[var(--text-muted)]">
              目标 {data.kpiTargets.completionRateTarget}%（在读 {kpi.activeStudents} 人）
            </span>
          </div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[var(--bg-subtle)]">
            <div
              className="h-full rounded-full bg-[#2563eb]"
              style={{ width: `${kpi.avgCompletionRate}%` }}
            />
          </div>
        </div>

        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
          <div className="text-xs text-[var(--text-secondary)]">作业按时提交率</div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="tabular-nums text-2xl font-bold">
              {kpi.homeworkSubmittedRate}%
            </span>
            <span className="tabular-nums text-xs text-[var(--text-muted)]">
              目标 {data.kpiTargets.homeworkRateTarget}% · 今日触达 {kpi.todayTouchedStudents} 人
            </span>
          </div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[var(--bg-subtle)]">
            <div
              className="h-full rounded-full bg-[#0d9488]"
              style={{ width: `${kpi.homeworkSubmittedRate}%` }}
            />
          </div>
        </div>
      </section>

      {/* 双图表区 */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 lg:col-span-7">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <TrendingUp className="h-4 w-4 text-[var(--accent-primary)]" />
              <h2 className="text-sm font-semibold">近 7 日触达量与红灯处置趋势</h2>
            </div>
            <span className="text-[11px] text-[var(--text-muted)]">单位：人</span>
          </div>
          <div className="mt-3 h-[230px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={trendData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" />
                <XAxis
                  dataKey="label"
                  tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
                  axisLine={{ stroke: 'var(--border-subtle)' }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-strong)',
                    borderRadius: 10,
                    fontSize: 12,
                  }}
                />
                <Bar
                  dataKey="touchedCount"
                  name="当日触达人数"
                  fill="#d97706"
                  radius={[6, 6, 0, 0]}
                  barSize={20}
                />
                <Bar
                  dataKey="redResolvedCount"
                  name="红灯跟进人数"
                  fill="#dc2626"
                  radius={[6, 6, 0, 0]}
                  barSize={20}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 lg:col-span-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <Target className="h-4 w-4 text-[var(--risk-green-dot)]" />
              <h2 className="text-sm font-semibold">正价班续费窗口转化漏斗</h2>
            </div>
            <span className="text-[11px] text-[var(--text-muted)]">实时在读统计</span>
          </div>
          <div className="mt-3 h-[230px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={kpi.renewalFunnel}
                layout="vertical"
                margin={{ top: 8, right: 20, left: 12, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" horizontal={false} />
                <XAxis
                  type="number"
                  allowDecimals={false}
                  tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="stage"
                  width={84}
                  tick={{ fill: 'var(--text-secondary)', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-strong)',
                    borderRadius: 10,
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="count" name="学员人数" radius={[0, 6, 6, 0]} barSize={22}>
                  {kpi.renewalFunnel.map((entry, idx) => (
                    <Cell key={entry.stage} fill={FUNNEL_COLORS[idx % FUNNEL_COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* 一键日报生成区 */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <FileText className="h-4 w-4 text-[var(--accent-primary)]" />
            <div>
              <h2 className="text-sm font-semibold">今日工作日报一键生成（可二次微调）</h2>
              <p className="text-xs text-[var(--text-muted)]">
                自动汇总今日勾选 SOP、跟进日志、红灯清零数与明日优先名单
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-0.5">
              <button
                type="button"
                onClick={() => setReportFormat('compact')}
                className={clsx(
                  'pressable cursor-pointer rounded-lg px-2.5 py-1 text-xs font-medium',
                  reportFormat === 'compact'
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-[var(--shadow-xs)]'
                    : 'text-[var(--text-secondary)]',
                )}
              >
                企微/飞书简洁版
              </button>
              <button
                type="button"
                onClick={() => setReportFormat('detailed')}
                className={clsx(
                  'pressable cursor-pointer rounded-lg px-2.5 py-1 text-xs font-medium',
                  reportFormat === 'detailed'
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-[var(--shadow-xs)]'
                    : 'text-[var(--text-secondary)]',
                )}
              >
                个人复盘详细版
              </button>
            </div>

            <CopyButton
              text={editableReport}
              variant="primary"
              size="md"
              label="一键复制日报"
              toastMessage="日报已复制，可直接粘贴提交到飞书或工作群"
            />
          </div>
        </div>

        <textarea
          value={editableReport}
          onChange={(e) => setEditableReport(e.target.value)}
          rows={reportFormat === 'compact' ? 7 : 15}
          className="mt-3 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-subtle)] p-3.5 font-mono text-xs leading-relaxed text-[var(--text-primary)]"
        />
      </section>
    </div>
  );
}
