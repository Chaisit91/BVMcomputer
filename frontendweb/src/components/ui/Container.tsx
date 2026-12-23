import type { HTMLAttributes } from 'react';
import { cn } from '../../lib/cn';

// Content is at most 1440px wide: 1504px minus the 32px side padding from lg up (narrower screens get
// 16/24px padding and use the full width). Every page, header and footer share this, so they line up.
export function Container({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('mx-auto w-full max-w-[1504px] px-4 sm:px-6 lg:px-8', className)} {...props} />;
}
