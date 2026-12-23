import { Check, Palette, Type, Upload } from 'lucide-react';
import { DesignSettings, useCms } from '../../data/cmsStore';
import { FONT_CATALOG, FONT_PRESETS, ensureGoogleFontsLoaded, getFontFamilyCss } from '../../lib/fontCatalog';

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

  const applyFontPreset = (displayFont: string, bodyFont: string, monoFont: string, label: string) => {
    ensureGoogleFontsLoaded([displayFont, bodyFont, monoFont]);
    updateDraft(
      (prev) => ({
        ...prev,
        design: { ...prev.design, displayFont, bodyFont, monoFont },
      }),
      `Applied global text style: ${label}`
    );
  };

  const applySingleFontEverywhere = (fontName: string) => {
    applyFontPreset(fontName, fontName, fontName, `${fontName} (All Text)`);
  };

  const isUnified =
    design.displayFont === design.bodyFont && design.bodyFont === design.monoFont;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2 font-mono-arch text-xs uppercase text-[#A78BFA]">
        <Palette className="w-4 h-4" />
        <span>Global Website Design &amp; Identity</span>
      </div>

      {/* Global Website Typography & Text Style */}
      <div className="border border-[#A78BFA]/45 bg-[#A78BFA]/5 p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-mono-arch text-[11px] uppercase text-[#242421] font-bold">
            <Type className="w-4 h-4 text-[#A78BFA]" />
            <span>Global Website Text Style (Applies to Every Character)</span>
          </div>
          <span className="font-mono-arch text-[10px] uppercase text-[#77746E]">
            Active: {isUnified ? `${design.bodyFont} (Unified)` : `${design.displayFont} / ${design.bodyFont} / ${design.monoFont}`}
          </span>
        </div>

        {/* One-Click Presets */}
        <div className="space-y-2">
          <div className="font-mono-arch text-[10px] uppercase text-[#77746E]">
            One-Click Text Style Presets
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {FONT_PRESETS.map((preset) => {
              const active =
                design.displayFont === preset.displayFont &&
                design.bodyFont === preset.bodyFont &&
                design.monoFont === preset.monoFont;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => applyFontPreset(preset.displayFont, preset.bodyFont, preset.monoFont, preset.label)}
                  className={`text-left border p-3 transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#242421] text-[#F4F2ED] border-[#A78BFA]'
                      : 'border-[#242421]/20 bg-[#F4F2ED] hover:border-[#A78BFA]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-sm font-semibold">{preset.label}</span>
                    {active && <Check className="w-3.5 h-3.5 text-[#A78BFA] shrink-0" />}
                  </div>
                  <div className="text-[11px] opacity-75 leading-snug">{preset.description}</div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Apply One Single Font Everywhere */}
        <div className="border-t border-[#242421]/15 pt-4 space-y-2">
          <label htmlFor="ask-unified-font" className="block font-mono-arch text-[10px] uppercase text-[#77746E]">
            Apply One Font to Entire Website (Headings, Body, Buttons, Nav, Map, 360° Tour &amp; Numbers)
          </label>
          <div className="flex flex-wrap items-center gap-2">
            <select
              id="ask-unified-font"
              value={isUnified ? design.bodyFont : ''}
              onChange={(e) => {
                if (e.target.value) applySingleFontEverywhere(e.target.value);
              }}
              className="flex-1 min-w-[200px] border border-[#242421]/25 px-3 py-2 text-sm bg-[#F4F2ED]"
            >
              <option value="">— Mixed font pairing —</option>
              {FONT_CATALOG.map((f) => (
                <option key={f.name} value={f.name}>
                  {f.label} ({f.category})
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => applySingleFontEverywhere('Montserrat')}
              className="px-4 py-2 bg-[#A78BFA] text-[#0D0A16] font-mono-arch text-[11px] uppercase font-bold cursor-pointer hover:opacity-90"
            >
              Set Montserrat Everywhere
            </button>
          </div>
        </div>

        {/* Custom Per-Role Font Selectors */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 border-t border-[#242421]/15 pt-4">
          <div>
            <label htmlFor="ask-display-font" className="block font-mono-arch text-[10px] uppercase text-[#77746E] mb-1">
              Headings &amp; Logo Font
            </label>
            <select
              id="ask-display-font"
              value={design.displayFont}
              onChange={(e) => {
                ensureGoogleFontsLoaded([e.target.value, design.bodyFont, design.monoFont]);
                setField('displayFont', e.target.value);
              }}
              className="w-full border border-[#242421]/25 px-3 py-2 text-sm bg-[#F4F2ED]"
            >
              {FONT_CATALOG.map((f) => (
                <option key={f.name} value={f.name}>
                  {f.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="ask-body-font" className="block font-mono-arch text-[10px] uppercase text-[#77746E] mb-1">
              Body &amp; Paragraphs Font
            </label>
            <select
              id="ask-body-font"
              value={design.bodyFont}
              onChange={(e) => {
                ensureGoogleFontsLoaded([design.displayFont, e.target.value, design.monoFont]);
                setField('bodyFont', e.target.value);
              }}
              className="w-full border border-[#242421]/25 px-3 py-2 text-sm bg-[#F4F2ED]"
            >
              {FONT_CATALOG.map((f) => (
                <option key={f.name} value={f.name}>
                  {f.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="ask-mono-font" className="block font-mono-arch text-[10px] uppercase text-[#77746E] mb-1">
              Buttons, Labels &amp; Metadata Font
            </label>
            <select
              id="ask-mono-font"
              value={design.monoFont}
              onChange={(e) => {
                ensureGoogleFontsLoaded([design.displayFont, design.bodyFont, e.target.value]);
                setField('monoFont', e.target.value);
              }}
              className="w-full border border-[#242421]/25 px-3 py-2 text-sm bg-[#F4F2ED]"
            >
              {FONT_CATALOG.map((f) => (
                <option key={f.name} value={f.name}>
                  {f.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Live Character Preview */}
        <div className="border border-[#242421]/20 bg-[#F4F2ED] p-4 space-y-2">
          <div
            className="text-[10px] uppercase tracking-[0.18em] text-[#A78BFA]"
            style={{ fontFamily: getFontFamilyCss(design.monoFont, 'Space Mono') }}
          >
            Live Typography Preview · 0123456789 · Est. 2020
          </div>
          <div
            className="text-3xl leading-tight"
            style={{ fontFamily: getFontFamilyCss(design.displayFont, 'Instrument Serif') }}
          >
            ASK <span className="italic">Architectural Studio</span>
          </div>
          <p
            className="text-sm text-[#77746E] leading-relaxed"
            style={{ fontFamily: getFontFamilyCss(design.bodyFont, 'Plus Jakarta Sans') }}
          >
            Thoughtful architecture designed around light, proportion, and quiet spatial clarity. Click &ldquo;Publish Changes&rdquo; above to make this text style live for all visitors.
          </p>
        </div>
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
