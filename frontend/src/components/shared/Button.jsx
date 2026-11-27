import React from 'react';
import { motion } from 'framer-motion';
import clsx from 'clsx';
import { tv } from 'tailwind-variants';

// One button: 12px radius, 14px semibold label, no offset shadows. Primary is
// solid ink, secondary is a hairline outline, both 48px tall for touch.
const buttonVariants = tv({
  base: 'font-body uppercase tracking-wide font-semibold text-sm transition-colors duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink flex items-center justify-center gap-2 select-none rounded-xl min-h-[48px]',
  variants: {
    variant: {
      primary: 'bg-ink text-white px-6 py-3 hover:bg-slate-800',
      secondary: 'bg-white text-ink border border-line-strong px-6 py-3 hover:bg-surface',
      ghost: 'bg-transparent text-ink px-2 py-1 underline hover:no-underline hover:text-slate-600 min-h-0',
      outline: 'bg-transparent text-ink border border-line-strong px-4 py-2.5 hover:border-ink',
    },
    fullWidth: {
      true: 'w-full',
      false: '',
    },
    disabled: {
      true: 'opacity-50 cursor-not-allowed pointer-events-none',
    }
  },
  defaultVariants: {
    variant: 'primary',
    fullWidth: false,
    disabled: false,
  }
});

export const Button = React.forwardRef(({ 
  className, 
  variant, 
  fullWidth, 
  disabled, 
  isLoading, 
  children, 
  ...props 
}, ref) => {
  return (
    <motion.button
      ref={ref}
      whileTap={!disabled && !isLoading ? { scale: 0.99 } : {}}
      disabled={disabled || isLoading}
      className={clsx(buttonVariants({ variant, fullWidth, disabled: disabled || isLoading }), className)}
      {...props}
    >
      {isLoading && (
        <svg className="animate-spin -ml-1 mr-2.5 h-4 w-4 text-current" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
        </svg>
      )}
      {children}
    </motion.button>
  );
});

Button.displayName = 'Button';
