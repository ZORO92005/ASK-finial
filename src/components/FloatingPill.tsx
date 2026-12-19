import { usePageTransition } from './PageTransition';

export interface PillState {
  label: string;
  actionLabel: string;
  to?: string;
  sectionId?: string;
}

interface FloatingPillProps {
  state: PillState;
  visible: boolean;
  onScrollToSection?: (id: string) => void;
}

export function FloatingPill({ state, visible, onScrollToSection }: FloatingPillProps) {
  const { transitionTo } = usePageTransition();

  const handleClick = () => {
    if (state.to) {
      transitionTo(state.to);
    } else if (state.sectionId && onScrollToSection) {
      onScrollToSection(state.sectionId);
    }
  };

  return (
    <div
      className={`fixed bottom-5 left-1/2 -translate-x-1/2 z-30 transition-all duration-500 ${
        visible ? 'translate-y-0 opacity-100' : 'translate-y-8 opacity-0 pointer-events-none'
      }`}
    >
      <button
        type="button"
        onClick={handleClick}
        className="flex items-center gap-3 bg-[#090710]/92 text-[#F4F2FB] border border-[#A78BFA]/30 px-5 py-2.5 rounded-full text-[11px] md:text-xs tracking-[0.14em] uppercase backdrop-blur-md shadow-xl hover:border-[#A78BFA] transition-colors cursor-pointer whitespace-nowrap"
      >
        <span className="max-w-[180px] sm:max-w-none truncate">{state.label}</span>
        <span className="text-[#A78BFA]">|</span>
        <span className="font-mono-arch text-[10px] tracking-[0.16em]">{state.actionLabel}</span>
      </button>
    </div>
  );
}
