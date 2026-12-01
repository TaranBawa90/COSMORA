import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Compass,
  Download,
  Hand,
  Maximize2,
  Minimize2,
  Orbit,
  Palette,
  RotateCcw,
  Share2,
  Sparkles,
  Star,
  Users,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { DesignSpecModal } from './components/DesignSpecModal';
import { FriendListPanel } from './components/FriendListPanel';
import { GalaxyGraph } from './components/GalaxyGraph';
import { GalaxyCollisionOverlay } from './components/GalaxyCollisionOverlay';
import { QRInviteModal } from './components/QRInviteModal';
import { SettingsPanel } from './components/SettingsPanel';
import { WallpaperModal } from './components/WallpaperModal';
import { generateQRCodeDataUrl } from './utils/qrCode';
import {
  DEFAULT_GALAXY_SETTINGS,
  GROUP_ORDER,
  GROUP_TOKENS,
} from './constants/designTokens';
import {
  addFriendStar,
  fetchGalaxyGraph,
  removeFriendStar,
  resetDemoGalaxy,
  reshuffleGalaxyLayout,
  updateFriendConnections,
} from './services/galaxyApi';
import {
  createGalaxySession,
  fetchGalaxyBySessionId,
  initiateGalaxyCollision,
  acceptGalaxyCollision,
  getPendingInteractions,
} from './services/galaxyCollisionApi';
import {
  BridgeFriendNode,
  CameraControlMode,
  CameraTelemetry,
  CreateFriendPayload,
  FriendNode,
  FriendshipLink,
  GalaxyGraphHandle,
  GalaxySession,
  GalaxySettings,
  WallpaperExportOptions,
} from './types/galaxy';

/**
 * Root `App` component orchestrating the Friendship Galaxy 3D Observatory.
 * Connects the modular Three.js `GalaxyGraph`, `FriendListPanel`, `SettingsPanel`,
 * and `WallpaperModal` via the Python-ready `galaxyApi` service adapter.
 */
export function App() {
  const galaxyRef = useRef<GalaxyGraphHandle | null>(null);

  // Graph data state synced through `galaxyApi`
  const [friends, setFriends] = useState<FriendNode[]>([]);
  const [links, setLinks] = useState<FriendshipLink[]>([]);
  const [dataSource, setDataSource] = useState<'python-api' | 'local-storage'>(
    'local-storage'
  );

  // Galaxy visual & camera interaction state
  const [settings, setSettings] = useState<GalaxySettings>(DEFAULT_GALAXY_SETTINGS);
  const [controlMode, setControlMode] = useState<CameraControlMode>('orbit');
  const [selectedFriendId, setSelectedFriendId] = useState<string | null>(null);
  const [hoveredFriendId, setHoveredFriendId] = useState<string | null>(null);
  const [telemetry, setTelemetry] = useState<CameraTelemetry>({
    distance: 82,
    azimuthDeg: 0,
    polarDeg: 72,
  });

  // Responsive HUD panel visibility
  const [isLeftPanelOpen, setIsLeftPanelOpen] = useState<boolean>(
    () => typeof window !== 'undefined' && window.innerWidth >= 900
  );
  const [isRightPanelOpen, setIsRightPanelOpen] = useState<boolean>(
    () => typeof window !== 'undefined' && window.innerWidth >= 1180
  );
  const [zenMode, setZenMode] = useState(false);

  // Modals & toast feedback
  const [isWallpaperModalOpen, setIsWallpaperModalOpen] = useState(false);
  const [isDesignSpecOpen, setIsDesignSpecOpen] = useState(false);
  const [isQRInviteModalOpen, setIsQRInviteModalOpen] = useState(false);
  const [isCollisionOverlayOpen, setIsCollisionOverlayOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Multiplayer / QR collision state
  const [myGalaxySession, setMyGalaxySession] = useState<GalaxySession | null>(null);
  const [pendingInteraction, setPendingInteraction] = useState<{
    type: 'collide' | 'claim';
    sessionId: string;
    sender: string;
    mode: 'collide' | 'claim';
    memory?: string;
    mutualConnections?: string[];
  } | null>(null);
  const [qrCodeDataUrl, setQrCodeDataUrl] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = setTimeout(() => setToastMessage(null), 3000);
    return () => clearTimeout(timer);
  }, [toastMessage]);

  // Initialize galaxy session on mount
  useEffect(() => {
    const initSession = async () => {
      const session = await createGalaxySession('collide', 'Friendship Galaxy');
      setMyGalaxySession(session);

      // Generate QR code
      const inviteData = {
        sessionId: session.sessionId,
        mode: session.mode as 'collide' | 'claim',
        ownerName: session.ownerName,
        inviteUrl: `https://yourdomain.com/galaxy?session=${session.sessionId}`
      };
      const dataUrl = await generateQRCodeDataUrl(JSON.stringify(inviteData));
      setQrCodeDataUrl(dataUrl);
    };

    initSession();
  }, []);

  // Check for pending interactions
  useEffect(() => {
    const checkPending = async () => {
      const pending = await getPendingInteractions();
      if (pending && pending.length > 0) {
        const latest = pending[0];
        setPendingInteraction({
          type: latest.type,
          sessionId: latest.id,
          sender: latest.from.name,
          mode: latest.type,
          memory: latest.memory,
          mutualConnections: latest.mutualConnections
        });
      }
    };

    checkPending();

    // Poll every 5 seconds for new interactions
    const interval = setInterval(checkPending, 5000);
    return () => clearInterval(interval);
  }, []);

  // Initial load from Python API or local storage fallback
  useEffect(() => {
    let mounted = true;
    fetchGalaxyGraph().then((data) => {
      if (!mounted) return;
      setFriends(data.friends);
      setLinks(data.links);
      setDataSource(data.source);
    });
    return () => {
      mounted = false;
    };
  }, []);

  // Selected friend & its connected neighbor stars for the floating inspector card
  const selectedFriend = useMemo(
    () => friends.find((f) => f.id === selectedFriendId) || null,
    [friends, selectedFriendId]
  );

  const selectedFriendNeighbors = useMemo(() => {
    if (!selectedFriend) return [];
    const neighborIds = new Set<string>();
    for (const l of links) {
      if (l.sourceId === selectedFriend.id) neighborIds.add(l.targetId);
      if (l.targetId === selectedFriend.id) neighborIds.add(l.sourceId);
    }
    return friends.filter((f) => neighborIds.has(f.id));
  }, [selectedFriend, links, friends]);

  // Handlers wired to `galaxyApi`
  const handleSelectAndFocusFriend = useCallback((friendId: string) => {
    setSelectedFriendId(friendId);
    galaxyRef.current?.focusOnFriend(friendId);
  }, []);

  const handleAddFriend = useCallback(
    async (payload: CreateFriendPayload) => {
      const prevIds = new Set(friends.map((f) => f.id));
      const updated = await addFriendStar(payload);
      setFriends(updated.friends);
      setLinks(updated.links);
      setDataSource(updated.source);

      // Automatically select & fly camera to the newly ignited friend star
      const added = updated.friends.find((f) => !prevIds.has(f.id));
      if (added) {
        setSelectedFriendId(added.id);
        setTimeout(() => {
          galaxyRef.current?.focusOnFriend(added.id);
        }, 80);
        showToast(
          `Ignited ${added.name} in ${GROUP_TOKENS[added.group].label} constellation`
        );
      }
    },
    [friends, showToast]
  );

  const handleDeleteFriend = useCallback(
    async (friendId: string) => {
      const target = friends.find((f) => f.id === friendId);
      const updated = await removeFriendStar(friendId);
      setFriends(updated.friends);
      setLinks(updated.links);
      if (selectedFriendId === friendId) {
        setSelectedFriendId(null);
      }
      if (target) {
        showToast(`Removed ${target.name} from galaxy`);
      }
    },
    [friends, selectedFriendId, showToast]
  );

  const handleUpdateConnections = useCallback(
    async (friendId: string, connectedIds: string[]) => {
      const updated = await updateFriendConnections(friendId, connectedIds);
      setFriends(updated.friends);
      setLinks(updated.links);
    },
    []
  );

  const handleReshuffleOrbits = useCallback(async () => {
    const updated = await reshuffleGalaxyLayout(Date.now());
    setFriends(updated.friends);
    setLinks(updated.links);
    showToast('Re-seeded 3D constellation orbital geometry');
  }, [showToast]);

  const handleResetDemoGalaxy = useCallback(async () => {
    const updated = await resetDemoGalaxy();
    setFriends(updated.friends);
    setLinks(updated.links);
    setSelectedFriendId(null);
    galaxyRef.current?.resetCamera();
    showToast('Restored 14-star observatory constellation');
  }, [showToast]);

  const handleRenderWallpaper = useCallback(
    async (options: WallpaperExportOptions): Promise<string> => {
      if (!galaxyRef.current) {
        throw new Error('Galaxy renderer unavailable');
      }
      return galaxyRef.current.exportWallpaperDataUrl(options);
    },
    []
  );

  // Multiplayer handlers
  const handleQRInvite = useCallback((mode: 'collide' | 'claim') => {
    setIsQRInviteModalOpen(false);

    if (myGalaxySession) {
      initiateGalaxyCollision('', mode).catch(console.error);
    }
  }, [myGalaxySession]);

  const handleAcceptCollision = useCallback(async () => {
    if (!pendingInteraction) return;

    setIsCollisionOverlayOpen(true);

    const result = await acceptGalaxyCollision(pendingInteraction.sessionId);

    if (result.success && result.type === 'collide' && result.mergedData?.bridgeStars) {
      // Merge the galaxies with bridge stars
      const allStars: (FriendNode | BridgeFriendNode)[] = [
        ...friends as FriendNode[],
        ...(result.mergedData.stars as (FriendNode | BridgeFriendNode)[]),
        ...result.mergedData.bridgeStars
      ];
      setFriends(allStars as FriendNode[]);
      setLinks([...links, ...result.mergedData.links as FriendshipLink[]]);
      showToast(`Merged galaxies with ${pendingInteraction.sender}!`);
    }

    setIsCollisionOverlayOpen(false);
    setPendingInteraction(null);
  }, [pendingInteraction, friends, links, showToast]);

  // Effect for URL parameters - check if user opened via QR link
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const sessionId = params.get('session');
    const mode = params.get('mode') as 'collide' | 'claim' | null;

    if (sessionId && mode) {
      // Fetch the galaxy info and prepare interaction
      (async () => {
        const galaxyData = await fetchGalaxyBySessionId(sessionId);
        if (!galaxyData) {
          showToast('Galaxy not found');
          return;
        }

        // Create an invite entry
        const inviteData = {
          type: mode,
          sessionId,
          sender: galaxyData.session.ownerName,
          mode,
          mutualConnections: []
        };

        setPendingInteraction(inviteData);
      })();
    }
  }, []);

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#05070E] text-slate-100">
      {/* 1. Full-Viewport 3D Three.js Star Network Canvas */}
      <GalaxyGraph
        ref={galaxyRef}
        friends={friends}
        links={links}
        settings={settings}
        controlMode={controlMode}
        selectedFriendId={selectedFriendId}
        hoveredFriendId={hoveredFriendId}
        onSelectFriend={setSelectedFriendId}
        onHoverFriend={setHoveredFriendId}
        onTelemetryChange={setTelemetry}
      />

      {/* 2. Floating Top Observatory Header Bar */}
      <header className="pointer-events-none fixed top-0 left-0 right-0 z-30 flex items-center justify-between gap-3 px-4 py-3.5">
        {/* Brand Identity + Live Three-Group Legend Pills */}
        <div className="pointer-events-auto flex items-center gap-3">
          <div className="glass-panel flex items-center gap-3 rounded-2xl px-3.5 py-2">
            <div className="relative flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-sky-400/25 via-indigo-500/20 to-purple-500/25 border border-white/15">
              <Sparkles className="h-4 w-4 text-sky-300" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-display text-sm sm:text-base font-bold tracking-tight text-white">
                  Friendship Galaxy
                </h1>
                <span className="hidden sm:inline-block font-mono-tech rounded-md bg-white/[0.08] px-1.5 py-0.5 text-[10px] text-slate-300">
                  {friends.length} STARS · {links.length} LINES
                </span>
              </div>
              <p className="hidden md:block text-[11px] text-slate-400">
                3D Social Constellation Observatory
              </p>
            </div>
          </div>

          {/* Interactive Three-Group Color Legend Bar */}
          <div className="glass-panel hidden xl:flex items-center gap-1.5 rounded-2xl px-2.5 py-1.5">
            {GROUP_ORDER.map((gKey) => {
              const tok = GROUP_TOKENS[gKey];
              const visible = settings.visibleGroups[gKey];
              const count = friends.filter((f) => f.group === gKey).length;
              return (
                <button
                  key={gKey}
                  type="button"
                  onClick={() =>
                    setSettings((prev) => ({
                      ...prev,
                      visibleGroups: {
                        ...prev.visibleGroups,
                        [gKey]: !prev.visibleGroups[gKey],
                      },
                    }))
                  }
                  className={`flex items-center gap-1.5 rounded-xl px-2.5 py-1 text-xs font-medium transition cursor-pointer ${
                    visible
                      ? 'bg-white/[0.06] text-slate-100 hover:bg-white/12'
                      : 'opacity-45 text-slate-400 hover:opacity-75'
                  }`}
                  title={`Toggle ${tok.label} (${tok.constellationName})`}
                >
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{
                      backgroundColor: tok.hex,
                      boxShadow: visible ? tok.dotShadow : 'none',
                    }}
                  />
                  <span>{tok.label}</span>
                  <span className="font-mono-tech text-[10px] text-slate-400">
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Top-Right Actions: Figma/Python Spec, Primary Export, QR Share */}
        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIsDesignSpecOpen(true)}
            className="glass-panel hidden sm:flex items-center gap-2 rounded-xl px-3 py-2.5 text-xs font-medium text-slate-200 transition hover:border-white/25 hover:text-white cursor-pointer"
            title="Inspect Figma Design Tokens & Python FastAPI Contract"
          >
            <Palette className="h-3.5 w-3.5 text-purple-300" />
            <span className="hidden md:inline">Figma &amp; API Spec</span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (qrCodeDataUrl) {
                // Share via Web Share API or open QR modal
                if (navigator.share) {
                  navigator.share({
                    title: 'Friendship Galaxy',
                    text: 'Join my galaxy!',
                    url: myGalaxySession
                      ? `https://yourdomain.com/galaxy?session=${myGalaxySession.sessionId}`
                      : undefined
                  }).catch(console.error);
                } else {
                  setIsQRInviteModalOpen(true);
                }
              } else {
                setIsQRInviteModalOpen(true);
              }
            }}
            className="glass-panel flex items-center gap-2 rounded-xl px-3 py-2.5 text-xs font-medium text-slate-200 transition hover:border-white/25 hover:text-white cursor-pointer"
            title="Share Galaxy via QR Code"
          >
            <Share2 className="h-3.5 w-3.5 text-pink-300" />
            <span className="hidden sm:inline">Share Galaxy</span>
          </button>

          <button
            type="button"
            onClick={() => setIsWallpaperModalOpen(true)}
            className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-sky-500 via-indigo-500 to-purple-500 px-4 py-2.5 text-xs font-semibold text-white shadow-lg shadow-sky-500/25 border border-white/20 transition hover:brightness-110 active:scale-[0.99] cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export Wallpaper</span>
          </button>
        </div>
      </header>

      {/* 3. Modular Left Panel (Friend List & Add Friend) */}
      {!zenMode && (
        <FriendListPanel
          friends={friends}
          links={links}
          selectedFriendId={selectedFriendId}
          onSelectAndFocusFriend={handleSelectAndFocusFriend}
          onHoverFriend={setHoveredFriendId}
          onAddFriend={handleAddFriend}
          onDeleteFriend={handleDeleteFriend}
          onUpdateConnections={handleUpdateConnections}
          isOpen={isLeftPanelOpen}
          onToggleOpen={() => setIsLeftPanelOpen((v) => !v)}
        />
      )}

      {/* 4. Modular Right Panel (Galaxy Visual & Orbital Settings) */}
      {!zenMode && (
        <SettingsPanel
          settings={settings}
          friends={friends}
          onUpdateSettings={setSettings}
          onReshuffleOrbits={handleReshuffleOrbits}
          onResetDemoGalaxy={handleResetDemoGalaxy}
          isOpen={isRightPanelOpen}
          onToggleOpen={() => setIsRightPanelOpen((v) => !v)}
        />
      )}

      {/* 5. Selected Star Floating Telemetry Card (Above Bottom Camera Bar) */}
      {selectedFriend && !zenMode && (
        <div className="pointer-events-auto fixed bottom-20 left-1/2 z-20 w-[22rem] max-w-[calc(100vw-2rem)] -translate-x-1/2 animate-in fade-in slide-in-from-bottom-2 duration-200">
          <div className="glass-panel-elevated rounded-2xl p-3.5">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className="h-3 w-3 shrink-0 rounded-full"
                  style={{
                    backgroundColor: GROUP_TOKENS[selectedFriend.group].hex,
                    boxShadow: GROUP_TOKENS[selectedFriend.group].dotShadow,
                  }}
                />
                <div className="min-w-0">
                  <h3 className="font-display truncate text-sm font-semibold text-white">
                    {selectedFriend.name}
                  </h3>
                  <div className="flex items-center gap-2 text-[11px] text-slate-400">
                    <span
                      style={{ color: GROUP_TOKENS[selectedFriend.group].hex }}
                      className="font-medium"
                    >
                      {GROUP_TOKENS[selectedFriend.group].label}
                    </span>
                    <span>·</span>
                    <span className="font-mono-tech text-[10px]">
                      [{selectedFriend.position[0]}, {selectedFriend.position[1]},{' '}
                      {selectedFriend.position[2]}]
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1">
                <div
                  className="flex items-center gap-0.5 rounded-md bg-amber-400/10 px-1.5 py-0.5 text-[10px] font-medium text-amber-300"
                  title="Star Magnitude"
                >
                  <Star className="h-2.5 w-2.5 fill-amber-400 text-amber-400" />
                  <span className="font-mono-tech">{selectedFriend.magnitude}.0</span>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedFriendId(null)}
                  className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white transition cursor-pointer"
                  title="Deselect star"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {selectedFriend.note && (
              <p className="mt-2 text-xs text-slate-300 leading-relaxed">
                “{selectedFriend.note}”
              </p>
            )}

            {/* Connected Constellation Friends — Click to Fly Along Filament */}
            {selectedFriendNeighbors.length > 0 && (
              <div className="mt-2.5 border-t border-white/[0.08] pt-2">
                <span className="mb-1.5 block text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Connected Stars ({selectedFriendNeighbors.length})
                </span>
                <div className="flex flex-wrap gap-1">
                  {selectedFriendNeighbors.map((nb) => {
                    const nbTok = GROUP_TOKENS[nb.group];
                    return (
                      <button
                        key={nb.id}
                        type="button"
                        onClick={() => handleSelectAndFocusFriend(nb.id)}
                        onMouseEnter={() => setHoveredFriendId(nb.id)}
                        onMouseLeave={() => setHoveredFriendId(null)}
                        className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.05] px-2 py-0.5 text-[11px] text-slate-200 transition hover:border-white/25 hover:bg-white/12 cursor-pointer"
                      >
                        <span
                          className="h-1.5 w-1.5 rounded-full"
                          style={{ backgroundColor: nbTok.hex }}
                        />
                        <span>{nb.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 6. Bottom-Center Camera Zoom, Pan & Telemetry HUD Pill Bar */}
      <div className="pointer-events-auto fixed bottom-4 left-1/2 z-30 -translate-x-1/2">
        <div className="glass-panel flex items-center gap-1 rounded-full px-2.5 py-1.5">
          {/* Orbit vs Pan primary pointer mode */}
          <div className="flex items-center rounded-full bg-slate-950/65 p-0.5 border border-white/[0.07]">
            <button
              type="button"
              onClick={() => setControlMode('orbit')}
              className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium transition cursor-pointer ${
                controlMode === 'orbit'
                  ? 'bg-sky-500/25 text-sky-200 border border-sky-400/35'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
              title="Left-drag to Orbit 3D Galaxy"
            >
              <Orbit className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Orbit</span>
            </button>
            <button
              type="button"
              onClick={() => setControlMode('pan')}
              className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium transition cursor-pointer ${
                controlMode === 'pan'
                  ? 'bg-sky-500/25 text-sky-200 border border-sky-400/35'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
              title="Left-drag to Pan smoothly across constellations"
            >
              <Hand className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Pan</span>
            </button>
          </div>

          <div className="mx-1 h-4 w-px bg-white/10" />

          {/* Smooth Zoom & Camera Reset Controls */}
          <button
            type="button"
            onClick={() => galaxyRef.current?.zoomIn()}
            className="rounded-full p-1.5 text-slate-300 transition hover:bg-white/10 hover:text-white cursor-pointer"
            title="Smooth Zoom In"
          >
            <ZoomIn className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => galaxyRef.current?.zoomOut()}
            className="rounded-full p-1.5 text-slate-300 transition hover:bg-white/10 hover:text-white cursor-pointer"
            title="Smooth Zoom Out"
          >
            <ZoomOut className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              setSelectedFriendId(null);
              galaxyRef.current?.resetCamera();
            }}
            className="rounded-full p-1.5 text-slate-300 transition hover:bg-white/10 hover:text-white cursor-pointer"
            title="Reset Camera to Full Galaxy View"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>

          {/* Live Astronomical Telemetry Readout */}
          <div className="hidden md:flex items-center gap-1.5 border-l border-white/10 pl-2.5 pr-1.5 font-mono-tech text-[11px] text-slate-400">
            <Compass className="h-3.5 w-3.5 text-sky-400/80" />
            <span>{telemetry.distance} AU</span>
            <span className="text-slate-600">·</span>
            <span>{telemetry.azimuthDeg}°</span>
          </div>

          <div className="mx-0.5 h-4 w-px bg-white/10" />

          {/* Toggle Zen Stargazing Mode */}
          <button
            type="button"
            onClick={() => setZenMode((v) => !v)}
            className={`flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium transition cursor-pointer ${
              zenMode
                ? 'bg-purple-500/25 text-purple-200 border border-purple-400/35'
                : 'text-slate-400 hover:bg-white/10 hover:text-slate-200'
            }`}
            title={zenMode ? 'Exit Zen Mode (Show Panels)' : 'Zen Mode (Hide Sidebars)'}
          >
            {zenMode ? (
              <>
                <Minimize2 className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">HUD</span>
              </>
            ) : (
              <>
                <Maximize2 className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Zen</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Subtle Toast Notification */}
      {toastMessage && (
        <div className="pointer-events-none fixed top-20 left-1/2 z-40 -translate-x-1/2 rounded-full border border-sky-400/30 bg-slate-950/90 px-4 py-2 text-xs font-medium text-sky-100 shadow-xl backdrop-blur-md">
          {toastMessage}
        </div>
      )}

      {/* 7. High-Resolution Wallpaper Export Modal */}
      <WallpaperModal
        isOpen={isWallpaperModalOpen}
        onClose={() => setIsWallpaperModalOpen(false)}
        onRenderWallpaper={handleRenderWallpaper}
      />

      {/* 8. Figma Design System & Python FastAPI Spec Modal */}
      <DesignSpecModal
        isOpen={isDesignSpecOpen}
        onClose={() => setIsDesignSpecOpen(false)}
        friends={friends}
        links={links}
        dataSource={dataSource}
      />

      {/* 9. QR Invite Modal */}
      <QRInviteModal
        isOpen={isQRInviteModalOpen}
        onClose={() => setIsQRInviteModalOpen(false)}
        session={myGalaxySession}
        qrCodeDataUrl={qrCodeDataUrl}
        onInvite={handleQRInvite}
      />

      {/* 10. Galaxy Collision Overlay */}
      <GalaxyCollisionOverlay
        isVisible={isCollisionOverlayOpen}
        onComplete={() => setIsCollisionOverlayOpen(false)}
        incomingData={pendingInteraction ? {
          sender: pendingInteraction.sender,
          mode: pendingInteraction.mode,
          memory: pendingInteraction.memory
        } : undefined}
      />

      {/* 11. Pending Interaction Dialog */}
      {pendingInteraction && !isCollisionOverlayOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm">
          <div className="relative w-full max-w-md rounded-2xl bg-gradient-to-b from-slate-900 to-slate-950 border border-white/15 p-6">
            <button
              onClick={() => setPendingInteraction(null)}
              className="absolute top-3 right-3 text-slate-400 hover:text-white transition"
              aria-label="Close"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="space-y-6">
              <div className="text-center space-y-3">
                <h2 className="text-2xl font-bold text-white">Galaxy Collision Request</h2>
                <p className="text-slate-300">
                  <span className="font-medium text-white">{pendingInteraction.sender}</span>
                  {' '} wants to merge their galaxy with yours!
                </p>
              </div>

              <div className="bg-white/5 rounded-xl p-4 space-y-3">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-full bg-gradient-to-r from-blue-400 to-purple-500 flex items-center justify-center">
                    <Users className="h-6 w-6 text-white" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-white">Collide Galaxies</p>
                    <p className="text-xs text-slate-400">Animate merger with bridge stars</p>
                  </div>
                </div>

                <div className="border-t border-white/10 pt-3">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-full bg-gradient-to-r from-green-400 to-emerald-500 flex items-center justify-center">
                      <Star className="h-6 w-6 text-white" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-white">Claim Your Star</p>
                      <p className="text-xs text-slate-400">Add as a friend with a memory</p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <button
                  onClick={handleAcceptCollision}
                  className="flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-gradient-to-r from-blue-500 to-purple-600 text-white font-medium hover:brightness-110 transition"
                >
                  <Users className="h-4 w-4" />
                  <span>Accept Collision</span>
                </button>
                <button
                  onClick={() => setPendingInteraction(null)}
                  className="flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-white/10 hover:bg-white/15 border border-white/20 transition text-slate-200"
                >
                  <X className="h-4 w-4" />
                  <span>Decline</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
