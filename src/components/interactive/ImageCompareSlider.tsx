import { useRef, useState } from 'react';
import { CornerTicks } from '../motion/CornerTicks';

interface ImageCompareSliderProps {
  beforeSrc: string;
  beforeAlt: string;
  beforeLabel: string;
  afterSrc: string;
  afterAlt: string;
  afterLabel: string;
}

export function ImageCompareSlider({
  beforeSrc,
  beforeAlt,
  beforeLabel,
  afterSrc,
  afterAlt,
  afterLabel,
}: ImageCompareSliderProps) {
  const [percent, setPercent] = useState(50);
  const containerRef = useRef<HTMLDivElement>(null);

  const updateFromClientX = (clientX: number) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0) return;
    const raw = ((clientX - rect.left) / rect.width) * 100;
    setPercent(Math.max(4, Math.min(96, Math.round(raw))));
  };

  return (
    <div
      ref={containerRef}
      data-cursor="Drag"
      onPointerDown={(e) => {
        (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
        updateFromClientX(e.clientX);
      }}
      onPointerMove={(e) => {
        if (e.buttons === 1) updateFromClientX(e.clientX);
      }}
      className="relative aspect-[16/9] w-full overflow-hidden select-none touch-none border border-[#242421]/18 bg-[#242421] cursor-ew-resize"
    >
      <CornerTicks tone="light" />

      {/* After (full base) */}
      <img
        src={afterSrc}
        alt={afterAlt}
        loading="lazy"
        className="absolute inset-0 h-full w-full object-cover pointer-events-none"
      />

      {/* Before (clipped) */}
      <div
        className="absolute inset-0 overflow-hidden pointer-events-none"
        style={{ clipPath: `inset(0 ${100 - percent}% 0 0)` }}
      >
        <img
          src={beforeSrc}
          alt={beforeAlt}
          loading="lazy"
          className="h-full w-full object-cover"
        />
      </div>

      {/* Labels */}
      <div className="pointer-events-none absolute top-4 left-4 bg-[#242421]/85 text-[#F4F2ED] px-3 py-1 font-mono-arch text-[10px] uppercase tracking-[0.16em]">
        {beforeLabel}
      </div>
      <div className="pointer-events-none absolute top-4 right-4 bg-[#242421]/85 text-[#F4F2ED] px-3 py-1 font-mono-arch text-[10px] uppercase tracking-[0.16em]">
        {afterLabel}
      </div>

      {/* Divider Line & Accessible Handle */}
      <div
        className="pointer-events-none absolute inset-y-0 w-px bg-[#F4F2ED]"
        style={{ left: `${percent}%` }}
      />
      <input
        type="range"
        min={4}
        max={96}
        value={percent}
        aria-label={`Compare ${beforeLabel} and ${afterLabel}`}
        onChange={(e) => setPercent(Number(e.target.value))}
        className="absolute inset-x-0 bottom-3 mx-auto w-48 accent-[#A78BFA] cursor-pointer z-20"
      />
    </div>
  );
}
