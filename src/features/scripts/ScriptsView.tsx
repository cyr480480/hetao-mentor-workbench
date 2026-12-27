import { useEffect, useMemo, useState } from 'react';
import { Dialog } from '@base-ui/react/dialog';
import clsx from 'clsx';
import {
  CheckCircle2,
  Pin,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { CopyButton } from '@/components/CopyButton';
import { PrivacyText } from '@/components/PrivacyText';
import {
  buildProgressFeedback,
  buildStudentVariables,
  FEEDBACK_HIGHLIGHT_PRESETS,
  FEEDBACK_IMPROVEMENT_PRESETS,
  renderScriptTemplate,
  type FeedbackTone,
} from '@/domain/template-engine';
import type { ScriptCategory } from '@/domain/types';
import { useWorkbenchStore } from '@/store/useWorkbenchStore';
import { copyTextToClipboard } from '@/utils/clipboard';

const CATEGORIES: Array<ScriptCategory | '全部'> = [
  '全部',
  '体验营破冰',
  '装机引导',
  '催课催作业',
  '作业夸奖点评',
  '阶段学情反馈',
  '续费促单',
  '异议退费安抚',
  '社群活动激活',
];

const TONES: FeedbackTone[] = ['温暖鼓励', '专业严谨', '简洁高效'];
const FOCUS_LEVELS = ['非常专注', '整体不错', '偶有分心需提醒'] as const;

export function ScriptsView() {
  const data = useWorkbenchStore((s) => s.data);
  const targetStudentId = useWorkbenchStore((s) => s.scriptTargetStudentId);
  const setTargetStudentId = useWorkbenchStore((s) => s.setScriptTargetStudentId);
  const initialCategory = useWorkbenchStore((s) => s.scriptInitialCategory);
  const setInitialCategory = useWorkbenchStore((s) => s.setScriptInitialCategory);
  const addScript = useWorkbenchStore((s) => s.addScript);
  const deleteScript = useWorkbenchStore((s) => s.deleteScript);
  const togglePinScript = useWorkbenchStore((s) => s.togglePinScript);
  const incrementScriptUsage = useWorkbenchStore((s) => s.incrementScriptUsage);
  const addFollowUpLog = useWorkbenchStore((s) => s.addFollowUpLog);

  const [tab, setTab] = useState<'library' | 'feedback'>('library');
  const [search, setSearch] = useState('');
  const [pinnedOnly, setPinnedOnly] = useState(false);

  // 临时覆盖变量（方便微调话术而不改动学员原数据）
  const [overrideHighlight, setOverrideHighlight] = useState('');
  const [overrideStuck, setOverrideStuck] = useState('');

  // 学情评语生成器状态
  const [focusLevel, setFocusLevel] =
    useState<(typeof FOCUS_LEVELS)[number]>('非常专注');
  const [tone, setTone] = useState<FeedbackTone>('温暖鼓励');
  const [selectedHighlights, setSelectedHighlights] = useState<string[]>([
    FEEDBACK_HIGHLIGHT_PRESETS[0],
  ]);
  const [selectedImprovements, setSelectedImprovements] = useState<string[]>([
    FEEDBACK_IMPROVEMENT_PRESETS[0],
  ]);
  const [customNote, setCustomNote] = useState('');
  const [variantIndex, setVariantIndex] = useState(0);

  // 新增话术弹窗
  const [addOpen, setAddOpen] = useState(false);
  const [newScript, setNewScript] = useState({
    title: '',
    category: '催课催作业' as ScriptCategory,
    tagsText: '南京自定义',
    content:
      '{{家长称呼}}您好！同步一下{{学员昵称}}在「{{当前单元}}」的表现：{{亮点}}。有需要随时微信找我～',
  });

  const activeStudents = useMemo(
    () => data.students.filter((s) => !s.archived),
    [data.students],
  );

  const boundStudent = useMemo(
    () =>
      activeStudents.find((s) => s.id === targetStudentId) ??
      activeStudents[0] ??
      null,
    [activeStudents, targetStudentId],
  );

  useEffect(() => {
    setOverrideHighlight(boundStudent?.highlightDetail ?? '');
    setOverrideStuck(boundStudent?.stuckDetail ?? '');
  }, [boundStudent]);

  const variables = useMemo(() => {
    const base = buildStudentVariables(boundStudent, data.mentorName);
    if (overrideHighlight.trim()) base['亮点'] = overrideHighlight.trim();
    if (overrideStuck.trim()) base['卡点'] = overrideStuck.trim();
    return base;
  }, [boundStudent, data.mentorName, overrideHighlight, overrideStuck]);

  const filteredScripts = useMemo(() => {
    const kw = search.trim().toLowerCase();
    return [...data.scripts]
      .filter((s) => {
        if (initialCategory !== '全部' && s.category !== initialCategory) return false;
        if (pinnedOnly && !s.pinned) return false;
        if (kw) {
          const hay = `${s.title} ${s.category} ${s.tags.join(' ')} ${s.content}`.toLowerCase();
          if (!hay.includes(kw)) return false;
        }
        return true;
      })
      .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.usageCount - a.usageCount);
  }, [data.scripts, initialCategory, pinnedOnly, search]);

  const feedbackText = useMemo(
    () =>
      buildProgressFeedback({
        student: boundStudent,
        focusLevel,
        highlights: selectedHighlights,
        improvements: selectedImprovements,
        tone,
        variantIndex,
        customNote,
      }),
    [
      boundStudent,
      focusLevel,
      selectedHighlights,
      selectedImprovements,
      tone,
      variantIndex,
      customNote,
    ],
  );

  const toggleItem = (list: string[], value: string, setter: (v: string[]) => void) => {
    if (list.includes(value)) {
      setter(list.filter((x) => x !== value));
    } else {
      setter([...list, value]);
    }
  };

  const handleCopyAndRecordFeedback = async () => {
    const ok = await copyTextToClipboard(feedbackText);
    if (!ok) {
      toast.error('复制失败，请手动复制文本');
      return;
    }
    if (boundStudent) {
      addFollowUpLog({
        studentId: boundStudent.id,
        actionType: '学情反馈',
        summary: `已发送「${tone}」风格阶段学情评语（${boundStudent.currentUnit}）`,
        temperature: '平稳',
        nextFollowUpDate: null,
      });
      toast.success(`已复制评语并自动登记 ${boundStudent.nickname} 的学情反馈记录`);
    } else {
      toast.success('已复制学情评语');
    }
  };

  const handleCreateScript = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newScript.title.trim() || !newScript.content.trim()) {
      toast.error('请填写话术标题和正文');
      return;
    }
    addScript({
      title: newScript.title.trim(),
      category: newScript.category,
      tags: newScript.tagsText
        .split(/[,，\s]+/)
        .map((t) => t.trim())
        .filter(Boolean),
      content: newScript.content.trim(),
      pinned: true,
    });
    setAddOpen(false);
    setNewScript((s) => ({ ...s, title: '' }));
    toast.success('已保存到个人话术库');
  };

  return (
    <div className="space-y-4">
      {/* 标题与模式切换 */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold text-[var(--text-primary)]">
            话术军火库 & 学情评语一键生成
          </h1>
          <p className="text-xs text-[var(--text-secondary)]">
            绑定任意学员自动填好昵称、单元、亮点与卡点，点一下复制直接粘进企微发送
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-0.5">
            <button
              type="button"
              onClick={() => setTab('library')}
              className={clsx(
                'pressable cursor-pointer rounded-lg px-3 py-1.5 text-xs font-medium',
                tab === 'library'
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-[var(--shadow-xs)]'
                  : 'text-[var(--text-secondary)]',
              )}
            >
              场景话术库（{data.scripts.length}）
            </button>
            <button
              type="button"
              onClick={() => setTab('feedback')}
              className={clsx(
                'pressable inline-flex cursor-pointer items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-medium',
                tab === 'feedback'
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-[var(--shadow-xs)]'
                  : 'text-[var(--text-secondary)]',
              )}
            >
              <Sparkles className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
              <span>学情评语拼装器</span>
            </button>
          </div>
        </div>
      </div>

      {/* 全局绑定学员条 */}
      <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5">
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
          <label className="block lg:col-span-4">
            <span className="text-[11px] font-medium text-[var(--text-muted)]">
              当前带入变量的目标学员
            </span>
            <select
              value={boundStudent?.id ?? ''}
              onChange={(e) => setTargetStudentId(e.target.value || null)}
              className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
            >
              {activeStudents.length === 0 ? (
                <option value="">暂无在读学员（使用通用称呼）</option>
              ) : (
                activeStudents.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.nickname}（{s.maskedId} · {s.programTrack} · {s.subject}）
                  </option>
                ))
              )}
            </select>
          </label>

          <label className="block lg:col-span-4">
            <span className="text-[11px] font-medium text-[var(--text-muted)]">
              临时微调 {`{{亮点}}`}
            </span>
            <input
              value={overrideHighlight}
              onChange={(e) => setOverrideHighlight(e.target.value)}
              placeholder="如：主动思考、作品加了创意彩蛋"
              className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs"
            />
          </label>

          <label className="block lg:col-span-4">
            <span className="text-[11px] font-medium text-[var(--text-muted)]">
              临时微调 {`{{卡点}}`}
            </span>
            <input
              value={overrideStuck}
              onChange={(e) => setOverrideStuck(e.target.value)}
              placeholder="如：嵌套循环缩进容易漏看"
              className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs"
            />
          </label>
        </div>

        {boundStudent && (
          <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[11px] text-[var(--text-muted)]">
            <span>
              已自动带入：<strong className="text-[var(--text-primary)]"><PrivacyText value={boundStudent.nickname} /></strong>（
              <PrivacyText value={boundStudent.parentTitle} kind="parent" />）
            </span>
            <span>· 单元：{boundStudent.currentUnit || '未填'}</span>
            <span className="tabular-nums">· 完课 {boundStudent.completionRate}%</span>
            <span className="tabular-nums">· 余 {boundStudent.remainingLessons} 课时</span>
          </div>
        )}
      </section>

      {tab === 'library' ? (
        <div className="space-y-3">
          {/* 分类与搜索 */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setInitialCategory(cat)}
                  className={clsx(
                    'pressable cursor-pointer rounded-full border px-2.5 py-1 text-xs font-medium',
                    initialCategory === cat
                      ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)] text-[var(--accent-text)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover-surface',
                  )}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <div className="relative w-48">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="搜话术关键词..."
                  className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] py-1.5 pl-8 pr-2.5 text-xs"
                />
              </div>

              <button
                type="button"
                onClick={() => setPinnedOnly((p) => !p)}
                className={clsx(
                  'pressable inline-flex cursor-pointer items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs',
                  pinnedOnly
                    ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)] text-[var(--accent-text)]'
                    : 'border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-secondary)]',
                )}
              >
                <Pin className="h-3.5 w-3.5" />
                <span>常用置顶</span>
              </button>

              <Dialog.Root open={addOpen} onOpenChange={setAddOpen}>
                <Dialog.Trigger className="pressable inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[var(--accent-primary)] px-3 py-1.5 text-xs font-medium text-white hover:bg-[var(--accent-primary-hover)]">
                  <Plus className="h-3.5 w-3.5" />
                  <span>新建话术</span>
                </Dialog.Trigger>
                <Dialog.Portal>
                  <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/40" />
                  <Dialog.Popup className="dialog-surface fixed left-1/2 top-1/2 z-50 w-[92vw] max-w-lg -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-xl">
                    <div className="flex items-center justify-between">
                      <Dialog.Title className="text-base font-semibold">
                        新建自定义话术模板
                      </Dialog.Title>
                      <Dialog.Close
                        aria-label="关闭弹窗"
                        className="cursor-pointer rounded-lg p-1 text-[var(--text-muted)] hover-surface"
                      >
                        <X className="h-4 w-4" />
                      </Dialog.Close>
                    </div>
                    <form onSubmit={handleCreateScript} className="mt-4 space-y-3 text-xs">
                      <div className="grid grid-cols-2 gap-2.5">
                        <label className="block">
                          <span className="text-[var(--text-secondary)]">话术标题 *</span>
                          <input
                            required
                            value={newScript.title}
                            onChange={(e) =>
                              setNewScript((s) => ({ ...s, title: e.target.value }))
                            }
                            placeholder="如：南京寒假班续报早鸟提醒"
                            className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5"
                          />
                        </label>
                        <label className="block">
                          <span className="text-[var(--text-secondary)]">场景分类</span>
                          <select
                            value={newScript.category}
                            onChange={(e) =>
                              setNewScript((s) => ({
                                ...s,
                                category: e.target.value as ScriptCategory,
                              }))
                            }
                            className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5"
                          >
                            {CATEGORIES.filter((c) => c !== '全部').map((c) => (
                              <option key={c} value={c}>
                                {c}
                              </option>
                            ))}
                          </select>
                        </label>
                      </div>
                      <label className="block">
                        <span className="text-[var(--text-secondary)]">
                          话术正文（可用变量：{`{{家长称呼}} {{学员昵称}} {{科目}} {{当前单元}} {{亮点}} {{卡点}} {{剩余课时}}`}）
                        </span>
                        <textarea
                          required
                          rows={5}
                          value={newScript.content}
                          onChange={(e) =>
                            setNewScript((s) => ({ ...s, content: e.target.value }))
                          }
                          className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 leading-relaxed"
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
                          保存模板
                        </button>
                      </div>
                    </form>
                  </Dialog.Popup>
                </Dialog.Portal>
              </Dialog.Root>
            </div>
          </div>

          {/* 话术卡片网格 */}
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
            {filteredScripts.map((tpl) => {
              const { rendered, missingVariables } = renderScriptTemplate(
                tpl.content,
                variables,
              );
              return (
                <article
                  key={tpl.id}
                  className="flex flex-col justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 shadow-[var(--shadow-xs)]"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="rounded bg-[var(--accent-soft)] px-2 py-0.5 text-[11px] font-medium text-[var(--accent-text)]">
                            {tpl.category}
                          </span>
                          {tpl.tags.map((t) => (
                            <span
                              key={t}
                              className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[11px] text-[var(--text-muted)]"
                            >
                              #{t}
                            </span>
                          ))}
                        </div>
                        <h3 className="mt-1.5 text-sm font-semibold text-[var(--text-primary)]">
                          {tpl.title}
                        </h3>
                      </div>

                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          onClick={() => togglePinScript(tpl.id)}
                          title={tpl.pinned ? '取消置顶' : '置顶常用'}
                          aria-label={tpl.pinned ? '取消置顶' : '置顶常用'}
                          className={clsx(
                            'pressable cursor-pointer rounded-lg p-1.5',
                            tpl.pinned
                              ? 'text-[var(--accent-primary)]'
                              : 'text-[var(--text-muted)] hover-surface',
                          )}
                        >
                          <Pin className="h-3.5 w-3.5" />
                        </button>
                        {tpl.isCustom && (
                          <button
                            type="button"
                            onClick={() => deleteScript(tpl.id)}
                            aria-label="删除自定义话术"
                            className="pressable cursor-pointer rounded-lg p-1.5 text-[var(--text-muted)] hover:text-[var(--risk-red-text)]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    <pre
                      className="mt-3 whitespace-pre-wrap rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3 font-sans text-xs leading-relaxed text-[var(--text-primary)]"
                      style={{ overflowWrap: 'anywhere' }}
                    >
                      {rendered}
                    </pre>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="text-[11px] text-[var(--text-muted)]">
                      <span className="tabular-nums">累计复制 {tpl.usageCount} 次</span>
                      {missingVariables.length > 0 && (
                        <span className="ml-2 text-[var(--risk-yellow-text)]">
                          待补充：{missingVariables.join('、')}
                        </span>
                      )}
                    </div>
                    <CopyButton
                      text={rendered}
                      variant="primary"
                      label="一键复制"
                      onCopied={() => incrementScriptUsage(tpl.id)}
                    />
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      ) : (
        /* 学情评语拼装器 */
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <section className="space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 lg:col-span-7">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <span className="text-xs font-semibold text-[var(--text-secondary)]">
                  1. 课堂专注度评价
                </span>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {FOCUS_LEVELS.map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => setFocusLevel(lvl)}
                      className={clsx(
                        'pressable cursor-pointer rounded-lg border px-2.5 py-1.5 text-xs',
                        focusLevel === lvl
                          ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)] font-medium text-[var(--accent-text)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]',
                      )}
                    >
                      {lvl}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="text-xs font-semibold text-[var(--text-secondary)]">
                  2. 老师表达风格
                </span>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {TONES.map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setTone(t)}
                      className={clsx(
                        'pressable cursor-pointer rounded-lg border px-2.5 py-1.5 text-xs',
                        tone === t
                          ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)] font-medium text-[var(--accent-text)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]',
                      )}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div>
              <span className="text-xs font-semibold text-[var(--text-secondary)]">
                3. 点选孩子近期亮点（可多选）
              </span>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {FEEDBACK_HIGHLIGHT_PRESETS.map((item) => {
                  const active = selectedHighlights.includes(item);
                  return (
                    <button
                      key={item}
                      type="button"
                      onClick={() =>
                        toggleItem(selectedHighlights, item, setSelectedHighlights)
                      }
                      className={clsx(
                        'pressable cursor-pointer rounded-lg border px-2.5 py-1.5 text-left text-xs',
                        active
                          ? 'border-[var(--risk-green-border)] bg-[var(--risk-green-bg)] font-medium text-[var(--risk-green-text)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]',
                      )}
                    >
                      {item}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <span className="text-xs font-semibold text-[var(--text-secondary)]">
                4. 点选下一步查漏补缺建议（可多选）
              </span>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {FEEDBACK_IMPROVEMENT_PRESETS.map((item) => {
                  const active = selectedImprovements.includes(item);
                  return (
                    <button
                      key={item}
                      type="button"
                      onClick={() =>
                        toggleItem(selectedImprovements, item, setSelectedImprovements)
                      }
                      className={clsx(
                        'pressable cursor-pointer rounded-lg border px-2.5 py-1.5 text-left text-xs',
                        active
                          ? 'border-[var(--risk-yellow-border)] bg-[var(--risk-yellow-bg)] font-medium text-[var(--risk-yellow-text)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]',
                      )}
                    >
                      {item}
                    </button>
                  );
                })}
              </div>
            </div>

            <label className="block">
              <span className="text-xs font-semibold text-[var(--text-secondary)]">
                5. 个性化补充一句（可选）
              </span>
              <input
                value={customNote}
                onChange={(e) => setCustomNote(e.target.value)}
                placeholder="如：这周做的太空飞船小游戏加了自己录的配音，超用心！"
                className="mt-1.5 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-xs"
              />
            </label>
          </section>

          <section className="flex flex-col justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 lg:col-span-5">
            <div>
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                  成品学情评语预览
                </h2>
                <button
                  type="button"
                  onClick={() => setVariantIndex((v) => v + 1)}
                  className="pressable inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[var(--border-strong)] px-2.5 py-1 text-xs text-[var(--text-secondary)] hover-surface"
                >
                  <RefreshCw className="h-3 w-3" />
                  <span>换个说法防重样</span>
                </button>
              </div>
              <pre
                className="mt-3 min-h-[220px] whitespace-pre-wrap rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3.5 font-sans text-xs leading-relaxed text-[var(--text-primary)]"
                style={{ overflowWrap: 'anywhere' }}
              >
                {feedbackText}
              </pre>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
              <CopyButton text={feedbackText} label="仅复制评语" size="md" />
              <button
                type="button"
                onClick={handleCopyAndRecordFeedback}
                className="pressable inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[var(--accent-primary)] px-4 py-2 text-sm font-medium text-white hover:bg-[var(--accent-primary-hover)]"
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>复制并登记学情反馈</span>
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
