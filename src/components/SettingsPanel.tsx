import {
  Eye,
  EyeOff,
  RefreshCw,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';
import {
  DEFAULT_GALAXY_SETTINGS,
  GROUP_ORDER,
  GROUP_TOKENS,
} from '../constants/designTokens';
import {
  FriendGroup,
  FriendNode,
  GalaxySettings,
  StarLabelMode,
} from '../types/galaxy';

interface SettingsPanelProps {
  settings: GalaxySettings;
  friends: FriendNode[];
  onUpdateSettings: (updater: (prev: GalaxySettings) => GalaxySettings) => void;
  onReshuffleOrbits: () => Promise<void>;
  onResetDemoGalaxy: () => Promise<void>;
  isOpen: boolean;
  onToggleOpen: () => void;
}

/**
 * `SettingsPanel` — Collapsible right-hand Figma HUD panel for tuning
 * 3D star luminosity, filament opacity, orbital drift, and constellation visibility.
 */
export function SettingsPanel({
  settings,
  friends,
  onUpdateSettings,
  onReshuffleOrbits,
  onResetDemoGalaxy,
  isOpen,
  onToggleOpen,
}: SettingsPanelProps) {
  const toggleGroupVisibility = (group: FriendGroup) => {
    onUpdateSettings((prev) => ({
      ...prev,
      visibleGroups: {
        ...prev.visibleGroups,
        [group]: !prev.visibleGroups[group],
      },
    }));
  };

  const setLabelMode = (mode: StarLabelMode) => {
    onUpdateSettings((prev) => ({ ...prev, labelMode: mode }));
  };

  if (!isOpen) {
    return (
      <button
        type="button"
        onClick={onToggleOpen}
        className="glass-panel pointer-events-auto fixed right-4 top-20 z-20 flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-xs font-medium text-slate-100 transition hover:border-white/25 hover:bg-slate-900/80 cursor-pointer"
        title="Open Observatory Settings"
      >
        <SlidersHorizontal className="h-4 w-4 text-purple-400" />
        <span>Settings</span>
      </button>
    );
  }

  return (
    <aside
      aria-label="Galaxy Visual Settings"
      className="glass-panel pointer-events-auto fixed right-4 top-20 max-h-[calc(100vh-10rem)] w-72 max-w-[calc(100vw-2rem)] z-20 flex flex-col rounded-2xl overflow-hidden transition-all duration-200"
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-white/[0.08] px-4 py-3.5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-purple-500/15 border border-purple-400/30">
            <SlidersHorizontal className="h-3.5 w-3.5 text-purple-300" />
          </div>
          <div>
            <h2 className="font-display text-sm font-semibold tracking-tight text-slate-100">
              Observatory Controls
            </h2>
            <p className="text-[11px] text-slate-400">
              Optics, filaments &amp; sectors
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onToggleOpen}
          className="rounded-lg p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-slate-200 cursor-pointer"
          title="Collapse settings"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Scrollable Body */}
      <div className="galaxy-scroll flex-1 overflow-y-auto px-4 py-3.5 space-y-5">
        {/* Section 1: Constellation Visibility */}
        <section className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Constellations
            </span>
            <span className="font-mono-tech text-[10px] text-slate-500">
              3 SECTORS
            </span>
          </div>

          <div className="space-y-1.5">
            {GROUP_ORDER.map((gKey) => {
              const tok = GROUP_TOKENS[gKey];
              const isVisible = settings.visibleGroups[gKey];
              const count = friends.filter((f) => f.group === gKey).length;

              return (
                <button
                  key={gKey}
                  type="button"
                  onClick={() => toggleGroupVisibility(gKey)}
                  className={`flex w-full items-center justify-between rounded-xl border px-3 py-2 text-left transition cursor-pointer ${
                    isVisible
                      ? 'border-white/10 bg-white/[0.04] hover:border-white/20'
                      : 'border-white/[0.04] bg-slate-950/40 opacity-50 hover:opacity-75'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{
                        backgroundColor: tok.hex,
                        boxShadow: isVisible ? tok.dotShadow : 'none',
                      }}
                    />
                    <div>
                      <div className="text-xs font-medium text-slate-100">
                        {tok.label}
                      </div>
                      <div className="text-[10px] text-slate-400">
                        {tok.constellationName} · {count} stars
                      </div>
                    </div>
                  </div>
                  {isVisible ? (
                    <Eye className="h-3.5 w-3.5 text-slate-300" />
                  ) : (
                    <EyeOff className="h-3.5 w-3.5 text-slate-500" />
                  )}
                </button>
              );
            })}
          </div>
        </section>

        {/* Section 2: Optical Sliders */}
        <section className="space-y-3.5 border-t border-white/[0.07] pt-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Celestial Optics
            </span>
            <button
              type="button"
              onClick={() => onUpdateSettings(() => DEFAULT_GALAXY_SETTINGS)}
              className="text-[10px] text-sky-400 hover:underline cursor-pointer"
            >
              Defaults
            </button>
          </div>

          {/* Star Corona Intensity */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-300">Star Glow &amp; Corona</span>
              <span className="font-mono-tech text-[11px] text-sky-300">
                {Math.round(settings.starGlowIntensity * 100)}%
              </span>
            </div>
            <input
              type="range"
              min="0.4"
              max="2.0"
              step="0.05"
              value={settings.starGlowIntensity}
              onChange={(e) =>
                onUpdateSettings((prev) => ({
                  ...prev,
                  starGlowIntensity: parseFloat(e.target.value),
                }))
              }
              className="galaxy-slider"
            />
          </div>

          {/* Constellation Filament Opacity */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-300">Filament Brilliance</span>
              <span className="font-mono-tech text-[11px] text-sky-300">
                {Math.round(settings.lineOpacity * 100)}%
              </span>
            </div>
            <input
              type="range"
              min="0.08"
              max="1.0"
              step="0.04"
              value={settings.lineOpacity}
              onChange={(e) =>
                onUpdateSettings((prev) => ({
                  ...prev,
                  lineOpacity: parseFloat(e.target.value),
                }))
              }
              className="galaxy-slider"
            />
          </div>

          {/* Orbital Auto-Rotate Speed */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-300">Orbital Drift Speed</span>
              <span className="font-mono-tech text-[11px] text-sky-300">
                {settings.autoRotateSpeed <= 0.01
                  ? 'PAUSED'
                  : `${settings.autoRotateSpeed.toFixed(2)}×`}
              </span>
            </div>
            <input
              type="range"
              min="0"
              max="1.8"
              step="0.05"
              value={settings.autoRotateSpeed}
              onChange={(e) =>
                onUpdateSettings((prev) => ({
                  ...prev,
                  autoRotateSpeed: parseFloat(e.target.value),
                }))
              }
              className="galaxy-slider"
            />
          </div>
        </section>

        {/* Section 3: Star Name Labels & Atmosphere */}
        <section className="space-y-3 border-t border-white/[0.07] pt-4">
          <span className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Star Labels &amp; Core
          </span>

          <div className="grid grid-cols-3 gap-1 rounded-xl border border-white/[0.08] bg-slate-950/55 p-1">
            {(
              [
                { id: 'interactive', label: 'Focus' },
                { id: 'always', label: 'All' },
                { id: 'hidden', label: 'None' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setLabelMode(opt.id)}
                className={`rounded-lg py-1 text-[11px] font-medium transition cursor-pointer ${
                  settings.labelMode === opt.id
                    ? 'bg-white/14 text-white shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Toggle switches */}
          <div className="space-y-2 pt-1">
            <label className="flex items-center justify-between text-xs text-slate-300 cursor-pointer">
              <span>Origin Star (“You” Core)</span>
              <button
                type="button"
                role="switch"
                aria-checked={settings.showOriginCore}
                onClick={() =>
                  onUpdateSettings((prev) => ({
                    ...prev,
                    showOriginCore: !prev.showOriginCore,
                  }))
                }
                className={`relative h-5 w-9 rounded-full transition cursor-pointer ${
                  settings.showOriginCore ? 'bg-sky-500' : 'bg-slate-700'
                }`}
              >
                <span
                  className={`absolute top-0.5 left-0.5 h-4 w-4 rounded-full bg-white transition-transform ${
                    settings.showOriginCore ? 'translate-x-4' : 'translate-x-0'
                  }`}
                />
              </button>
            </label>

            <label className="flex items-center justify-between text-xs text-slate-300 cursor-pointer">
              <span>Nebula Mist &amp; Deep Stars</span>
              <button
                type="button"
                role="switch"
                aria-checked={settings.showNebulaDust}
                onClick={() =>
                  onUpdateSettings((prev) => ({
                    ...prev,
                    showNebulaDust: !prev.showNebulaDust,
                  }))
                }
                className={`relative h-5 w-9 rounded-full transition cursor-pointer ${
                  settings.showNebulaDust ? 'bg-sky-500' : 'bg-slate-700'
                }`}
              >
                <span
                  className={`absolute top-0.5 left-0.5 h-4 w-4 rounded-full bg-white transition-transform ${
                    settings.showNebulaDust ? 'translate-x-4' : 'translate-x-0'
                  }`}
                />
              </button>
            </label>
          </div>
        </section>

        {/* Section 4: Layout Utilities */}
        <section className="space-y-2 border-t border-white/[0.07] pt-4">
          <span className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Constellation Geometry
          </span>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onReshuffleOrbits}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] px-2.5 py-2 text-[11px] font-medium text-slate-200 transition hover:border-white/20 hover:bg-white/[0.08] cursor-pointer"
              title="Re-seed 3D orbital coordinates"
            >
              <RefreshCw className="h-3.5 w-3.5 text-sky-400" />
              <span>Re-seed 3D</span>
            </button>
            <button
              type="button"
              onClick={onResetDemoGalaxy}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] px-2.5 py-2 text-[11px] font-medium text-slate-300 transition hover:border-amber-400/30 hover:text-amber-200 cursor-pointer"
              title="Restore initial 14-star demo galaxy"
            >
              <RotateCcw className="h-3.5 w-3.5 text-amber-400" />
              <span>Reset Demo</span>
            </button>
          </div>
          <p className="flex items-center gap-1.5 text-[10px] text-slate-500 pt-1">
            <Sparkles className="h-3 w-3 shrink-0 text-slate-400" />
            <span>Drag to orbit · Scroll to zoom · Right-drag to pan</span>
          </p>
        </section>
      </div>
    </aside>
  );
}
