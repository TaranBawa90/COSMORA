/**
 * Domain & API Data Contracts for Friendship Galaxy.
 * Designed to map 1:1 with Python FastAPI / Pydantic models when connected
 * to a remote backend (e.g., `app/schemas/galaxy.py`).
 */

/** The three primary social constellations in the Friendship Galaxy */
export type FriendGroup = 'school' | 'college' | 'hometown';

/** 3D Cartesian coordinates [x, y, z] in astronomical scene units */
export type Vector3Tuple = [number, number, number];

/**
 * Represents an individual friend rendered as a star in 3D space.
 * Mirrors Python Pydantic `FriendNodeSchema`.
 */
export interface FriendNode {
  /** Unique identifier (UUID v4 or slug) */
  id: string;
  /** Display name of the friend */
  name: string;
  /** Social origin group determining star color & galactic sector */
  group: FriendGroup;
  /** Star luminosity / closeness magnitude on a 1–5 scale */
  magnitude: number;
  /** Optional short shared memory or stellar tag */
  note?: string;
  /** 3D position in the galaxy scene; computed deterministically if omitted by client */
  position: Vector3Tuple;
  /** ISO-8601 creation timestamp */
  createdAt: string;
}

/**
 * Represents an undirected friendship filament connecting two friend stars.
 * Mirrors Python Pydantic `FriendshipLinkSchema`.
 */
export interface FriendshipLink {
  /** Unique link identifier */
  id: string;
  /** Source friend ID */
  sourceId: string;
  /** Target friend ID */
  targetId: string;
  /** Normalized bond strength (0.2 to 1.0) influencing filament opacity */
  strength: number;
}

/** Complete graph payload returned by `GET /api/v1/galaxy` */
export interface GalaxyGraphData {
  friends: FriendNode[];
  links: FriendshipLink[];
  /** Metadata about storage source ('python-api' | 'local-storage') */
  source: 'python-api' | 'local-storage';
  lastSyncedAt: string;
}

/** Payload sent to `POST /api/v1/friends` when creating a new friend star */
export interface CreateFriendPayload {
  name: string;
  group: FriendGroup;
  magnitude: number;
  note?: string;
  /** Optional explicit friend IDs to connect this new star with */
  connectedFriendIds?: string[];
}

/** Star label display behavior in the 3D viewport */
export type StarLabelMode = 'interactive' | 'always' | 'hidden';

/** Camera pointer primary drag behavior */
export type CameraControlMode = 'orbit' | 'pan';

/**
 * Real-time visual and simulation parameters controlled by `SettingsPanel`.
 */
export interface GalaxySettings {
  /** Multiplier for star corona size & luminosity (0.3 – 2.0) */
  starGlowIntensity: number;
  /** Opacity of constellation connection lines (0.05 – 1.0) */
  lineOpacity: number;
  /** Ambient orbital rotation speed (0 = paused, up to 2.0) */
  autoRotateSpeed: number;
  /** Controls when floating HTML star names appear */
  labelMode: StarLabelMode;
  /** Show central "You / Polaris" origin star and radial threads */
  showOriginCore: boolean;
  /** Show deep-space nebula clouds & ambient background starfield */
  showNebulaDust: boolean;
  /** Per-constellation visibility toggles */
  visibleGroups: Record<FriendGroup, boolean>;
}

/** Resolution & framing options for exporting the galaxy as a wallpaper PNG */
export interface WallpaperExportOptions {
  width: number;
  height: number;
  label: string;
  /** Include subtle astronomical title & constellation legend watermark */
  includeWatermark: boolean;
  /** Galaxy title rendered when watermark is enabled */
  customTitle: string;
}

/** Live camera telemetry surfaced in the bottom HUD pill bar */
export interface CameraTelemetry {
  distance: number;
  azimuthDeg: number;
  polarDeg: number;
}

/** Imperative methods exposed by `GalaxyGraph` to parent HUD controls */
export interface GalaxyGraphHandle {
  zoomIn: () => void;
  zoomOut: () => void;
  resetCamera: () => void;
  focusOnFriend: (friendId: string) => void;
  exportWallpaperDataUrl: (options: WallpaperExportOptions) => Promise<string>;
  animateCollision: (payload: GalaxyCollisionPayload) => void;
  flyToPosition: (position: Vector3Tuple) => void;
}

/** Extended friend node for bridge stars in collision mode */
export interface BridgeFriendNode extends FriendNode {
  isBridgeStar: true;
  sourceGalaxyId?: string;
  targetGalaxyId?: string;
  memory?: string;
  bridgeLabel?: string;
}

/** Payload for galaxy collision animation */
export interface GalaxyCollisionPayload {
  mergedStars: (FriendNode | BridgeFriendNode)[];
  mergedLinks: FriendshipLink[];
  bridgeStars: BridgeFriendNode[];
  collisionText: string;
  friendCount?: number;
  mutualConnections?: string[];
  memory?: string;
}

/** QR session data for sharing */
export interface GalaxySession {
  sessionId: string;
  ownerName: string;
  friendCount: number;
  mode: 'collide' | 'claim';
}

/** Message type for conversations between friends */
export type MessageType = 'text' | 'voice' | 'photo' | 'reaction';

export interface Message {
  id: string;
  conversationId: string;
  senderId: string;
  senderName: string;
  type: MessageType;
  content: string;
  timestamp: string;
  read: boolean;
}

export interface Conversation {
  id: string;
  participants: string[];
  participantNames: Record<string, string>;
  lastMessage: string;
  lastMessageTime: string;
  unreadCount: number;
}

/** Memory entry for preserving special moments */
export interface Memory {
  id: string;
  title: string;
  description?: string;
  photos?: string[];
  voiceNote?: string;
  date: string;
  associatedFriendIds: string[];
  associatedConstellationId?: string;
  createdAt: string;
  updatedAt: string;
}

/** Voice note recording state */
export interface VoiceNote {
  id: string;
  recording?: string;
  duration: number;
  timestamp: string;
}
