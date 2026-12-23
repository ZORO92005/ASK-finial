import { CmsSection } from '../data/cmsStore';
import { usePageTransition } from './PageTransition';
import { ResolvedImage } from './ResolvedImage';
import { ResolvedVideo } from './ResolvedVideo';
import { SplitLines } from './motion/SplitLines';
import { SplitWords } from './motion/SplitWords';
import { CornerTicks } from './motion/CornerTicks';
import { isDarkHexColor, sanitizeUrl } from '../lib/security';

const SPACING_CLASSES: Record<NonNullable<CmsSection['spacing']>, string> = {
  compact: 'py-10 md:py-14',
  normal: 'py-16 md:py-24',
  spacious: 'py-24 md:py-36',
};

interface CmsCustomSectionsProps {
  sections: CmsSection[];
}

export function CmsCustomSections({ sections }: CmsCustomSectionsProps) {
  const { transitionTo } = usePageTransition();

  const customSections = sections.filter(
    (s) => !s.locked && s.visible
  );

  if (customSections.length === 0) return null;

  return (
    <>
      {customSections.map((sec) => {
        const padClass = SPACING_CLASSES[sec.spacing || 'normal'];
        const bg = sec.background || '#F4F2ED';
        const isDarkBg = isDarkHexColor(bg);
        const textCls = isDarkBg ? 'text-[#F4F2ED]' : 'text-[#242421]';

        if (sec.type === 'fullscreen-media') {
          return (
            <section
              key={sec.id}
              style={{ backgroundColor: bg }}
              className={`relative border-x-[8px] sm:border-x-[12px] md:border-x-[18px] border-[#242421] ${textCls} ${padClass} px-4 sm:px-6 md:px-14`}
            >
              <div className="max-w-7xl mx-auto">
                {sec.eyebrow && (
                  <div className="font-mono-arch text-xs uppercase tracking-[0.2em] text-[#A78BFA] mb-2">
                    {sec.eyebrow}
                  </div>
                )}
                {sec.heading && (
                  <SplitLines
                    lines={[sec.heading]}
                    as="h2"
                    className="font-display text-4xl sm:text-5xl md:text-6xl leading-[0.98] mb-6"
                  />
                )}
                <div className="relative aspect-[16/9] w-full overflow-hidden border border-[#242421]/20 bg-[#141413]">
                  <CornerTicks tone="light" />
                  {sec.mediaType === 'video' && sec.videoUrl ? (
                    <ResolvedVideo
                      src={sec.videoUrl}
                      mobileSrc={sec.mobileVideoUrl}
                      poster={sec.posterUrl || sec.imageUrl}
                      className="w-full h-full object-cover"
                    />
                  ) : sec.imageUrl ? (
                    <ResolvedImage
                      src={sec.imageUrl}
                      alt={sec.heading || sec.label}
                      className="w-full h-full object-cover"
                    />
                  ) : null}
                </div>
                {sec.body && (
                  <p className="mt-5 max-w-2xl text-sm md:text-base opacity-80 leading-relaxed">
                    {sec.body}
                  </p>
                )}
              </div>
            </section>
          );
        }

        if (sec.type === 'cta-banner') {
          return (
            <section
              key={sec.id}
              style={{ backgroundColor: bg }}
              className={`border-x-[8px] sm:border-x-[12px] md:border-x-[18px] border-[#242421] ${textCls} ${padClass} px-4 sm:px-6 md:px-14`}
            >
              <div className="max-w-7xl mx-auto flex flex-col md:flex-row md:items-center justify-between gap-6 border border-current/20 p-8 md:p-12">
                <div>
                  {sec.eyebrow && (
                    <div className="font-mono-arch text-xs uppercase tracking-[0.2em] text-[#A78BFA] mb-2">
                      {sec.eyebrow}
                    </div>
                  )}
                  {sec.heading && (
                    <h2 className="font-display text-3xl sm:text-5xl leading-[1.0] mb-3">
                      {sec.heading}
                    </h2>
                  )}
                  {sec.body && <p className="text-sm opacity-80 max-w-xl">{sec.body}</p>}
                </div>
                {sec.buttons && sec.buttons.length > 0 && (
                  <div className="flex flex-wrap gap-3">
                    {sec.buttons.map((btn, i) => (
                      <button
                        key={`${btn.label}-${i}`}
                        type="button"
                        onClick={() => {
                          const safe = sanitizeUrl(btn.link);
                          if (!safe) return;
                          if (safe.startsWith('http://') || safe.startsWith('https://')) {
                            window.open(safe, '_blank', 'noopener,noreferrer');
                          } else {
                            transitionTo(safe);
                          }
                        }}
                        className="px-5 py-3 bg-[#A78BFA] text-[#0D0A16] font-mono-arch text-xs uppercase tracking-[0.14em] hover:opacity-90 transition-opacity cursor-pointer"
                      >
                        {btn.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </section>
          );
        }

        // Default: editorial-media split
        return (
          <section
            key={sec.id}
            style={{ backgroundColor: bg }}
            className={`border-x-[8px] sm:border-x-[12px] md:border-x-[18px] border-[#242421] ${textCls} ${padClass} px-4 sm:px-6 md:px-14`}
          >
            <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
              <div className="lg:col-span-6">
                <div className="relative aspect-[16/10] w-full overflow-hidden border border-current/15 bg-[#141413]">
                  {sec.mediaType === 'video' && sec.videoUrl ? (
                    <ResolvedVideo
                      src={sec.videoUrl}
                      mobileSrc={sec.mobileVideoUrl}
                      poster={sec.posterUrl || sec.imageUrl}
                      className="w-full h-full object-cover"
                    />
                  ) : sec.imageUrl ? (
                    <ResolvedImage
                      src={sec.imageUrl}
                      alt={sec.heading || sec.label}
                      className="w-full h-full object-cover"
                    />
                  ) : null}
                </div>
              </div>
              <div className="lg:col-span-6">
                {sec.eyebrow && (
                  <div className="font-mono-arch text-xs uppercase tracking-[0.2em] text-[#A78BFA] mb-3">
                    {sec.eyebrow}
                  </div>
                )}
                {sec.heading && (
                  <SplitLines
                    lines={[sec.heading]}
                    as="h2"
                    className="font-display text-4xl sm:text-5xl leading-[1.02] mb-4"
                  />
                )}
                {sec.body && (
                  <SplitWords text={sec.body} className="text-sm md:text-base opacity-80 leading-relaxed mb-6" />
                )}
                {sec.buttons && sec.buttons.length > 0 && (
                  <div className="flex flex-wrap gap-3">
                    {sec.buttons.map((btn, i) => (
                      <button
                        key={`${btn.label}-${i}`}
                        type="button"
                        onClick={() => {
                          const safe = sanitizeUrl(btn.link);
                          if (!safe) return;
                          if (safe.startsWith('http://') || safe.startsWith('https://')) {
                            window.open(safe, '_blank', 'noopener,noreferrer');
                          } else {
                            transitionTo(safe);
                          }
                        }}
                        className="px-5 py-2.5 border border-current/30 font-mono-arch text-xs uppercase tracking-[0.14em] hover:border-[#A78BFA] transition-colors cursor-pointer"
                      >
                        {btn.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </section>
        );
      })}
    </>
  );
}
