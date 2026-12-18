import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils/cn';

const badgeVariants = cva(
  'inline-flex items-center gap-1 rounded px-2 py-0.5 text-xs font-semibold border',
  {
    variants: {
      variant: {
        neutral: 'bg-[#F3EFE8] text-[#4A453F] border-[#E3DDD4]',
        brand: 'bg-[#F9ECEE] text-[#8B1E2B] border-[#DFBFC4]',
        success: 'bg-[#EAF4EE] text-[#1F6E4A] border-[#BBDAC7]',
        warning: 'bg-[#FDF4E6] text-[#9A5B13] border-[#EBD2AC]',
        danger: 'bg-[#FDECEE] text-[#A61B2B] border-[#EBBBC1]',
        info: 'bg-[#EDF3F7] text-[#2C4A63] border-[#C4D5E2]',
      },
    },
    defaultVariants: {
      variant: 'neutral',
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
