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
      className="mb-8 inline-flex flex-wrap items-center gap-1.5 p-1.5 border border-[#242421]/18 bg-[#EAE6DD]/55 rounded-[var(--radius-lg)]"
    >
      <span className="px-2.5 py-1 font-mono-arch text-[10px] uppercase tracking-[0.16em] text-[#77746E]">
        {sectionLabel}
      </span>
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
                ? 'bg-[#242421] text-[#F4F2ED]'
                : 'text-[#77746E] hover:text-[#242421] hover:bg-[#F4F2ED]/60'
            }`}
          >
            {item.label}
          </button>
        );
      })}
    </nav>
  );
}
