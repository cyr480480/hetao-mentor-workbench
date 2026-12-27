import { useWorkbenchStore } from '@/store/useWorkbenchStore';

interface PrivacyTextProps {
  value: string;
  kind?: 'student' | 'parent' | 'note';
  className?: string;
}

export function PrivacyText({ value, kind = 'student', className }: PrivacyTextProps) {
  const privacyMasked = useWorkbenchStore((s) => s.privacyMasked);
  if (!privacyMasked) {
    return <span className={className}>{value}</span>;
  }

  if (kind === 'parent') {
    return (
      <span className={className} title="隐私遮罩已开启">
        家长***
      </span>
    );
  }
  if (kind === 'note') {
    return (
      <span className={className} title="隐私遮罩已开启">
        [隐私备注已遮罩]
      </span>
    );
  }
  const chars = Array.from(value);
  const first = chars[0] ?? '学';
  return (
    <span className={className} title="隐私遮罩已开启">
      {first}**
    </span>
  );
}
