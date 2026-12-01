import {
  FriendGroup,
  GalaxySettings,
  Vector3Tuple,
  WallpaperExportOptions,
} from '../types/galaxy';

/**
 * Figma Design System Specification — Constellation Group Palette
 * Three-way luminous harmony engineered for high contrast against #05070E deep space.
 */
export interface GroupDesignToken {
  id: FriendGroup;
  label: string;
  constellationName: string;
  tagline: string;
  /** Primary star core & filament hex */
  hex: string;
  /** Soft outer corona / halo hex */
  glowHex: string;
  /** Three.js numeric hex color */
  threeColor: number;
  /** Three.js numeric glow color */
  threeGlowColor: number;
  /** 3D sector centroid [x, y, z] around the central origin star */
  sectorCenter: Vector3Tuple;
  /** Tailwind utility classes for UI pills and badges */
  badgeBg: string;
  badgeBorder: string;
  badgeText: string;
  dotShadow: string;
}

export const GROUP_TOKENS: Record<FriendGroup, GroupDesignToken> = {
  school: {
    id: 'school',
    label: 'School',
    constellationName: 'Auriga Solis',
    tagline: 'Early roots, classroom adventures & nostalgic warmth',
    hex: '#F59E0B',
    glowHex: '#FDE68A',
    threeColor: 0xf59e0b,
    threeGlowColor: 0xfde68a,
    sectorCenter: [-26, 9, -8],
    badgeBg: 'bg-amber-500/15',
    badgeBorder: 'border-amber-400/40',
    badgeText: 'text-amber-300',
    dotShadow: '0 0 10px rgba(245, 158, 11, 0.85)',
  },
  college: {
    id: 'college',
    label: 'College',
    constellationName: 'Cygnus Nova',
    tagline: 'Late-night breakthroughs, campus horizons & discovery',
    hex: '#38BDF8',
    glowHex: '#BAE6FD',
    threeColor: 0x38bdf8,
    threeGlowColor: 0xbae6fd,
    sectorCenter: [25, 7, -10],
    badgeBg: 'bg-sky-400/15',
    badgeBorder: 'border-sky-400/40',
    badgeText: 'text-sky-300',
    dotShadow: '0 0 10px rgba(56, 189, 248, 0.85)',
  },
  hometown: {
    id: 'hometown',
    label: 'Hometown',
    constellationName: 'Lyra Domus',
    tagline: 'Neighborhood stargazing, lifelong anchors & home streets',
    hex: '#A855F7',
    glowHex: '#E9D5FF',
    threeColor: 0xa855f7,
    threeGlowColor: 0xe9d5ff,
    sectorCenter: [0, -16, 24],
    badgeBg: 'bg-purple-500/15',
    badgeBorder: 'border-purple-400/40',
    badgeText: 'text-purple-300',
    dotShadow: '0 0 10px rgba(168, 85, 247, 0.85)',
  },
};

export const GROUP_ORDER: FriendGroup[] = ['school', 'college', 'hometown'];

/** Default visual & simulation settings matching Figma HUD defaults */
export const DEFAULT_GALAXY_SETTINGS: GalaxySettings = {
  starGlowIntensity: 1.15,
  lineOpacity: 0.58,
  autoRotateSpeed: 0.35,
  labelMode: 'interactive',
  showOriginCore: true,
  showNebulaDust: true,
  visibleGroups: {
    school: true,
    college: true,
    hometown: true,
  },
};

/** Standard high-DPI wallpaper export presets */
export const WALLPAPER_PRESETS: Omit<
  WallpaperExportOptions,
  'includeWatermark' | 'customTitle'
>[] = [
  {
    label: '4K Desktop UHD (3840 × 2160)',
    width: 3840,
    height: 2160,
  },
  {
    label: 'QHD Studio Display (2560 × 1440)',
    width: 2560,
    height: 1440,
  },
  {
    label: 'Full HD Widescreen (1920 × 1080)',
    width: 1920,
    height: 1080,
  },
  {
    label: 'Mobile Lockscreen (1170 × 2532)',
    width: 1170,
    height: 2532,
  },
];

/**
 * Figma Design System Reference Tokens exposed in the Design System inspector modal
 */
export const FIGMA_DESIGN_SPEC = {
  frameName: 'Friendship Galaxy — Celestial Observatory v2.4',
  surfaces: [
    { name: 'Void Canvas', token: '--bg-void', hex: '#05070E', usage: 'Deep space 3D WebGL backdrop' },
    { name: 'Nebula Core', token: '--bg-nebula', hex: '#0B1021', usage: 'Radial atmospheric depth glow' },
    { name: 'Glass HUD', token: '--surface-glass', hex: 'rgba(13, 18, 34, 0.72)', usage: '20px blur floating sidebars' },
    { name: 'Hairline Rim', token: '--border-glass', hex: 'rgba(255, 255, 255, 0.09)', usage: '1px crisp celestial edge' },
  ],
  typography: [
    { role: 'Astronomical Display', family: 'Space Grotesk', weights: '600 / 700', sample: 'Auriga Solis · Cygnus Nova' },
    { role: 'HUD Controls & Lists', family: 'Inter', weights: '400 / 500 / 600', sample: 'Constellation Filters & Controls' },
    { role: 'Telemetry Coordinates', family: 'JetBrains Mono', weights: '400 / 500', sample: 'RA +25.4 · DEC +07.2 · MAG 4.8' },
  ],
};
