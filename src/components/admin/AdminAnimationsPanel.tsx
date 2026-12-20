import { Sparkles } from 'lucide-react';
import { AnimationSettings, useCms } from '../../data/cmsStore';

const TOGGLES: { key: keyof AnimationSettings; label: string; desc: string }[] = [
  { key: 'scrollTriggered', label: 'Scroll-Triggered Animations', desc: 'Enable GSAP ScrollTrigger reveals across sections.' },
  { key: 'fadeAnimations', label: 'Fade-In & Fade-Out', desc: 'Smooth opacity transitions on elements and overlays.' },
  { key: 'imageReveals', label: 'Image Mask Reveals', desc: 'Architectural clip-path reveals on project & studio images.' },
  { key: 'textReveals', label: 'Typography Split Reveals', desc: 'Staggered line and word reveals on headings.' },
  { key: 'parallax', label: 'Parallax Image Scrubbing', desc: 'Subtle vertical depth motion while scrolling.' },
  { key: 'scrollScrub', label: 'Scroll-Scrubbed Timelines', desc: 'Pinned hero and oculus scroll-linked choreography.' },
  { key: 'sectionTransitions', label: 'SPA Curtain Page Transitions', desc: 'Cinematic curtain wipe between route changes.' },
  { key: 'videoAutoplay', label: 'Background Video Autoplay', desc: 'Automatically play hero and section videos.' },
  { key: 'videoMuted', label: 'Background Video Muted', desc: 'Keep ambient architectural videos muted by default.' },
  { key: 'videoLoop', label: 'Background Video Loop', desc: 'Seamlessly loop ambient background videos.' },
];

export function AdminAnimationsPanel() {
  const { draft, updateDraft } = useCms();
  const anim = draft.animations;

  const setField = <K extends keyof AnimationSettings>(key: K, val: AnimationSettings[K]) => {
    updateDraft(
      (prev) => ({
        ...prev,
        animations: { ...prev.animations, [key]: val },
      }),
      `Updated animation setting: ${String(key)}`
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2 font-mono-arch text-xs uppercase text-[#A78BFA]">
        <Sparkles className="w-4 h-4" />
        <span>Animation, Motion &amp; Video Playback Controls</span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {TOGGLES.map((item) => {
          const active = Boolean(anim[item.key]);
          return (
            <label
              key={item.key}
              className="border border-[#242421]/20 p-4 flex items-start justify-between gap-4 cursor-pointer hover:border-[#A78BFA]"
            >
              <div>
                <div className="font-display text-xl">{item.label}</div>
                <div className="text-xs text-[#77746E] mt-0.5">{item.desc}</div>
              </div>
              <input
                type="checkbox"
                checked={active}
                onChange={(e) => setField(item.key, e.target.checked as never)}
                className="mt-1 h-4 w-4 accent-[#A78BFA]"
              />
            </label>
          );
        })}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 border border-[#242421]/20 p-5">
        <div>
          <label className="block font-mono-arch text-[10px] uppercase text-[#77746E] mb-1">
            Duration Scale ({anim.durationMultiplier.toFixed(1)}x)
          </label>
          <input
            type="range"
            min="0.5"
            max="2"
            step="0.1"
            value={anim.durationMultiplier}
            onChange={(e) => setField('durationMultiplier', parseFloat(e.target.value))}
            className="w-full accent-[#A78BFA]"
          />
        </div>

        <div>
          <label className="block font-mono-arch text-[10px] uppercase text-[#77746E] mb-1">
            Parallax Intensity ({anim.parallaxIntensity.toFixed(1)}x)
          </label>
          <input
            type="range"
            min="0"
            max="2"
            step="0.1"
            value={anim.parallaxIntensity}
            onChange={(e) => setField('parallaxIntensity', parseFloat(e.target.value))}
            className="w-full accent-[#A78BFA]"
          />
        </div>

        <div>
          <label className="block font-mono-arch text-[10px] uppercase text-[#77746E] mb-1">
            Animation Delay ({anim.delayMs} ms)
          </label>
          <input
            type="range"
            min="0"
            max="600"
            step="50"
            value={anim.delayMs}
            onChange={(e) => setField('delayMs', parseInt(e.target.value, 10))}
            className="w-full accent-[#A78BFA]"
          />
        </div>

        <div>
          <label className="block font-mono-arch text-[10px] uppercase text-[#77746E] mb-1">
            Page Transition ({anim.transitionSpeedMs} ms)
          </label>
          <input
            type="range"
            min="200"
            max="1200"
            step="50"
            value={anim.transitionSpeedMs}
            onChange={(e) => setField('transitionSpeedMs', parseInt(e.target.value, 10))}
            className="w-full accent-[#A78BFA]"
          />
        </div>
      </div>
    </div>
  );
}
