import { useLocation } from 'react-router-dom';
import { usePageTransition } from './PageTransition';

export interface SubNavItem {
  label: string;
  path: string;
  matchPrefixes?: string[];
}

interface SectionSubNavProps {
  sectionLabel: string;
  items: SubNavItem[];
}

export function SectionSubNav({ sectionLabel, items }: SectionSubNavProps) {
  const { pathname } = useLocation();
  const { transitionTo } = usePageTransition();

  return (
    <nav
      aria-label={`${sectionLabel} sub-navigation`}
      className="mb-8 inline-flex flex-wrap items-center gap-1.5 p-1 border border-[var(--border-subtle)] bg-[var(--bg-surface)] rounded-[var(--radius-lg)]"
    >
      {items.map((item) => {
        const active =
          pathname === item.path ||
          (item.matchPrefixes?.some((prefix) => pathname.startsWith(prefix)) ?? false);
        return (
          <button
            key={item.path}
            type="button"
            onClick={() => {
              if (pathname !== item.path) transitionTo(item.path);
            }}
            className={`px-3.5 py-1.5 rounded-[var(--radius-md)] font-mono-arch text-[11px] uppercase tracking-[0.1em] transition-colors cursor-pointer whitespace-nowrap ${
              active
                ? 'bg-[var(--ink-primary)] text-[var(--bg-page)]'
                : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
            }`}
          >
            {item.label}
          </button>
        );
      })}
    </nav>
  );
}
