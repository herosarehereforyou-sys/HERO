import * as React from 'react';
import { cn } from '@/lib/utils/cn';

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, ...props }, ref) => (
  <input
    ref={ref}
    className={cn(
      'flex h-10 w-full rounded-md border border-[#C9C1B6] bg-white px-3 py-2 text-sm text-[#1F1D1A] placeholder:text-[#78726B] focus:border-[#8B1E2B] focus:outline-none focus:ring-1 focus:ring-[#8B1E2B] disabled:bg-[#F3EFE8] disabled:text-[#78726B]',
      className
    )}
    {...props}
  />
));
Input.displayName = 'Input';

export const Select = React.forwardRef<
  HTMLSelectElement,
  React.SelectHTMLAttributes<HTMLSelectElement>
>(({ className, ...props }, ref) => (
  <select
    ref={ref}
    className={cn(
      'flex h-10 w-full rounded-md border border-[#C9C1B6] bg-white px-3 py-2 text-sm text-[#1F1D1A] focus:border-[#8B1E2B] focus:outline-none focus:ring-1 focus:ring-[#8B1E2B] disabled:bg-[#F3EFE8]',
      className
    )}
    {...props}
  />
));
Select.displayName = 'Select';

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => (
  <textarea
    ref={ref}
    className={cn(
      'flex min-h-[88px] w-full rounded-md border border-[#C9C1B6] bg-white px-3 py-2 text-sm text-[#1F1D1A] placeholder:text-[#78726B] focus:border-[#8B1E2B] focus:outline-none focus:ring-1 focus:ring-[#8B1E2B] disabled:bg-[#F3EFE8]',
      className
    )}
    {...props}
  />
));
Textarea.displayName = 'Textarea';
