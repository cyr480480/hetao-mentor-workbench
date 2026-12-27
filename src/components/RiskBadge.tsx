import clsx from 'clsx';
import { AlertTriangle, Archive, CheckCircle2, Clock } from 'lucide-react';
import type { RiskTier } from '@/domain/types';

const TIER_META: Record<
  RiskTier,
  {
    label: string;
    shortLabel: string;
    Icon: typeof AlertTriangle;
    style: React.CSSProperties;
  }
> = {
  red: {
    label: '红灯·必跟',
    shortLabel: '红灯',
    Icon: AlertTriangle,
    style: {
      backgroundColor: 'var(--risk-red-bg)',
      borderColor: 'var(--risk-red-border)',
      color: 'var(--risk-red-text)',
    },
  },
  yellow: {
    label: '黄灯·待处理',
    shortLabel: '黄灯',
    Icon: Clock,
    style: {
      backgroundColor: 'var(--risk-yellow-bg)',
      borderColor: 'var(--risk-yellow-border)',
      color: 'var(--risk-yellow-text)',
    },
  },
  green: {
    label: '绿灯·常规',
    shortLabel: '绿灯',
    Icon: CheckCircle2,
    style: {
      backgroundColor: 'var(--risk-green-bg)',
      borderColor: 'var(--risk-green-border)',
      color: 'var(--risk-green-text)',
    },
  },
  gray: {
    label: '灰灯·归档',
    shortLabel: '归档',
    Icon: Archive,
    style: {
      backgroundColor: 'var(--risk-gray-bg)',
      borderColor: 'var(--risk-gray-border)',
      color: 'var(--risk-gray-text)',
    },
  },
};

interface RiskBadgeProps {
  tier: RiskTier;
  compact?: boolean;
  className?: string;
}

export function RiskBadge({ tier, compact = false, className }: RiskBadgeProps) {
  const { label, shortLabel, Icon, style } = TIER_META[tier];
  return (
    <span
      style={style}
      className={clsx(
        'inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border px-2 py-0.5 text-xs font-medium leading-tight',
        className,
      )}
    >
      <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span>{compact ? shortLabel : label}</span>
    </span>
  );
}
