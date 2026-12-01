import { useEffect, useState } from 'react';
import { Check, Download, Image as ImageIcon, Loader2, Sparkles, X } from 'lucide-react';
import { WALLPAPER_PRESETS } from '../constants/designTokens';
import { WallpaperExportOptions } from '../types/galaxy';

interface WallpaperModalProps {
  isOpen: boolean;
  onClose: () => void;
  onRenderWallpaper: (options: WallpaperExportOptions) => Promise<string>;
}

/**
 * `WallpaperModal` — Studio dialog for rendering & downloading crisp high-DPI
 * desktop or mobile wallpapers directly from the Three.js WebGL galaxy scene.
 */
export function WallpaperModal({
  isOpen,
  onClose,
  onRenderWallpaper,
}: WallpaperModalProps) {
  const [presetIndex, setPresetIndex] = useState(0); // Default 4K UHD
  const [includeWatermark, setIncludeWatermark] = useState(true);
  const [customTitle, setCustomTitle] = useState('MY FRIENDSHIP GALAXY');
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [downloaded, setDownloaded] = useState(false);

  const selectedPreset = WALLPAPER_PRESETS[presetIndex];

  // Generate live preview thumbnail at 50% scale for snappy interactive updates
  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;

    const generatePreview = async () => {
      setIsGenerating(true);
      try {
        const previewScale = selectedPreset.width > 2000 ? 0.45 : 0.65;
        const url = await onRenderWallpaper({
          width: Math.round(selectedPreset.width * previewScale),
          height: Math.round(selectedPreset.height * previewScale),
          label: selectedPreset.label,
          includeWatermark,
          customTitle,
        });
        if (!cancelled) {
          setPreviewUrl(url);
        }
      } catch (err) {
        console.error('Wallpaper preview error:', err);
      } finally {
        if (!cancelled) setIsGenerating(false);
      }
    };

    const timer = setTimeout(generatePreview, 120);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [isOpen, presetIndex, includeWatermark, customTitle, onRenderWallpaper, selectedPreset]);

  if (!isOpen) return null;

  const handleDownloadFullRes = async () => {
    setIsGenerating(true);
    try {
      const dataUrl = await onRenderWallpaper({
        width: selectedPreset.width,
        height: selectedPreset.height,
        label: selectedPreset.label,
        includeWatermark,
        customTitle,
      });

      const link = document.createElement('a');
      const slug = (customTitle || 'friendship-galaxy')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');
      link.download = `${slug || 'friendship-galaxy'}-${selectedPreset.width}x${selectedPreset.height}.png`;
      link.href = dataUrl;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      setDownloaded(true);
      setTimeout(() => setDownloaded(false), 2600);
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-md"
      onClick={onClose}
    >
      <div
        className="glass-panel-elevated w-full max-w-2xl rounded-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-500/15 border border-sky-400/30">
              <ImageIcon className="h-4 w-4 text-sky-300" />
            </div>
            <div>
              <h3 className="font-display text-base font-semibold text-white">
                Export Constellation Wallpaper
              </h3>
              <p className="text-xs text-slate-400">
                High-resolution PNG captured from your current 3D camera angle
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white transition cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Content */}
        <div className="grid gap-5 p-6 md:grid-cols-12">
          {/* Live Rendered Preview */}
          <div className="md:col-span-7 flex flex-col items-center justify-center rounded-xl border border-white/10 bg-[#05070E] p-3 min-h-[230px] relative overflow-hidden">
            {previewUrl ? (
              <img
                src={previewUrl}
                alt="Galaxy Wallpaper Preview"
                className="max-h-64 w-auto rounded-lg object-contain shadow-2xl border border-white/10"
              />
            ) : (
              <div className="flex flex-col items-center gap-2 text-slate-400">
                <Loader2 className="h-6 w-6 animate-spin text-sky-400" />
                <span className="text-xs">Rendering starfield...</span>
              </div>
            )}
            <span className="mt-2.5 font-mono-tech text-[11px] text-slate-400">
              {selectedPreset.width} × {selectedPreset.height} px · 32-bit PNG
            </span>
          </div>

          {/* Options Column */}
          <div className="md:col-span-5 flex flex-col justify-between space-y-4">
            <div className="space-y-3.5">
              <div>
                <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Target Resolution
                </label>
                <div className="space-y-1.5">
                  {WALLPAPER_PRESETS.map((preset, idx) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => setPresetIndex(idx)}
                      className={`flex w-full items-center justify-between rounded-xl border px-3 py-2 text-left text-xs transition cursor-pointer ${
                        presetIndex === idx
                          ? 'border-sky-400/50 bg-sky-500/15 text-white'
                          : 'border-white/[0.08] bg-white/[0.03] text-slate-300 hover:border-white/20'
                      }`}
                    >
                      <span className="font-medium">{preset.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2 border-t border-white/[0.08] pt-3">
                <label className="flex items-center justify-between text-xs text-slate-200 cursor-pointer">
                  <span>Include Constellation Legend</span>
                  <input
                    type="checkbox"
                    checked={includeWatermark}
                    onChange={(e) => setIncludeWatermark(e.target.checked)}
                    className="h-4 w-4 accent-sky-500 rounded cursor-pointer"
                  />
                </label>

                {includeWatermark && (
                  <input
                    type="text"
                    value={customTitle}
                    onChange={(e) => setCustomTitle(e.target.value)}
                    maxLength={42}
                    placeholder="Custom wallpaper title..."
                    className="w-full rounded-lg border border-white/10 bg-slate-950/75 px-3 py-1.5 text-xs text-slate-100 placeholder-slate-500 outline-none focus:border-sky-400/50"
                  />
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={handleDownloadFullRes}
              disabled={isGenerating}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-sky-500 via-indigo-500 to-purple-500 px-4 py-2.5 text-xs font-semibold text-white shadow-lg shadow-sky-500/25 transition hover:brightness-110 disabled:opacity-50 cursor-pointer"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Rendering UHD PNG...</span>
                </>
              ) : downloaded ? (
                <>
                  <Check className="h-4 w-4 text-emerald-200" />
                  <span>Wallpaper Saved!</span>
                </>
              ) : (
                <>
                  <Download className="h-4 w-4" />
                  <span>Download PNG Wallpaper</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Footer tip */}
        <div className="flex items-center gap-2 border-t border-white/[0.07] bg-white/[0.02] px-6 py-2.5 text-[11px] text-slate-400">
          <Sparkles className="h-3.5 w-3.5 text-amber-400 shrink-0" />
          <span>
            Tip: Orbit, zoom, or pan the 3D galaxy first to frame your favorite constellation angle before exporting.
          </span>
        </div>
      </div>
    </div>
  );
}
