import { Palette, Upload } from 'lucide-react';
import { DesignSettings, useCms } from '../../data/cmsStore';

export function AdminDesignPanel() {
  const { draft, updateDraft, uploadMediaAsset } = useCms();
  const design = draft.design;

  const setField = <K extends keyof DesignSettings>(key: K, val: DesignSettings[K]) => {
    updateDraft(
      (prev) => ({
        ...prev,
        design: { ...prev.design, [key]: val },
      }),
      `Updated global design: ${String(key)}`
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2 font-mono-arch text-xs uppercase text-[#A78BFA]">
        <Palette className="w-4 h-4" />
        <span>Global Website Design &amp; Identity</span>
      </div>

      {/* Logo & Identity */}
      <div className="border border-[#242421]/20 p-5 space-y-4">
        <div className="font-mono-arch text-[11px] uppercase text-[#77746E]">
          Studio Logo &amp; Wordmark
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block font-mono-arch text-[10px] uppercase text-[#77746E] mb-1">
              Primary Mark
            </label>
            <input
              type="text"
              value={design.logoText}
              onChange={(e) => setField('logoText', e.target.value)}
              className="w-full border border-[#242421]/25 px-3 py-2 text-sm bg-transparent"
            />
          </div>
          <div>
            <label className="block font-mono-arch text-[10px] uppercase text-[#77746E] mb-1">
              Subtitle (Italic)
            </label>
            <input
              type="text"
              value={design.logoItalic}
              onChange={(e) => setField('logoItalic', e.target.value)}
              className="w-full border border-[#242421]/25 px-3 py-2 text-sm bg-transparent"
            />
          </div>
          <div className="flex items-end">
            <label className="inline-flex items-center gap-2 px-3 py-2 border border-[#242421]/30 font-mono-arch text-[10px] uppercase cursor-pointer hover:border-[#A78BFA]">
              <Upload className="w-3.5 h-3.5" />
              <span>Upload Custom Logo</span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  const asset = await uploadMediaAsset(file, 'general');
                  setField('logoImageUrl', asset.url);
                }}
              />
            </label>
          </div>
        </div>
      </div>

      {/* Color Palette */}
      <div className="border border-[#242421]/20 p-5 space-y-4">
        <div className="font-mono-arch text-[11px] uppercase text-[#77746E]">
          Color Palette (Light Mode)
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {(
            [
              ['bgWarm', 'Warm Background'],
              ['bgStone', 'Stone Surface'],
              ['inkCharcoal', 'Primary Ink'],
              ['accentPurple', 'Studio Accent'],
            ] as [keyof DesignSettings, string][]
          ).map(([key, label]) => (
            <div key={key}>
              <label className="block font-mono-arch text-[10px] uppercase text-[#77746E] mb-1">
                {label}
              </label>
              <div className="flex items-center gap-2 border border-[#242421]/25 p-1.5">
                <input
                  type="color"
                  value={String(design[key])}
                  onChange={(e) => setField(key, e.target.value as never)}
                  className="h-7 w-9 cursor-pointer bg-transparent border-0"
                />
                <span className="font-mono-arch text-xs">{String(design[key])}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Layout, Spacing & Chrome */}
      <div className="border border-[#242421]/20 p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div>
          <label className="block font-mono-arch text-[10px] uppercase text-[#77746E] mb-1">
            Global Spacing
          </label>
          <select
            value={design.sectionSpacing}
            onChange={(e) => setField('sectionSpacing', e.target.value as DesignSettings['sectionSpacing'])}
            className="w-full border border-[#242421]/25 px-3 py-2 text-sm bg-[#F4F2ED]"
          >
            <option value="compact">Compact</option>
            <option value="normal">Normal</option>
            <option value="spacious">Spacious</option>
          </select>
        </div>

        <div>
          <label className="block font-mono-arch text-[10px] uppercase text-[#77746E] mb-1">
            Button Corners
          </label>
          <select
            value={design.buttonRadius}
            onChange={(e) => setField('buttonRadius', e.target.value as DesignSettings['buttonRadius'])}
            className="w-full border border-[#242421]/25 px-3 py-2 text-sm bg-[#F4F2ED]"
          >
            <option value="0px">Sharp Architectural (0px)</option>
            <option value="4px">Subtle (4px)</option>
            <option value="9999px">Pill (Rounded)</option>
          </select>
        </div>

        <label className="flex items-center gap-2 font-mono-arch text-xs cursor-pointer pt-5">
          <input
            type="checkbox"
            checked={design.showLoadingScreen}
            onChange={(e) => setField('showLoadingScreen', e.target.checked)}
          />
          <span>Show Intro Loading Screen</span>
        </label>

        <label className="flex items-center gap-2 font-mono-arch text-xs cursor-pointer pt-5">
          <input
            type="checkbox"
            checked={design.showFooter}
            onChange={(e) => setField('showFooter', e.target.checked)}
          />
          <span>Show Global Footer</span>
        </label>
      </div>
    </div>
  );
}
