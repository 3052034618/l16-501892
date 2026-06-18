import React from 'react';
import { LucideIcon, TrendingUp, TrendingDown } from 'lucide-react';
import { cn } from '@/lib/utils';

interface MetricCardProps {
  title: string;
  value: string | number;
  icon: LucideIcon;
  trend?: {
    value: number;
    isPositive: boolean;
  };
  color?: 'blue' | 'green' | 'amber' | 'red' | 'purple';
  loading?: boolean;
}

const colorClasses = {
  blue: {
    bg: 'from-sky-500/20 to-blue-600/20',
    border: 'border-sky-500/30',
    icon: 'bg-sky-500/20 text-sky-400',
    value: 'text-sky-400'
  },
  green: {
    bg: 'from-emerald-500/20 to-green-600/20',
    border: 'border-emerald-500/30',
    icon: 'bg-emerald-500/20 text-emerald-400',
    value: 'text-emerald-400'
  },
  amber: {
    bg: 'from-amber-500/20 to-orange-600/20',
    border: 'border-amber-500/30',
    icon: 'bg-amber-500/20 text-amber-400',
    value: 'text-amber-400'
  },
  red: {
    bg: 'from-red-500/20 to-rose-600/20',
    border: 'border-red-500/30',
    icon: 'bg-red-500/20 text-red-400',
    value: 'text-red-400'
  },
  purple: {
    bg: 'from-purple-500/20 to-violet-600/20',
    border: 'border-purple-500/30',
    icon: 'bg-purple-500/20 text-purple-400',
    value: 'text-purple-400'
  }
};

const MetricCard: React.FC<MetricCardProps> = ({
  title,
  value,
  icon: Icon,
  trend,
  color = 'blue',
  loading = false
}) => {
  const colors = colorClasses[color];

  return (
    <div className={cn(
      'relative overflow-hidden rounded-xl border bg-gradient-to-br p-5 transition-all duration-300 hover:scale-[1.02] hover:shadow-xl',
      colors.bg,
      colors.border,
      loading && 'animate-pulse'
    )}>
      <div className="absolute top-0 right-0 w-32 h-32 opacity-10">
        <Icon className="w-full h-full" />
      </div>
      
      <div className="relative z-10">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-sm text-slate-400 font-medium">{title}</p>
            <p className={cn(
              'text-3xl font-bold mt-2 tabular-nums transition-all duration-500',
              colors.value
            )}>
              {loading ? '—' : value}
            </p>
          </div>
          <div className={cn(
            'p-3 rounded-xl backdrop-blur-sm',
            colors.icon
          )}>
            <Icon className="w-6 h-6" />
          </div>
        </div>
        
        {trend && (
          <div className="mt-4 flex items-center gap-2">
            {trend.isPositive ? (
              <TrendingUp className="w-4 h-4 text-emerald-400" />
            ) : (
              <TrendingDown className="w-4 h-4 text-red-400" />
            )}
            <span className={cn(
              'text-sm font-medium',
              trend.isPositive ? 'text-emerald-400' : 'text-red-400'
            )}>
              {trend.isPositive ? '+' : ''}{trend.value}%
            </span>
            <span className="text-xs text-slate-500">较上一周期</span>
          </div>
        )}
      </div>
    </div>
  );
};

export default MetricCard;
