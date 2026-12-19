import React from 'react';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';

/* --------------------------------- Card ---------------------------------- */
export const Card = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div
      ref={ref}
      className={cn(
        'rounded-[12px] border border-[#303830] bg-[#1C221D] text-[#F1F3ED]',
        className
      )}
      {...props}
    />
  )
);
Card.displayName = 'Card';

export function CardHeader({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('flex flex-col gap-1 p-5 pb-3', className)} {...props} />;
}

export function CardTitle({ className, ...props }: React.HTMLAttributes<HTMLHeadingElement>) {
  return (
    <h3
      className={cn('text-[16px] font-semibold tracking-tight text-[#F1F3ED]', className)}
      {...props}
    />
  );
}

export function CardDescription({
  className,
  ...props
}: React.HTMLAttributes<HTMLParagraphElement>) {
  return <p className={cn('text-[13px] leading-relaxed text-[#9EA79D]', className)} {...props} />;
}

export function CardContent({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('p-5 pt-2', className)} {...props} />;
}

/* -------------------------------- Button --------------------------------- */
export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg' | 'icon';
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'primary', size = 'md', type = 'button', ...props }, ref) => {
    const variants: Record<NonNullable<ButtonProps['variant']>, string> = {
      primary:
        'bg-[#789575] text-[#111411] hover:bg-[#88A685] border border-transparent',
      secondary:
        'bg-[#242C24] text-[#E5E8CE] hover:bg-[#2E382E] border border-[#384238]',
      outline:
        'bg-[#1A201A] text-[#F1F3ED] border border-[#303830] hover:bg-[#242C24] hover:border-[#424E42]',
      ghost:
        'bg-transparent text-[#9EA79D] hover:bg-[#242C24] hover:text-[#F1F3ED] border border-transparent',
      danger:
        'bg-[#1C221D] text-[#F1F3ED] border border-[#424E42] hover:bg-[#242C24] hover:border-[#9EA79D]',
    };

    const sizes: Record<NonNullable<ButtonProps['size']>, string> = {
      sm: 'h-8 px-3 text-[13px]',
      md: 'h-9 px-4 text-[13.5px]',
      lg: 'h-10 px-5 text-[14px]',
      icon: 'h-9 w-9 p-0',
    };

    return (
      <button
        ref={ref}
        type={type}
        className={cn(
          'morrow-press relative inline-flex items-center justify-center gap-2 rounded-[8px] font-medium cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed select-none',
          variants[variant],
          sizes[size],
          className
        )}
        {...props}
      />
    );
  }
);
Button.displayName = 'Button';

/* --------------------------------- Badge --------------------------------- */
export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: 'sage' | 'pale' | 'neutral' | 'outline';
}

export function Badge({ className, variant = 'neutral', ...props }: BadgeProps) {
  const variants: Record<NonNullable<BadgeProps['variant']>, string> = {
    sage: 'bg-[#789575]/20 text-[#E5E8CE] border-[#789575]/45',
    pale: 'bg-[#E5E8CE]/12 text-[#E5E8CE] border-[#E5E8CE]/25',
    neutral: 'bg-[#242C24] text-[#B3BCB2] border-[#303830]',
    outline: 'bg-[#171B17] text-[#F1F3ED] border-[#303830]',
  };
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-[6px] border px-2 py-0.5 text-[11.5px] font-medium tracking-[0.01em] leading-tight',
        variants[variant],
        className
      )}
      {...props}
    />
  );
}

/* --------------------------------- Input --------------------------------- */
export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, ...props }, ref) => (
  <input
    ref={ref}
    className={cn(
      'h-9 w-full rounded-[8px] border border-[#303830] bg-[#141814] px-3 text-[14px] text-[#F1F3ED] placeholder:text-[#9EA79D]/65 transition-[border-color,background-color] duration-150 focus:border-[#789575] focus:bg-[#171B17] focus:outline-none disabled:bg-[#1C221D] disabled:opacity-60',
      className
    )}
    {...props}
  />
));
Input.displayName = 'Input';

/* -------------------------------- Select --------------------------------- */
export const Select = React.forwardRef<
  HTMLSelectElement,
  React.SelectHTMLAttributes<HTMLSelectElement>
>(({ className, children, ...props }, ref) => (
  <select
    ref={ref}
    className={cn(
      'h-9 w-full rounded-[8px] border border-[#303830] bg-[#141814] px-3 text-[14px] text-[#F1F3ED] transition-[border-color,background-color] duration-150 focus:border-[#789575] focus:bg-[#171B17] focus:outline-none disabled:bg-[#1C221D]',
      className
    )}
    {...props}
  >
    {children}
  </select>
));
Select.displayName = 'Select';

/* --------------------------------- Label --------------------------------- */
export function Label({
  className,
  ...props
}: React.LabelHTMLAttributes<HTMLLabelElement>) {
  return (
    <label
      className={cn('block text-[12px] font-medium text-[#A6AFA5] mb-1.5', className)}
      {...props}
    />
  );
}

/* --------------------------------- Modal --------------------------------- */
export interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  maxWidthClass?: string;
}

export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  maxWidthClass = 'max-w-lg',
}: ModalProps) {
  React.useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="morrow-backdrop-enter fixed inset-0 z-50 flex items-center justify-center bg-[#090B09]/75 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={cn(
          'morrow-modal-enter relative w-full max-h-[90vh] overflow-y-auto rounded-[12px] border border-[#384238] bg-[#1C221D] p-6 text-[#F1F3ED]',
          maxWidthClass
        )}
      >
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#303830]">
          <div>
            <h2 id="modal-title" className="text-[18px] font-semibold tracking-tight text-[#F1F3ED]">
              {title}
            </h2>
            {description && (
              <p className="mt-0.5 text-[13px] text-[#9EA79D]">{description}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="morrow-press relative flex h-8 w-8 items-center justify-center rounded-[8px] text-[#9EA79D] hover:bg-[#242C24] hover:text-[#F1F3ED] cursor-pointer after:absolute after:-inset-1.5 after:content-['']"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="pt-4">{children}</div>
      </div>
    </div>
  );
}

/* ------------------------------ EmptyState ------------------------------- */
export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-[12px] border border-dashed border-[#384238] bg-[#171B17] px-6 py-10 text-center">
      <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-[8px] border border-[#303830] bg-[#242C24] text-[#789575]">
        {icon}
      </div>
      <p className="text-[15px] font-semibold text-[#F1F3ED]">{title}</p>
      <p className="mt-1 max-w-md text-[13px] leading-relaxed text-[#9EA79D]">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
