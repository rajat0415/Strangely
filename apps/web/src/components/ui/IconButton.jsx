export function IconButton({
  label,
  icon: Icon,
  variant = 'subtle',
  className = '',
  ...props
}) {
  const variants = {
    subtle:
      'text-light-on-surface-variant hover:text-light-error hover:bg-light-error-container focus-visible:ring-light-error',
    primary:
      'bg-light-primary text-light-on-primary hover:bg-light-primary-container focus-visible:ring-light-primary',
  }

  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={[
        'inline-flex items-center justify-center w-9 h-9 rounded-lg transition-colors',
        'duration-state-change ease-out cursor-pointer',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2',
        'disabled:opacity-50 disabled:cursor-not-allowed',
        variants[variant],
        className,
      ].join(' ')}
      {...props}
    >
      <Icon size={18} aria-hidden="true" />
    </button>
  )
}
