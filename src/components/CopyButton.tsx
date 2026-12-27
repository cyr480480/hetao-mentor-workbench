import { useEffect, useState } from 'react';
import clsx from 'clsx';
import { Check, Copy } from 'lucide-react';
import { toast } from 'sonner';
import { copyTextToClipboard } from '@/utils/clipboard';

interface CopyButtonProps {
  text: string;
  label?: string;
  copiedLabel?: string;
  toastMessage?: string;
  onCopied?: () => void;
  variant?: 'primary' | 'secondary' | 'ghost';
  size?: 'sm' | 'md';
  className?: string;
}

export function CopyButton({
  text,
  label = '一键复制',
  copiedLabel = '已复制',
  toastMessage = '已复制到剪贴板，可直接粘贴到企微',
  onCopied,
  variant = 'secondary',
  size = 'sm',
  className,
}: CopyButtonProps) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const t = window.setTimeout(() => setCopied(false), 1600);
    return () => window.clearTimeout(t);
  }, [copied]);

  const handleCopy = async (e: React.MouseEvent) => {
    e.stopPropagation();
    const ok = await copyTextToClipboard(text);
    if (ok) {
      setCopied(true);
      toast.success(toastMessage, { duration: 1800 });
      onCopied?.();
    } else {
      toast.error('复制失败，请手动全选文本框内容复制');
    }
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      className={clsx(
        'pressable inline-flex shrink-0 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border font-medium',
        // 固定最小宽度避免 “一键复制” -> “已复制” 时产生布局偏移（fix-layout-shift）
        size === 'sm' ? 'min-w-[84px] px-2.5 py-1.5 text-xs' : 'min-w-[104px] px-3.5 py-2 text-sm',
        variant === 'primary' &&
          'border-transparent bg-[var(--accent-primary)] text-white hover:bg-[var(--accent-primary-hover)]',
        variant === 'secondary' &&
          'border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover-surface',
        variant === 'ghost' &&
          'border-transparent bg-transparent text-[var(--text-secondary)] hover-surface',
        className,
      )}
    >
      {copied ? (
        <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      ) : (
        <Copy className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      )}
      <span>{copied ? copiedLabel : label}</span>
    </button>
  );
}
