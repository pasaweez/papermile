import type { ComponentProps } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';

const buttonVariants = cva(
  'min-h-11 min-w-11 cursor-pointer font-hand text-[27px]/[1.2] font-medium focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-current',
  {
    variants: {
      variant: {
        text: 'pencil-line px-1 py-[7px]',
        swatch:
          'flex items-end justify-center gap-0.5 p-1.5 aria-pressed:shadow-[0_2px_0_currentColor]',
      },
    },
    defaultVariants: { variant: 'text' },
  },
);

export function Button({
  className,
  variant,
  ...props
}: ComponentProps<'button'> & VariantProps<typeof buttonVariants>) {
  return (
    <button
      type="button"
      className={buttonVariants({ variant, className })}
      {...props}
    />
  );
}
