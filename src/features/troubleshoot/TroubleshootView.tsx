import { useMemo, useState } from 'react';
import { Dialog } from '@base-ui/react/dialog';
import clsx from 'clsx';
import { Bug, Plus, Search, Trash2, Wrench, X } from 'lucide-react';
import { toast } from 'sonner';
import { CopyButton } from '@/components/CopyButton';
import type { TroubleshootSubject } from '@/domain/types';
import { useWorkbenchStore } from '@/store/useWorkbenchStore';

const SUBJECT_TABS: Array<TroubleshootSubject | '全部'> = [
  '全部',
  'Python',
  '图形化',
  'C++',
  '客户端环境',
];

export function TroubleshootView() {
  const cards = useWorkbenchStore((s) => s.data.troubleshootCards);
  const addCard = useWorkbenchStore((s) => s.addTroubleshootCard);
  const deleteCard = useWorkbenchStore((s) => s.deleteTroubleshootCard);
  const incrementUsage = useWorkbenchStore((s) => s.incrementTroubleshootUsage);

  const [subject, setSubject] = useState<TroubleshootSubject | '全部'>('全部');
  const [search, setSearch] = useState('');
  const [addOpen, setAddOpen] = useState(false);

  const [draft, setDraft] = useState({
    subject: 'Python' as TroubleshootSubject,
    title: '',
    keywordsText: '',
    symptom: '',
    checklistText: '',
    parentReply: '',
  });

  const filtered = useMemo(() => {
    const kw = search.trim().toLowerCase();
    return [...cards]
      .filter((c) => {
        if (subject !== '全部' && c.subject !== subject) return false;
        if (kw) {
          const hay = [
            c.title,
            c.subject,
            c.symptom,
            c.parentReply,
            ...c.keywords,
            ...c.teacherChecklist,
          ]
            .join(' ')
            .toLowerCase();
          if (!hay.includes(kw)) return false;
        }
        return true;
      })
      .sort((a, b) => b.usageCount - a.usageCount);
  }, [cards, subject, search]);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.title.trim() || !draft.parentReply.trim()) {
      toast.error('请填写报错标题和大白话家长回复');
      return;
    }
    addCard({
      subject: draft.subject,
      title: draft.title.trim(),
      keywords: draft.keywordsText
        .split(/[,，\s]+/)
        .map((k) => k.trim())
        .filter(Boolean),
      symptom: draft.symptom.trim() || '高频晚高峰实操报错',
      teacherChecklist: draft.checklistText
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean),
      parentReply: draft.parentReply.trim(),
    });
    setAddOpen(false);
    setDraft({
      subject: 'Python',
      title: '',
      keywordsText: '',
      symptom: '',
      checklistText: '',
      parentReply: '',
    });
    toast.success('已沉淀到晚高峰报错速查库');
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold text-[var(--text-primary)]">
            晚高峰答疑 & 报错速查库
          </h1>
          <p className="text-xs text-[var(--text-secondary)]">
            17:30–20:30 放学答疑救命工具：输入报错关键词秒搜排查步骤 + 一键复制发给家长的大白话回复
          </p>
        </div>

        <Dialog.Root open={addOpen} onOpenChange={setAddOpen}>
          <Dialog.Trigger className="pressable inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[var(--accent-primary)] px-3 py-1.5 text-xs font-medium text-white hover:bg-[var(--accent-primary-hover)]">
            <Plus className="h-3.5 w-3.5" />
            <span>沉淀新报错卡</span>
          </Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/40" />
            <Dialog.Popup className="dialog-surface fixed left-1/2 top-1/2 z-50 w-[92vw] max-w-lg -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-xl">
              <div className="flex items-center justify-between">
                <Dialog.Title className="text-base font-semibold">
                  沉淀新的高频报错速查卡
                </Dialog.Title>
                <Dialog.Close
                  aria-label="关闭弹窗"
                  className="cursor-pointer rounded-lg p-1 text-[var(--text-muted)] hover-surface"
                >
                  <X className="h-4 w-4" />
                </Dialog.Close>
              </div>
              <form onSubmit={handleCreate} className="mt-4 space-y-3 text-xs">
                <div className="grid grid-cols-2 gap-2.5">
                  <label className="block">
                    <span className="text-[var(--text-secondary)]">所属科目 / 类型</span>
                    <select
                      value={draft.subject}
                      onChange={(e) =>
                        setDraft((d) => ({
                          ...d,
                          subject: e.target.value as TroubleshootSubject,
                        }))
                      }
                      className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5"
                    >
                      <option value="Python">Python</option>
                      <option value="图形化">图形化</option>
                      <option value="C++">C++</option>
                      <option value="客户端环境">客户端环境</option>
                    </select>
                  </label>
                  <label className="block">
                    <span className="text-[var(--text-secondary)]">检索关键词（空格分隔）</span>
                    <input
                      value={draft.keywordsText}
                      onChange={(e) =>
                        setDraft((d) => ({ ...d, keywordsText: e.target.value }))
                      }
                      placeholder="如：IndexError 列表 越界"
                      className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5"
                    />
                  </label>
                </div>
                <label className="block">
                  <span className="text-[var(--text-secondary)]">报错标题 *</span>
                  <input
                    required
                    value={draft.title}
                    onChange={(e) => setDraft((d) => ({ ...d, title: e.target.value }))}
                    placeholder="如：IndexError：列表下标超出范围"
                    className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5"
                  />
                </label>
                <label className="block">
                  <span className="text-[var(--text-secondary)]">老师排查步骤（每行一步）</span>
                  <textarea
                    rows={3}
                    value={draft.checklistText}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, checklistText: e.target.value }))
                    }
                    placeholder={'检查列表长度 len()\n提醒 Python 下标从 0 开始数'}
                    className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5"
                  />
                </label>
                <label className="block">
                  <span className="text-[var(--text-secondary)]">发给孩子/家长的大白话回复 *</span>
                  <textarea
                    required
                    rows={3}
                    value={draft.parentReply}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, parentReply: e.target.value }))
                    }
                    placeholder="家长您好！这个提示说明..."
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
                    保存卡片
                  </button>
                </div>
              </form>
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      </div>

      {/* 秒搜栏 + 科目过滤 */}
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
        <div className="relative min-w-[240px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="晚高峰秒搜：输入 IndentationError、缩进、广播、克隆、分号、白屏、找不到课..."
            className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] py-2 pl-9 pr-3 text-xs text-[var(--text-primary)]"
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {SUBJECT_TABS.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setSubject(s)}
              className={clsx(
                'pressable cursor-pointer rounded-full border px-3 py-1.5 text-xs font-medium',
                subject === s
                  ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)] text-[var(--accent-text)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]',
              )}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      {/* 速查卡片列表 */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-surface)] p-10 text-center text-xs text-[var(--text-muted)]">
          没有搜到匹配的报错卡片，点右上角「沉淀新报错卡」即可 10 秒录入。
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((card) => (
            <article
              key={card.id}
              className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 shadow-[var(--shadow-xs)]"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="inline-flex items-center gap-1 rounded bg-[var(--accent-soft)] px-2 py-0.5 text-[11px] font-medium text-[var(--accent-text)]">
                      <Bug className="h-3 w-3" />
                      {card.subject}
                    </span>
                    {card.keywords.slice(0, 5).map((kw) => (
                      <span
                        key={kw}
                        className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--text-muted)]"
                      >
                        {kw}
                      </span>
                    ))}
                  </div>
                  <h2 className="mt-1.5 text-sm font-semibold text-[var(--text-primary)]">
                    {card.title}
                  </h2>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <span className="tabular-nums text-[11px] text-[var(--text-muted)]">
                    已用 {card.usageCount} 次
                  </span>
                  {card.isCustom && (
                    <button
                      type="button"
                      onClick={() => deleteCard(card.id)}
                      aria-label="删除自定义报错卡"
                      className="pressable cursor-pointer rounded-lg p-1.5 text-[var(--text-muted)] hover:text-[var(--risk-red-text)]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {/* 双栏核心结构：老师排查点 + 家长大白话回复 */}
              <div className="mt-3 grid grid-cols-1 gap-3 lg:grid-cols-12">
                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3 lg:col-span-5">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
                    <Wrench className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
                    <span>老师快速定位核对</span>
                  </div>
                  <p className="mt-1.5 text-xs text-[var(--text-secondary)]">{card.symptom}</p>
                  {card.teacherChecklist.length > 0 && (
                    <ol className="mt-2 list-decimal space-y-1 pl-4 text-xs text-[var(--text-primary)]">
                      {card.teacherChecklist.map((step, i) => (
                        <li key={i}>{step}</li>
                      ))}
                    </ol>
                  )}
                </div>

                <div className="flex flex-col justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 lg:col-span-7">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[var(--accent-text)]">
                        直接发给孩子 / 家长的大白话回复
                      </span>
                      <CopyButton
                        text={card.parentReply}
                        variant="primary"
                        label="复制回复"
                        toastMessage="已复制大白话排障回复，可直接粘进企微"
                        onCopied={() => incrementUsage(card.id)}
                      />
                    </div>
                    <pre
                      className="mt-2 whitespace-pre-wrap font-sans text-xs leading-relaxed text-[var(--text-primary)]"
                      style={{ overflowWrap: 'anywhere' }}
                    >
                      {card.parentReply}
                    </pre>
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
