const VARIANTS = {
  primary:
    'bg-light-primary text-light-on-primary hover:bg-light-primary-container focus-visible:ring-light-primary',
  secondary:
    'bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container-low focus-visible:ring-light-primary',
  danger: 'bg-light-error text-light-on-error hover:opacity-90 focus-visible:ring-light-error',
  ghost:
    'bg-transparent text-light-on-surface-variant hover:text-light-on-surface hover:bg-light-surface-container-low focus-visible:ring-light-primary',
}

const SIZES = {
  md: 'px-5 py-2.5 text-label-lg',
  sm: 'px-3 sm:px-3.5 py-2 text-label-lg',
}

export function Button({
  variant = 'primary',
  size = 'md',
  type = 'button',
  className = '',
  disabled = false,
  children,
  ...props
}) {
  return (
    <button
      type={type}
      disabled={disabled}
      className={[
        'inline-flex items-center justify-center gap-2 rounded-lg font-label transition-colors',
        'duration-state-change ease-out cursor-pointer',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2',
        'disabled:opacity-50 disabled:cursor-not-allowed disabled:pointer-events-none',
        VARIANTS[variant],
        SIZES[size],
        className,
      ].join(' ')}
      {...props}
    >
      {children}
    </button>
  )
}
