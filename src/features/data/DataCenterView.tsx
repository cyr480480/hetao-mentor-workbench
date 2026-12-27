import { useMemo, useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  CheckCircle2,
  Database,
  Download,
  FileSpreadsheet,
  RotateCcw,
  ShieldCheck,
  Trash2,
  Undo2,
  Upload,
} from 'lucide-react';
import { toast } from 'sonner';
import { daysBetween } from '@/domain/date-utils';
import {
  inferColumnMapping,
  parseCsvText,
  planImportMerge,
  type ParsedTableData,
} from '@/domain/import-pipeline';
import type { ImportTargetField } from '@/domain/types';
import { validateWorkbenchSnapshot } from '@/storage/repository';
import { useWorkbenchStore } from '@/store/useWorkbenchStore';

const FIELD_OPTIONS: Array<{ value: ImportTargetField; label: string }> = [
  { value: 'ignore', label: '忽略此列' },
  { value: 'maskedId', label: '脱敏学号 / 编号' },
  { value: 'phoneToMask', label: '手机号（自动脱敏为尾号）' },
  { value: 'nickname', label: '学员昵称 / 姓名' },
  { value: 'parentTitle', label: '家长称呼' },
  { value: 'programTrack', label: '班型（体验营/正价班）' },
  { value: 'subject', label: '科目（图形化/Python/C++）' },
  { value: 'cohort', label: '班级 / 营期' },
  { value: 'currentUnit', label: '当前单元' },
  { value: 'completionRate', label: '完课率（%）' },
  { value: 'remainingLessons', label: '剩余课时' },
  { value: 'daysUntilExpiry', label: '距到期天数' },
  { value: 'campDay', label: '体验营第几天' },
  { value: 'daysInactive', label: '连续未登录天数' },
  { value: 'homeworkPending', label: '是否未交作业' },
  { value: 'levelStuck', label: '是否关卡卡壳' },
  { value: 'stuckDetail', label: '卡点详情' },
  { value: 'highlightDetail', label: '亮点描述' },
  { value: 'refundRisk', label: '退费预警' },
  { value: 'renewalStatus', label: '续费 / 转化状态' },
];

const SAMPLE_CSV_TEMPLATE = [
  '学员编号,学员昵称,家长称呼,手机号,班型,科目,班级,当前单元,完课率,剩余课时,到期天数,未登录天数,未交作业,关卡卡壳,续费状态',
  'NJ-3812,宇航,宇航妈妈,13800001234,正价班,Python,南京Python进阶L2-3班,L2 第9课,75%,5,25,0,否,否,待沟通',
  'NJ-8801,新学员糖糖,糖糖妈妈,13900005678,体验营,图形化,12月寒假前体验营02期,Day2·迷宫闯关,80%,3,,0,是,否,高意向',
].join('\n');

export function DataCenterView() {
  const data = useWorkbenchStore((s) => s.data);
  const todayIso = useWorkbenchStore((s) => s.todayIso);
  const previousImportBackup = useWorkbenchStore((s) => s.previousImportBackup);
  const applyImportMerge = useWorkbenchStore((s) => s.applyImportMerge);
  const undoLastImport = useWorkbenchStore((s) => s.undoLastImport);
  const restoreFromSnapshot = useWorkbenchStore((s) => s.restoreFromSnapshot);
  const markBackupDone = useWorkbenchStore((s) => s.markBackupDone);
  const clearDemoData = useWorkbenchStore((s) => s.clearDemoData);
  const reloadDemoData = useWorkbenchStore((s) => s.reloadDemoData);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const snapshotInputRef = useRef<HTMLInputElement>(null);

  const [parsed, setParsed] = useState<ParsedTableData | null>(null);
  const [columnMap, setColumnMap] = useState<Record<string, ImportTargetField>>({});
  const [profileName, setProfileName] = useState('南京教务导出映射');
  const [pasteText, setPasteText] = useState('');
  const [confirmClear, setConfirmClear] = useState(false);

  const backupAgeDays = useMemo(() => {
    if (!data.lastBackupAt) return null;
    return daysBetween(data.lastBackupAt, todayIso);
  }, [data.lastBackupAt, todayIso]);

  const mergePreview = useMemo(() => {
    if (!parsed || parsed.rows.length === 0) return null;
    return planImportMerge(parsed.rows, columnMap, data.students);
  }, [parsed, columnMap, data.students]);

  const loadParsedTable = (table: ParsedTableData) => {
    if (table.headers.length === 0 || table.rows.length === 0) {
      toast.error('未解析到有效表格行，请检查首行是否为表头');
      return;
    }
    setParsed(table);
    setColumnMap(inferColumnMapping(table.headers));
    toast.success(`已本地解析 ${table.rows.length} 行数据，请核对字段映射后导入`);
  };

  const handleSpreadsheetFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      if (file.name.toLowerCase().endsWith('.csv') || file.name.toLowerCase().endsWith('.txt')) {
        const text = await file.text();
        loadParsedTable(parseCsvText(text));
        return;
      }

      const buf = await file.arrayBuffer();
      const workbook = XLSX.read(buf, { type: 'array' });
      const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
      const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(firstSheet, {
        defval: '',
      });
      if (rawRows.length === 0) {
        toast.error('工作表为空');
        return;
      }
      const headers = Object.keys(rawRows[0]);
      const rows = rawRows.map((r) => {
        const out: Record<string, string> = {};
        headers.forEach((h) => {
          out[h] = String(r[h] ?? '').trim();
        });
        return out;
      });
      loadParsedTable({ headers, rows });
    } catch {
      toast.error('解析表格失败，请确认是有效的 .xlsx / .xls / .csv 文件');
    }
  };

  const handleParsePaste = () => {
    if (!pasteText.trim()) {
      toast.error('请先粘贴从 Excel 或飞书表格复制的内容');
      return;
    }
    loadParsedTable(parseCsvText(pasteText));
  };

  const handleApplySavedProfile = (profileId: string) => {
    const prof = data.importProfiles.find((p) => p.id === profileId);
    if (!prof || !parsed) return;
    const nextMap: Record<string, ImportTargetField> = {};
    parsed.headers.forEach((h) => {
      nextMap[h] = prof.columnMap[h] ?? inferColumnMapping([h])[h] ?? 'ignore';
    });
    setColumnMap(nextMap);
    setProfileName(prof.name);
    toast.success(`已套用映射方案：${prof.name}`);
  };

  const handleConfirmImport = () => {
    if (!mergePreview) return;
    applyImportMerge(
      mergePreview.mergedStudents,
      profileName.trim() ? { name: profileName.trim(), columnMap } : undefined,
    );
    toast.success(
      `导入完成：新增 ${mergePreview.createdCount} 人，更新 ${mergePreview.updatedCount} 人` +
        (mergePreview.maskedPhoneCount > 0
          ? `（已自动脱敏 ${mergePreview.maskedPhoneCount} 处手机号）`
          : ''),
    );
    setParsed(null);
    setPasteText('');
  };

  const handleDownloadCsvTemplate = () => {
    const blob = new Blob(['\uFEFF' + SAMPLE_CSV_TEMPLATE], {
      type: 'text/csv;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `核桃课导脱敏导入模板_${todayIso}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportSnapshot = () => {
    const payload = JSON.stringify(
      { ...data, lastBackupAt: todayIso, updatedAt: new Date().toISOString() },
      null,
      2,
    );
    const blob = new Blob([payload], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `核桃课导工作台快照_${data.cityLabel}_${todayIso}.json`;
    a.click();
    URL.revokeObjectURL(url);
    markBackupDone();
    toast.success('本地全量 JSON 快照已导出');
  };

  const handleRestoreSnapshot = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const parsedJson = JSON.parse(text);
      const checked = validateWorkbenchSnapshot(parsedJson);
      if (!checked.valid || !checked.data) {
        toast.error(checked.error || '快照文件校验失败');
        return;
      }
      restoreFromSnapshot(checked.data);
      toast.success(`快照恢复成功，已还原 ${checked.data.students.length} 名学员档案`);
    } catch {
      toast.error('快照文件损坏或不是有效的 JSON');
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-lg font-semibold text-[var(--text-primary)]">
          数据导入、隐私保护与本地快照中心
        </h1>
        <p className="text-xs text-[var(--text-secondary)]">
          全部解析与存储 100% 在本机浏览器内存与 IndexedDB 完成，零云端上传、零外挂、自动脱敏手机号
        </p>
      </div>

      {/* 合规与隐私声明卡片 */}
      <section className="grid grid-cols-1 gap-3 md:grid-cols-3">
        <div className="rounded-xl border border-[var(--risk-green-border)] bg-[var(--risk-green-bg)] p-3.5 text-xs">
          <div className="flex items-center gap-1.5 font-semibold text-[var(--risk-green-text)]">
            <ShieldCheck className="h-4 w-4" />
            <span>纯本地离线存储</span>
          </div>
          <p className="mt-1 text-[var(--risk-green-text)]/90">
            所有学员、跟进与话术仅存于本机浏览器 IndexedDB，绝不发往任何外部或海外服务器。
          </p>
        </div>
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 text-xs">
          <div className="flex items-center gap-1.5 font-semibold text-[var(--text-primary)]">
            <FileSpreadsheet className="h-4 w-4 text-[var(--accent-primary)]" />
            <span>增量合并 + 自动脱敏</span>
          </div>
          <p className="mt-1 text-[var(--text-secondary)]">
            导入表格自动识别并截取手机号尾号；匹配老学员时绝不覆盖手写笔记、偏好标签和跟进日志。
          </p>
        </div>
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 text-xs">
          <div className="flex items-center gap-1.5 font-semibold text-[var(--text-primary)]">
            <Database className="h-4 w-4 text-[#2563eb]" />
            <span>本地快照防丢保障</span>
          </div>
          <p className="mt-1 text-[var(--text-secondary)]">
            上次备份：
            <strong className="tabular-nums text-[var(--text-primary)]">
              {data.lastBackupAt ?? '尚未备份'}
            </strong>
            {backupAgeDays !== null && backupAgeDays >= 7 && (
              <span className="ml-1 text-[var(--risk-yellow-text)]">（已超 7 天，建议备份）</span>
            )}
          </p>
        </div>
      </section>

      {/* 万能表格导入区 */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold">
              1. Excel / CSV 智能映射导入（或从飞书直接复制粘贴）
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              支持 `.xlsx` / `.xls` / `.csv` 本地解析，导入错了支持一键撤销回滚
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadCsvTemplate}
              className="pressable inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border-strong)] px-3 py-1.5 text-xs font-medium hover-surface"
            >
              <Download className="h-3.5 w-3.5" />
              <span>下载示例 CSV</span>
            </button>
            {previousImportBackup && (
              <button
                type="button"
                onClick={() => {
                  if (undoLastImport()) {
                    toast.success('已撤销上次表格导入，还原到导入前名单');
                  }
                }}
                className="pressable inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--risk-yellow-border)] bg-[var(--risk-yellow-bg)] px-3 py-1.5 text-xs font-medium text-[var(--risk-yellow-text)]"
              >
                <Undo2 className="h-3.5 w-3.5" />
                <span>撤销上次导入</span>
              </button>
            )}
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls,.csv,.txt"
              onChange={handleSpreadsheetFile}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="pressable inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[var(--accent-primary)] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[var(--accent-primary-hover)]"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>选择本地表格文件</span>
            </button>
          </div>
        </div>

        {/* 快速粘贴导入框 */}
        <div className="mt-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-[var(--text-secondary)]">
              或者直接粘贴 Excel / 飞书多维表格内容（含表头，逗号或制表符分隔）：
            </span>
            <button
              type="button"
              onClick={() => setPasteText(SAMPLE_CSV_TEMPLATE)}
              className="cursor-pointer text-[11px] font-medium text-[var(--accent-text)] hover:underline"
            >
              填入 2 行演示数据试试
            </button>
          </div>
          <textarea
            value={pasteText}
            onChange={(e) => setPasteText(e.target.value)}
            rows={3}
            placeholder="从 Excel / 飞书表格 Ctrl+C 复制含表头的行，直接 Ctrl+V 粘到这里..."
            className="mt-2 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] p-2.5 font-mono text-xs"
          />
          <div className="mt-2 flex justify-end">
            <button
              type="button"
              onClick={handleParsePaste}
              className="pressable cursor-pointer rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium hover-surface"
            >
              解析粘贴内容
            </button>
          </div>
        </div>

        {/* 字段映射与导入预览 */}
        {parsed && mergePreview && (
          <div className="mt-4 space-y-3 rounded-xl border border-[var(--accent-primary)]/40 bg-[var(--accent-soft)]/20 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs">
                <strong className="text-sm text-[var(--text-primary)]">
                  导入预检结果：
                </strong>
                新增 <strong className="tabular-nums">{mergePreview.createdCount}</strong> 人 ·
                增量更新 <strong className="tabular-nums">{mergePreview.updatedCount}</strong> 人 ·
                跳过 <strong className="tabular-nums">{mergePreview.skippedCount}</strong> 行 ·
                自动脱敏手机号{' '}
                <strong className="tabular-nums text-[var(--risk-green-text)]">
                  {mergePreview.maskedPhoneCount}
                </strong>{' '}
                处
              </div>

              {data.importProfiles.length > 0 && (
                <select
                  aria-label="套用已保存映射模板"
                  defaultValue=""
                  onChange={(e) => {
                    if (e.target.value) handleApplySavedProfile(e.target.value);
                  }}
                  className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs"
                >
                  <option value="">套用已保存映射方案...</option>
                  {data.importProfiles.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {parsed.headers.map((header) => (
                <label
                  key={header}
                  className="flex items-center justify-between gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs"
                >
                  <span className="truncate font-medium text-[var(--text-primary)]" title={header}>
                    {header}
                  </span>
                  <select
                    value={columnMap[header] ?? 'ignore'}
                    onChange={(e) =>
                      setColumnMap((m) => ({
                        ...m,
                        [header]: e.target.value as ImportTargetField,
                      }))
                    }
                    className="w-36 shrink-0 rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] px-1.5 py-1 text-[11px]"
                  >
                    {FIELD_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <label className="inline-flex items-center gap-2 text-xs">
                <span className="text-[var(--text-secondary)]">保存为映射方案：</span>
                <input
                  value={profileName}
                  onChange={(e) => setProfileName(e.target.value)}
                  className="w-44 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs"
                />
              </label>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setParsed(null)}
                  className="pressable cursor-pointer rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs"
                >
                  取消
                </button>
                <button
                  type="button"
                  onClick={handleConfirmImport}
                  className="pressable inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[var(--accent-primary)] px-4 py-1.5 text-xs font-medium text-white hover:bg-[var(--accent-primary-hover)]"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>确认脱敏并增量导入</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* 快照备份 & 演示数据管理 */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
          <h2 className="text-sm font-semibold">2. 本地全量 JSON 快照（换电脑 / 防清缓存）</h2>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            打包当前全部学员档案、跟进记录、自定义 SOP、话术与报错卡为单个 JSON 文件，建议每周五下班导出一份存桌面。
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleExportSnapshot}
              className="pressable inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[var(--accent-primary)] px-3.5 py-2 text-xs font-medium text-white hover:bg-[var(--accent-primary-hover)]"
            >
              <Download className="h-3.5 w-3.5" />
              <span>导出全量 JSON 快照</span>
            </button>

            <input
              ref={snapshotInputRef}
              type="file"
              accept=".json"
              onChange={handleRestoreSnapshot}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => snapshotInputRef.current?.click()}
              className="pressable inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-medium hover-surface"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>从 JSON 快照恢复</span>
            </button>
          </div>
        </section>

        <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
          <h2 className="text-sm font-semibold">3. 演示数据与正式启用切换</h2>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            体验完内置的 36 名南京演示学员后，可一键清空演示学员与日志（保留所有话术、SOP 和报错库），开始录入你的真实脱敏名单。
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            {!confirmClear ? (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="pressable inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--risk-red-border)] bg-[var(--risk-red-bg)] px-3.5 py-2 text-xs font-medium text-[var(--risk-red-text)]"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>清空学员与日志，准备正式使用</span>
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <span className="text-xs font-medium text-[var(--risk-red-text)]">
                  确认清空当前 {data.students.length} 名学员？
                </span>
                <button
                  type="button"
                  onClick={() => {
                    clearDemoData();
                    setConfirmClear(false);
                    toast.success('已清空演示学员，话术与报错库已为你保留');
                  }}
                  className="pressable cursor-pointer rounded-lg bg-[var(--risk-red-dot)] px-3 py-1.5 text-xs font-medium text-white"
                >
                  确认清空
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="pressable cursor-pointer rounded-lg border border-[var(--border-strong)] px-2.5 py-1.5 text-xs"
                >
                  取消
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                reloadDemoData();
                toast.success('已重新装载 36 名南京仿真演示数据');
              }}
              className="pressable inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-medium hover-surface"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>恢复南京演示数据</span>
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
