interface CornerTicksProps {
  tone?: 'dark' | 'light';
  className?: string;
}

export function CornerTicks({ tone = 'dark', className = '' }: CornerTicksProps) {
  const stroke = tone === 'light' ? 'rgba(245,243,238,0.45)' : 'rgba(14,14,13,0.35)';
  const tickClass = 'pointer-events-none absolute w-2.5 h-2.5 z-10';

  return (
    <div className={`pointer-events-none absolute inset-0 ${className}`} aria-hidden="true">
      {/* Top Left */}
      <svg className={`${tickClass} top-0 left-0`} viewBox="0 0 10 10" fill="none">
        <path d="M5 0V10M0 5H10" stroke={stroke} strokeWidth="1" />
      </svg>
      {/* Top Right */}
      <svg className={`${tickClass} top-0 right-0`} viewBox="0 0 10 10" fill="none">
        <path d="M5 0V10M0 5H10" stroke={stroke} strokeWidth="1" />
      </svg>
      {/* Bottom Left */}
      <svg className={`${tickClass} bottom-0 left-0`} viewBox="0 0 10 10" fill="none">
        <path d="M5 0V10M0 5H10" stroke={stroke} strokeWidth="1" />
      </svg>
      {/* Bottom Right */}
      <svg className={`${tickClass} bottom-0 right-0`} viewBox="0 0 10 10" fill="none">
        <path d="M5 0V10M0 5H10" stroke={stroke} strokeWidth="1" />
      </svg>
    </div>
  );
}
