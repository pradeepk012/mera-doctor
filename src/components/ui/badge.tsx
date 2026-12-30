import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center rounded border px-1.5 py-0.5 text-[10px] font-semibold leading-tight whitespace-nowrap',
  {
    variants: {
      variant: {
        default: 'border-slate-200 bg-slate-100 text-slate-600',
        teal: 'border-teal-200 bg-teal-50 text-teal-800',
        amber: 'border-amber-200 bg-amber-50 text-amber-800',
        violet: 'border-violet-200 bg-violet-50 text-violet-700',
        sky: 'border-sky-200 bg-sky-50 text-sky-700',
        rose: 'border-rose-200 bg-rose-50 text-rose-700',
        emerald: 'border-emerald-200 bg-emerald-50 text-emerald-700',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
