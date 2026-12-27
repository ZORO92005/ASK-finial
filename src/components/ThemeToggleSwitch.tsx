import { Moon, Sun } from 'lucide-react';
import { useTheme } from './ThemeProvider';

interface ThemeToggleSwitchProps {
  /** Override colors when floating over dynamic video scenes. */
  contrastTone?: 'auto' | 'light' | 'dark';
  className?: string;
}

export function ThemeToggleSwitch({ contrastTone = 'auto', className = '' }: ThemeToggleSwitchProps) {
  const { isDark, toggleTheme } = useTheme();

  const label = isDark ? 'Switch to light mode' : 'Switch to dark mode';

  const trackCls =
    contrastTone === 'dark'
      ? 'border-white/55 bg-white/15'
      : contrastTone === 'light'
        ? 'border-black/50 bg-black/10'
        : 'border-[var(--border-strong)] bg-[var(--bg-surface)]';

  const thumbCls =
    contrastTone === 'dark'
      ? 'bg-white text-black'
      : contrastTone === 'light'
        ? 'bg-black text-white'
        : 'bg-[var(--ink-primary)] text-[var(--bg-page)]';

  return (
    <label
      className={`group relative inline-flex items-center cursor-pointer select-none shrink-0 ${className}`}
      title={label}
    >
      <input
        type="checkbox"
        role="switch"
        checked={isDark}
        onChange={toggleTheme}
        aria-label={label}
        className="sr-only peer"
      />
      <span
        className={`relative inline-flex h-6 w-11 items-center rounded-full border transition-colors duration-300 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-current ${trackCls}`}
      >
        <span
          className={`flex h-4 w-4 items-center justify-center rounded-full shadow-sm transition-transform duration-300 ease-out motion-reduce:transition-none ${thumbCls} ${
            isDark ? 'translate-x-[22px]' : 'translate-x-[3px]'
          }`}
          aria-hidden="true"
        >
          {isDark ? (
            <Moon className="h-2.5 w-2.5" strokeWidth={2.25} />
          ) : (
            <Sun className="h-2.5 w-2.5" strokeWidth={2.25} />
          )}
        </span>
      </span>
    </label>
  );
}
