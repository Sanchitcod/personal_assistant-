import React from 'react';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';

/* --------------------------------- Card ---------------------------------- */
export const Card = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div
      ref={ref}
      className={cn(
        'rounded-[16px] border border-[#E8EBE5] bg-white text-[#252A25]',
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
      className={cn('text-[18px] font-semibold tracking-tight text-[#252A25]', className)}
      {...props}
    />
  );
}

export function CardDescription({
  className,
  ...props
}: React.HTMLAttributes<HTMLParagraphElement>) {
  return <p className={cn('text-[13px] text-[#747A73]', className)} {...props} />;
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
        'bg-[#789575] text-white hover:bg-[#678364] border border-transparent',
      secondary:
        'bg-[#E5E8CE] text-[#252A25] hover:bg-[#D9DEC0] border border-transparent',
      outline:
        'bg-white text-[#252A25] border border-[#E8EBE5] hover:bg-[#F8F9F6]',
      ghost:
        'bg-transparent text-[#747A73] hover:bg-[#F1F3E6] hover:text-[#252A25] border border-transparent',
      danger:
        'bg-white text-[#252A25] border border-[#D4D8D0] hover:bg-[#F8F9F6] hover:border-[#747A73]',
    };

    const sizes: Record<NonNullable<ButtonProps['size']>, string> = {
      sm: 'h-8 px-3 text-[13px]',
      md: 'h-9 px-4 text-[14px]',
      lg: 'h-10 px-5 text-[14px]',
      icon: 'h-9 w-9 p-0',
    };

    return (
      <button
        ref={ref}
        type={type}
        className={cn(
          'inline-flex items-center justify-center gap-2 rounded-[8px] font-medium transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed',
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
    sage: 'bg-[#789575] text-white border-transparent',
    pale: 'bg-[#E5E8CE] text-[#252A25] border-transparent',
    neutral: 'bg-[#F8F9F6] text-[#747A73] border-[#E8EBE5]',
    outline: 'bg-white text-[#252A25] border-[#E8EBE5]',
  };
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-[8px] border px-2.5 py-0.5 text-[12px] font-medium leading-tight',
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
      'h-9 w-full rounded-[8px] border border-[#E8EBE5] bg-white px-3 text-[14px] text-[#252A25] placeholder:text-[#747A73]/70 transition-colors focus:border-[#789575] focus:outline-none disabled:bg-[#F8F9F6] disabled:opacity-60',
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
      'h-9 w-full rounded-[8px] border border-[#E8EBE5] bg-white px-3 text-[14px] text-[#252A25] transition-colors focus:border-[#789575] focus:outline-none disabled:bg-[#F8F9F6]',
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
      className={cn('block text-[12px] font-medium text-[#747A73] mb-1.5', className)}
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#252A25]/30 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
    >
      <div
        className={cn(
          'relative w-full max-h-[90vh] overflow-y-auto rounded-[16px] border border-[#E8EBE5] bg-white p-6',
          maxWidthClass
        )}
      >
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#E8EBE5]">
          <div>
            <h2 id="modal-title" className="text-[18px] font-semibold text-[#252A25]">
              {title}
            </h2>
            {description && (
              <p className="mt-0.5 text-[13px] text-[#747A73]">{description}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-[8px] p-1.5 text-[#747A73] hover:bg-[#F8F9F6] hover:text-[#252A25] cursor-pointer"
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
    <div className="flex flex-col items-center justify-center rounded-[16px] border border-dashed border-[#E8EBE5] bg-[#F8F9F6] px-6 py-10 text-center">
      <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-[8px] bg-[#E5E8CE] text-[#789575]">
        {icon}
      </div>
      <p className="text-[15px] font-semibold text-[#252A25]">{title}</p>
      <p className="mt-1 max-w-md text-[13px] text-[#747A73]">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
