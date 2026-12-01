import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
} from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GROUP_ORDER, GROUP_TOKENS } from '../constants/designTokens';
import {
  BridgeFriendNode,
  CameraControlMode,
  CameraTelemetry,
  FriendNode,
  FriendshipLink,
  GalaxyCollisionPayload,
  GalaxyGraphHandle,
  GalaxySettings,
  Vector3Tuple,
  WallpaperExportOptions,
} from '../types/galaxy';

interface GalaxyGraphProps {
  friends: FriendNode[];
  links: FriendshipLink[];
  settings: GalaxySettings;
  controlMode: CameraControlMode;
  selectedFriendId: string | null;
  hoveredFriendId: string | null;
  onSelectFriend: (friendId: string | null) => void;
  onHoverFriend: (friendId: string | null) => void;
  onTelemetryChange?: (telemetry: CameraTelemetry) => void;
}

/**
 * Generates a high-DPI procedural star flare & corona texture on an HTML5 canvas.
 * Eliminates external asset dependencies and guarantees taint-free PNG wallpaper export.
 */
function createStarCoronaTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const half = size / 2;

  // Radial stellar corona falloff
  const gradient = ctx.createRadialGradient(half, half, 0, half, half, half);
  gradient.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
  gradient.addColorStop(0.12, 'rgba(255, 255, 255, 0.92)');
  gradient.addColorStop(0.28, 'rgba(255, 255, 255, 0.42)');
  gradient.addColorStop(0.58, 'rgba(255, 255, 255, 0.09)');
  gradient.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');

  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);

  // Subtle 4-point astronomical diffraction spikes
  ctx.save();
  ctx.translate(half, half);
  for (let angle = 0; angle < Math.PI; angle += Math.PI / 2) {
    ctx.save();
    ctx.rotate(angle);
    const spikeGrad = ctx.createLinearGradient(-half * 0.88, 0, half * 0.88, 0);
    spikeGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
    spikeGrad.addColorStop(0.45, 'rgba(255, 255, 255, 0.25)');
    spikeGrad.addColorStop(0.5, 'rgba(255, 255, 255, 0.7)');
    spikeGrad.addColorStop(0.55, 'rgba(255, 255, 255, 0.25)');
    spikeGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = spikeGrad;
    ctx.fillRect(-half * 0.88, -1.6, size * 0.88, 3.2);
    ctx.restore();
  }
  ctx.restore();

  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}

/**
 * Generates an ultra-soft volumetric mist sprite texture for constellation nebula sectors.
 */
function createNebulaCloudTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const half = size / 2;

  const gradient = ctx.createRadialGradient(half, half, 0, half, half, half);
  gradient.addColorStop(0.0, 'rgba(255, 255, 255, 0.34)');
  gradient.addColorStop(0.35, 'rgba(255, 255, 255, 0.14)');
  gradient.addColorStop(0.7, 'rgba(255, 255, 255, 0.03)');
  gradient.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');

  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);

  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}

interface StarSceneEntry {
  friend: FriendNode;
  groupObj: THREE.Group;
  coreMesh: THREE.Mesh;
  coronaSprite: THREE.Sprite;
  haloSprite: THREE.Sprite;
  hitMesh: THREE.Mesh;
  basePosition: THREE.Vector3;
  phaseOffset: number;
}

interface BridgeStarEntry {
  friend: BridgeFriendNode;
  groupObj: THREE.Group;
  coreMesh: THREE.Mesh;
  coronaSprite: THREE.Sprite;
  haloSprite: THREE.Sprite;
  basePosition: THREE.Vector3;
  glowMaterial: THREE.SpriteMaterial;
  pulseSpeed: number;
}

interface Position {
  x: number;
  y: number;
  z: number;
}

function createBridgeStar(
  bridgeStar: BridgeFriendNode,
  position: Position
): BridgeStarEntry {
  const group = new THREE.Group();
  group.position.set(position.x, position.y, position.z);

  const token = GROUP_TOKENS[bridgeStar.group];

  // Core mesh with gradient blend from bridge colors
  const coreGeo = new THREE.SphereGeometry(0.6, 16, 16);
  const coreMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(bridgeStar.isBridgeStar ? '#FFD700' : token.hex)
  });
  const coreMesh = new THREE.Mesh(coreGeo, coreMat);
  const coreScale = 0.6 + bridgeStar.magnitude * 0.15;
  coreMesh.scale.setScalar(coreScale);
  group.add(coreMesh);

  // Dual-layer bridge corona
  const coronaTexture = createStarCoronaTexture();
  const coronaMat = new THREE.SpriteMaterial({
    map: coronaTexture,
    color: new THREE.Color('#FFD700'),
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const coronaSprite = new THREE.Sprite(coronaMat);
  const coronaScale = 8 * coreScale;
  coronaSprite.scale.set(coronaScale, coronaScale, 1);
  group.add(coronaSprite);

  // Secondary halo
  const haloMat = new THREE.SpriteMaterial({
    map: coronaTexture,
    color: new THREE.Color('#7B68EE'),
    transparent: true,
    opacity: 0.35,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const haloSprite = new THREE.Sprite(haloMat);
  haloSprite.scale.set(coronaScale * 1.6, coronaScale * 1.6, 1);
  group.add(haloSprite);

  // Hit mesh for interaction
  const hitGeo = new THREE.SphereGeometry(1.8, 8, 8);
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });
  const hitMesh = new THREE.Mesh(hitGeo, hitMat);
  hitMesh.userData = { friendId: bridgeStar.id };
  group.add(hitMesh);

  return {
    friend: bridgeStar,
    groupObj: group,
    coreMesh,
    coronaSprite,
    haloSprite,
    basePosition: new THREE.Vector3(position.x, position.y, position.z),
    glowMaterial: coronaMat,
    pulseSpeed: 0.8 + Math.random() * 0.4,
  };
}

/**
 * `GalaxyGraph` — Full-viewport Three.js 3D Friendship Constellation Observatory.
 */
export const GalaxyGraph = forwardRef<GalaxyGraphHandle, GalaxyGraphProps>(
  (
    {
      friends,
      links,
      settings,
      controlMode,
      selectedFriendId,
      hoveredFriendId,
      onSelectFriend,
      onHoverFriend,
      onTelemetryChange,
    },
    ref
  ) => {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const labelsContainerRef = useRef<HTMLDivElement | null>(null);
    const labelDomMapRef = useRef<Map<string, HTMLDivElement>>(new Map());

    // Mutable refs so the 60fps animation loop always reads fresh React props without recreating WebGL context
    const settingsRef = useRef(settings);
    settingsRef.current = settings;

    const selectedIdRef = useRef<string | null>(selectedFriendId);
    selectedIdRef.current = selectedFriendId;

    const hoveredIdRef = useRef<string | null>(hoveredFriendId);
    hoveredIdRef.current = hoveredFriendId;

    const friendsRef = useRef(friends);
    friendsRef.current = friends;

    const linksRef = useRef(links);
    linksRef.current = links;

    const onSelectRef = useRef(onSelectFriend);
    onSelectRef.current = onSelectFriend;

    const onHoverRef = useRef(onHoverFriend);
    onHoverRef.current = onHoverFriend;

    const onTelemetryRef = useRef(onTelemetryChange);
    onTelemetryRef.current = onTelemetryChange;

    // Three.js core object references
    const sceneRef = useRef<THREE.Scene | null>(null);
    const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
    const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
    const controlsRef = useRef<OrbitControls | null>(null);

    const starEntriesRef = useRef<Map<string, StarSceneEntry>>(new Map());
    const starsRootRef = useRef<THREE.Group | null>(null);
    const nebulaGroupRef = useRef<THREE.Group | null>(null);
    const bgStarsRef = useRef<THREE.Points | null>(null);
    const originCoreGroupRef = useRef<THREE.Group | null>(null);
    const reticleGroupRef = useRef<THREE.Group | null>(null);

    const baseLinesRef = useRef<THREE.LineSegments | null>(null);
    const highlightLinesRef = useRef<THREE.LineSegments | null>(null);
    const originLinesRef = useRef<THREE.LineSegments | null>(null);

    const coronaTextureRef = useRef<THREE.CanvasTexture | null>(null);

    // Smooth programmatic camera fly-to animation state
    const flyAnimationRef = useRef<{
      active: boolean;
      startPos: THREE.Vector3;
      endPos: THREE.Vector3;
      startTarget: THREE.Vector3;
      endTarget: THREE.Vector3;
      progress: number;
    } | null>(null);

    // Collision animation state
    const collisionAnimationRef = useRef<{
      active: boolean;
      payload: GalaxyCollisionPayload | null;
      progress: number;
      startTime: number;
      bridgeEntries: Map<string, any>;
    }>({ active: false, payload: null, progress: 0, startTime: 0, bridgeEntries: new Map() });

    // Bridge stars visualization group
    const bridgeStarsGroupRef = useRef<THREE.Group | null>(null);

    // Precompute adjacency set for quick hover/selection filament highlighting
    const connectedMap = useMemo(() => {
      const map = new Map<string, Set<string>>();
      for (const link of links) {
        if (!map.has(link.sourceId)) map.set(link.sourceId, new Set());
        if (!map.has(link.targetId)) map.set(link.targetId, new Set());
        map.get(link.sourceId)!.add(link.targetId);
        map.get(link.targetId)!.add(link.sourceId);
      }
      return map;
    }, [links]);
    const connectedMapRef = useRef(connectedMap);
    connectedMapRef.current = connectedMap;

    /**
     * Initialize WebGL Renderer, Scene, Camera, OrbitControls, Starfield & Reticle once on mount.
     */
    useEffect(() => {
      const container = containerRef.current;
      if (!container) return;

      const width = container.clientWidth || window.innerWidth;
      const height = container.clientHeight || window.innerHeight;

      const scene = new THREE.Scene();
      scene.fog = new THREE.FogExp2(0x05070e, 0.0022);
      sceneRef.current = scene;

      const camera = new THREE.PerspectiveCamera(50, width / height, 0.5, 900);
      camera.position.set(0, 26, 78);
      cameraRef.current = camera;

      const renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        preserveDrawingBuffer: true, // Required for clean wallpaper PNG capture
        powerPreference: 'high-performance',
      });
      renderer.setSize(width, height);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.setClearColor(0x05070e, 1);
      container.appendChild(renderer.domElement);
      rendererRef.current = renderer;

      // OrbitControls for smooth inertial zoom, orbit, and pan
      const controls = new OrbitControls(camera, renderer.domElement);
      controls.enableDamping = true;
      controls.dampingFactor = 0.055;
      controls.enableZoom = true;
      controls.zoomSpeed = 0.92;
      controls.enablePan = true;
      controls.panSpeed = 0.88;
      controls.screenSpacePanning = true;
      controls.minDistance = 12;
      controls.maxDistance = 185;
      controls.autoRotate = settingsRef.current.autoRotateSpeed > 0.01;
      controls.autoRotateSpeed = settingsRef.current.autoRotateSpeed * 1.1;
      controlsRef.current = controls;

      // Cancel automated fly-to if user manually drags or scrolls
      const stopFlyOnUserInput = () => {
        if (flyAnimationRef.current) {
          flyAnimationRef.current.active = false;
        }
      };
      controls.addEventListener('start', stopFlyOnUserInput);

      // Procedural textures
      const coronaTexture = createStarCoronaTexture();
      coronaTextureRef.current = coronaTexture;
      const nebulaTexture = createNebulaCloudTexture();

      // 1. Deep-Space Background Starfield (1,500 ambient stars)
      const bgCount = 1500;
      const bgPositions = new Float32Array(bgCount * 3);
      const bgColors = new Float32Array(bgCount * 3);
      const palette = [
        new THREE.Color('#E2E8F0'),
        new THREE.Color('#BAE6FD'),
        new THREE.Color('#FDE68A'),
        new THREE.Color('#E9D5FF'),
        new THREE.Color('#94A3B8'),
      ];

      for (let i = 0; i < bgCount; i++) {
        const radius = 125 + Math.random() * 240;
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        bgPositions[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
        bgPositions[i * 3 + 1] = radius * Math.cos(phi);
        bgPositions[i * 3 + 2] = radius * Math.sin(phi) * Math.sin(theta);

        const c = palette[i % palette.length];
        const dim = 0.35 + Math.random() * 0.65;
        bgColors[i * 3] = c.r * dim;
        bgColors[i * 3 + 1] = c.g * dim;
        bgColors[i * 3 + 2] = c.b * dim;
      }

      const bgGeo = new THREE.BufferGeometry();
      bgGeo.setAttribute('position', new THREE.BufferAttribute(bgPositions, 3));
      bgGeo.setAttribute('color', new THREE.BufferAttribute(bgColors, 3));
      const bgMat = new THREE.PointsMaterial({
        size: 1.15,
        vertexColors: true,
        transparent: true,
        opacity: 0.78,
        depthWrite: false,
      });
      const bgStars = new THREE.Points(bgGeo, bgMat);
      scene.add(bgStars);
      bgStarsRef.current = bgStars;

      // 2. Subtle Astronomical Reference Ecliptic Rings + Sector Nebula Clouds
      const nebulaGroup = new THREE.Group();
      for (const ringRadius of [24, 44, 66]) {
        const segments = 128;
        const ringPts: THREE.Vector3[] = [];
        for (let i = 0; i <= segments; i++) {
          const a = (i / segments) * Math.PI * 2;
          ringPts.push(new THREE.Vector3(Math.cos(a) * ringRadius, 0, Math.sin(a) * ringRadius));
        }
        const ringGeo = new THREE.BufferGeometry().setFromPoints(ringPts);
        const ringMat = new THREE.LineBasicMaterial({
          color: 0x64748b,
          transparent: true,
          opacity: ringRadius === 44 ? 0.08 : 0.045,
          depthWrite: false,
        });
        const ringLine = new THREE.Line(ringGeo, ringMat);
        ringLine.rotation.x = 0.12;
        nebulaGroup.add(ringLine);
      }

      // Sector volumetric nebula glow clouds matching our 3 Figma group colors
      for (const groupKey of GROUP_ORDER) {
        const token = GROUP_TOKENS[groupKey];
        for (let layer = 0; layer < 2; layer++) {
          const nebMat = new THREE.SpriteMaterial({
            map: nebulaTexture,
            color: token.threeColor,
            transparent: true,
            opacity: layer === 0 ? 0.22 : 0.12,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          });
          const sprite = new THREE.Sprite(nebMat);
          sprite.position.set(
            token.sectorCenter[0] + (layer * 4 - 2),
            token.sectorCenter[1] + (layer * 2 - 1),
            token.sectorCenter[2]
          );
          const scale = layer === 0 ? 48 : 68;
          sprite.scale.set(scale, scale, 1);
          sprite.userData = { groupKey };
          nebulaGroup.add(sprite);
        }
      }
      scene.add(nebulaGroup);
      nebulaGroupRef.current = nebulaGroup;

      // 3. Central "You / Polaris" Origin Star at (0, 0, 0)
      const originGroup = new THREE.Group();
      const originCoreGeo = new THREE.SphereGeometry(0.95, 24, 24);
      const originCoreMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
      originGroup.add(new THREE.Mesh(originCoreGeo, originCoreMat));

      const originCoronaMat = new THREE.SpriteMaterial({
        map: coronaTexture,
        color: 0xe0f2fe,
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const originCorona = new THREE.Sprite(originCoronaMat);
      originCorona.scale.set(11, 11, 1);
      originGroup.add(originCorona);
      scene.add(originGroup);
      originCoreGroupRef.current = originGroup;

      // 4. Selection / Hover 3D Orbital Reticle
      const reticleGroup = new THREE.Group();
      reticleGroup.visible = false;
      const retPts: THREE.Vector3[] = [];
      for (let i = 0; i <= 64; i++) {
        const a = (i / 64) * Math.PI * 2;
        retPts.push(new THREE.Vector3(Math.cos(a) * 2.6, Math.sin(a) * 2.6, 0));
      }
      const retGeo = new THREE.BufferGeometry().setFromPoints(retPts);
      const retMat = new THREE.LineBasicMaterial({
        color: 0xf8fafc,
        transparent: true,
        opacity: 0.78,
        blending: THREE.AdditiveBlending,
      });
      const retRing1 = new THREE.Line(retGeo, retMat);
      const retRing2 = new THREE.Line(retGeo, retMat.clone());
      retRing2.rotation.x = Math.PI / 2.2;
      retRing2.scale.setScalar(1.22);
      reticleGroup.add(retRing1, retRing2);
      scene.add(reticleGroup);
      reticleGroupRef.current = reticleGroup;

      // 5. Dynamic Constellation Line Layers
      const createLineLayer = (opacity: number) => {
        const geo = new THREE.BufferGeometry();
        const mat = new THREE.LineBasicMaterial({
          vertexColors: true,
          transparent: true,
          opacity,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        const segs = new THREE.LineSegments(geo, mat);
        segs.frustumCulled = false;
        scene.add(segs);
        return segs;
      };

      baseLinesRef.current = createLineLayer(0.55);
      highlightLinesRef.current = createLineLayer(0.95);
      originLinesRef.current = createLineLayer(0.2);

      // 6. Root container for Friend Star nodes
      const starsRoot = new THREE.Group();
      scene.add(starsRoot);
      starsRootRef.current = starsRoot;

      // 7. Pointer Raycasting for Star Hover & Selection
      const raycaster = new THREE.Raycaster();
      const pointer = new THREE.Vector2();
      let pointerDownPos = { x: 0, y: 0 };

      const getHitFriendId = (clientX: number, clientY: number): string | null => {
        const rect = renderer.domElement.getBoundingClientRect();
        pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
        pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;

        raycaster.setFromCamera(pointer, camera);
        const hitTargets: THREE.Object3D[] = [];
        starEntriesRef.current.forEach((entry) => {
          if (entry.groupObj.visible) {
            hitTargets.push(entry.hitMesh);
          }
        });

        const intersects = raycaster.intersectObjects(hitTargets, false);
        if (intersects.length > 0) {
          return (intersects[0].object.userData?.friendId as string) || null;
        }
        return null;
      };

      const handlePointerMove = (e: PointerEvent) => {
        const hitId = getHitFriendId(e.clientX, e.clientY);
        if (hitId !== hoveredIdRef.current) {
          onHoverRef.current(hitId);
        }
        renderer.domElement.style.cursor = hitId ? 'pointer' : 'grab';
      };

      const handlePointerDown = (e: PointerEvent) => {
        pointerDownPos = { x: e.clientX, y: e.clientY };
        if (!hoveredIdRef.current) {
          renderer.domElement.style.cursor = 'grabbing';
        }
      };

      const handlePointerUp = (e: PointerEvent) => {
        const movedDist = Math.hypot(
          e.clientX - pointerDownPos.x,
          e.clientY - pointerDownPos.y
        );
        renderer.domElement.style.cursor = hoveredIdRef.current ? 'pointer' : 'grab';

        // Treat as intentional star click only if user didn't drag the camera
        if (movedDist < 6) {
          const hitId = getHitFriendId(e.clientX, e.clientY);
          if (hitId) {
            onSelectRef.current(hitId);
          } else if (e.button === 0) {
            onSelectRef.current(null);
          }
        }
      };

      renderer.domElement.addEventListener('pointermove', handlePointerMove);
      renderer.domElement.addEventListener('pointerdown', handlePointerDown);
      renderer.domElement.addEventListener('pointerup', handlePointerUp);

      // Responsive ResizeObserver
      const resizeObserver = new ResizeObserver((entries) => {
        for (const entry of entries) {
          const { width: w, height: h } = entry.contentRect;
          if (w > 0 && h > 0) {
            camera.aspect = w / h;
            camera.updateProjectionMatrix();
            renderer.setSize(w, h);
          }
        }
      });
      resizeObserver.observe(container);

      // 8. 60fps Observatory Render & Physics/Projection Loop
      let animFrameId = 0;
      const clock = new THREE.Clock();
      const tempProj = new THREE.Vector3();
      const spherical = new THREE.Spherical();
      let lastTelemetryTick = 0;

      const animate = () => {
        animFrameId = requestAnimationFrame(animate);
        const elapsed = clock.getElapsedTime();
        const curSettings = settingsRef.current;
        const activeId = selectedIdRef.current || hoveredIdRef.current;

        // Smooth camera fly-to interpolation
        if (flyAnimationRef.current && flyAnimationRef.current.active) {
          const fly = flyAnimationRef.current;
          fly.progress = Math.min(1, fly.progress + 0.038);
          // Cubic ease-out
          const t = 1 - Math.pow(1 - fly.progress, 3);
          camera.position.lerpVectors(fly.startPos, fly.endPos, t);
          controls.target.lerpVectors(fly.startTarget, fly.endTarget, t);
          if (fly.progress >= 1) {
            fly.active = false;
          }
        }

        // Sync OrbitControls auto-rotation speed
        controls.autoRotate =
          curSettings.autoRotateSpeed > 0.01 &&
          !(flyAnimationRef.current && flyAnimationRef.current.active);
        controls.autoRotateSpeed = curSettings.autoRotateSpeed * 1.15;
        controls.update();

        // Ambient background & nebula visibility
        if (bgStarsRef.current) {
          bgStarsRef.current.visible = curSettings.showNebulaDust;
          bgStarsRef.current.rotation.y = elapsed * 0.008;
        }
        if (nebulaGroupRef.current) {
          nebulaGroupRef.current.visible = curSettings.showNebulaDust;
          nebulaGroupRef.current.children.forEach((child) => {
            const gKey = child.userData?.groupKey as keyof typeof curSettings.visibleGroups | undefined;
            if (gKey) {
              child.visible = curSettings.visibleGroups[gKey];
            }
          });
        }

        // Central "You / Polaris" Core visibility & gentle pulse
        if (originCoreGroupRef.current) {
          originCoreGroupRef.current.visible = curSettings.showOriginCore;
          const originPulse = 1 + Math.sin(elapsed * 2.1) * 0.08;
          originCoreGroupRef.current.scale.setScalar(originPulse);
        }

        // Update each friend star's gentle harmonic drift, visibility, and glow scale
        starEntriesRef.current.forEach((entry, id) => {
          const isGroupVisible = curSettings.visibleGroups[entry.friend.group];
          entry.groupObj.visible = isGroupVisible;
          if (!isGroupVisible) return;

          // Subtle zero-gravity harmonic float
          const floatY = Math.sin(elapsed * 1.15 + entry.phaseOffset) * 0.42;
          const floatX = Math.cos(elapsed * 0.85 + entry.phaseOffset) * 0.24;
          entry.groupObj.position.set(
            entry.basePosition.x + floatX,
            entry.basePosition.y + floatY,
            entry.basePosition.z
          );

          const isSelected = id === selectedIdRef.current;
          const isHovered = id === hoveredIdRef.current;
          const isNeighbor =
            activeId ? connectedMapRef.current.get(activeId)?.has(id) ?? false : false;

          const magFactor = 0.68 + entry.friend.magnitude * 0.24;
          const pulse = 1 + Math.sin(elapsed * 2.4 + entry.phaseOffset) * 0.07;
          const emphasis = isSelected ? 1.48 : isHovered ? 1.32 : isNeighbor ? 1.12 : 1.0;

          const coronaScale =
            7.2 * magFactor * curSettings.starGlowIntensity * pulse * emphasis;
          entry.coronaSprite.scale.set(coronaScale, coronaScale, 1);
          entry.haloSprite.scale.set(coronaScale * 2.1, coronaScale * 2.1, 1);

          const coronaMat = entry.coronaSprite.material as THREE.SpriteMaterial;
          coronaMat.opacity =
            activeId && !isSelected && !isHovered && !isNeighbor ? 0.52 : 0.96;
        });

        // Position & rotate 3D orbital reticle around active star
        if (reticleGroupRef.current) {
          const targetEntry = activeId ? starEntriesRef.current.get(activeId) : undefined;
          if (targetEntry && targetEntry.groupObj.visible) {
            reticleGroupRef.current.visible = true;
            reticleGroupRef.current.position.copy(targetEntry.groupObj.position);
            reticleGroupRef.current.rotation.z = elapsed * 0.9;
            reticleGroupRef.current.rotation.y = elapsed * 0.65;
          } else {
            reticleGroupRef.current.visible = false;
          }
        }

        // Rebuild dynamic constellation line positions locked to floating stars
        if (baseLinesRef.current && highlightLinesRef.current) {
          const basePos: number[] = [];
          const baseCol: number[] = [];
          const hiPos: number[] = [];
          const hiCol: number[] = [];

          for (const link of linksRef.current) {
            const sEntry = starEntriesRef.current.get(link.sourceId);
            const tEntry = starEntriesRef.current.get(link.targetId);
            if (
              !sEntry ||
              !tEntry ||
              !sEntry.groupObj.visible ||
              !tEntry.groupObj.visible
            ) {
              continue;
            }

            const sp = sEntry.groupObj.position;
            const tp = tEntry.groupObj.position;
            const sc = new THREE.Color(GROUP_TOKENS[sEntry.friend.group].threeColor);
            const tc = new THREE.Color(GROUP_TOKENS[tEntry.friend.group].threeColor);

            const isHighlighted =
              activeId !== null &&
              (link.sourceId === activeId || link.targetId === activeId);

            if (isHighlighted) {
              hiPos.push(sp.x, sp.y, sp.z, tp.x, tp.y, tp.z);
              const scBright = sc.clone().lerp(new THREE.Color(0xffffff), 0.35);
              const tcBright = tc.clone().lerp(new THREE.Color(0xffffff), 0.35);
              hiCol.push(
                scBright.r,
                scBright.g,
                scBright.b,
                tcBright.r,
                tcBright.g,
                tcBright.b
              );
            } else {
              const dimMultiplier = activeId ? 0.38 : 1.0;
              const strengthMul = (0.55 + link.strength * 0.45) * dimMultiplier;
              basePos.push(sp.x, sp.y, sp.z, tp.x, tp.y, tp.z);
              baseCol.push(
                sc.r * strengthMul,
                sc.g * strengthMul,
                sc.b * strengthMul,
                tc.r * strengthMul,
                tc.g * strengthMul,
                tc.b * strengthMul
              );
            }
          }

          baseLinesRef.current.geometry.setAttribute(
            'position',
            new THREE.Float32BufferAttribute(basePos, 3)
          );
          baseLinesRef.current.geometry.setAttribute(
            'color',
            new THREE.Float32BufferAttribute(baseCol, 3)
          );
          (baseLinesRef.current.material as THREE.LineBasicMaterial).opacity =
            curSettings.lineOpacity;

          highlightLinesRef.current.geometry.setAttribute(
            'position',
            new THREE.Float32BufferAttribute(hiPos, 3)
          );
          highlightLinesRef.current.geometry.setAttribute(
            'color',
            new THREE.Float32BufferAttribute(hiCol, 3)
          );
          (highlightLinesRef.current.material as THREE.LineBasicMaterial).opacity =
            Math.min(1, curSettings.lineOpacity + 0.38);
        }

        // Optional delicate radial threads from Central Origin ("You") to brightest stars
        if (originLinesRef.current) {
          originLinesRef.current.visible = curSettings.showOriginCore;
          if (curSettings.showOriginCore) {
            const oPos: number[] = [];
            const oCol: number[] = [];
            const originWhite = new THREE.Color(0xe0f2fe);
            starEntriesRef.current.forEach((entry) => {
              if (!entry.groupObj.visible || entry.friend.magnitude < 4) return;
              const p = entry.groupObj.position;
              const gc = new THREE.Color(GROUP_TOKENS[entry.friend.group].threeColor);
              oPos.push(0, 0, 0, p.x, p.y, p.z);
              oCol.push(
                originWhite.r * 0.45,
                originWhite.g * 0.45,
                originWhite.b * 0.45,
                gc.r * 0.55,
                gc.g * 0.55,
                gc.b * 0.55
              );
            });
            originLinesRef.current.geometry.setAttribute(
              'position',
              new THREE.Float32BufferAttribute(oPos, 3)
            );
            originLinesRef.current.geometry.setAttribute(
              'color',
              new THREE.Float32BufferAttribute(oCol, 3)
            );
            (originLinesRef.current.material as THREE.LineBasicMaterial).opacity =
              curSettings.lineOpacity * 0.28;
          }
        }

        // Update bridge stars during collision animation
        if (collisionAnimationRef.current.active && bridgeStarsGroupRef.current) {
          const collisionStart = collisionAnimationRef.current.startTime;
          const collisionElapsed = (performance.now() - collisionStart) / 1000;

          bridgeStarsGroupRef.current.children.forEach((child) => {
            // Gentle pulsing for bridge stars
            const pulse = 1 + Math.sin(collisionElapsed * 3) * 0.15;
            child.scale.set(pulse, pulse, 1);

            // Animated opacity based on collision progress
            const progress = Math.min(1, collisionElapsed / 4);
            const entry = collisionAnimationRef.current.bridgeEntries as Map<any, any>;
            entry.forEach((e) => {
              const entryChild = e?.groupObj;
              if (entryChild) {
                const baseOpacity = 0.7 + progress * 0.3;
                const coronaMat = entryChild.children[1]?.material as THREE.SpriteMaterial;
                if (coronaMat) {
                  coronaMat.opacity = baseOpacity;
                }
              }
            });
          });

          // Check if collision animation is complete
          if (collisionElapsed > 4) {
            collisionAnimationRef.current.active = false;
          }
        }

        // Update 2D projected floating HTML star labels without React state churn
        const canvasW = renderer.domElement.clientWidth;
        const canvasH = renderer.domElement.clientHeight;
        starEntriesRef.current.forEach((entry, id) => {
          const labelEl = labelDomMapRef.current.get(id);
          if (!labelEl) return;

          if (!entry.groupObj.visible || curSettings.labelMode === 'hidden') {
            labelEl.style.opacity = '0';
            return;
          }

          const isSelected = id === selectedIdRef.current;
          const isHovered = id === hoveredIdRef.current;
          const isNeighbor =
            activeId ? connectedMapRef.current.get(activeId)?.has(id) ?? false : false;

          const shouldShow =
            curSettings.labelMode === 'always' ||
            isSelected ||
            isHovered ||
            isNeighbor;

          if (!shouldShow) {
            labelEl.style.opacity = '0';
            return;
          }

          tempProj.copy(entry.groupObj.position);
          tempProj.y += 1.75;
          tempProj.project(camera);

          // Hide if behind camera
          if (tempProj.z > 1) {
            labelEl.style.opacity = '0';
            return;
          }

          const screenX = (tempProj.x * 0.5 + 0.5) * canvasW;
          const screenY = (-tempProj.y * 0.5 + 0.5) * canvasH;

          labelEl.style.transform = `translate3d(${screenX.toFixed(1)}px, ${screenY.toFixed(1)}px, 0) translate(-50%, -100%)`;
          labelEl.style.opacity = isSelected || isHovered ? '1' : '0.82';
          labelEl.style.zIndex = isSelected ? '30' : isHovered ? '25' : '10';
        });

        renderer.render(scene, camera);

        // Throttled camera telemetry readout (~10 Hz) for HUD pill bar
        if (elapsed - lastTelemetryTick > 0.1 && onTelemetryRef.current) {
          lastTelemetryTick = elapsed;
          const offset = camera.position.clone().sub(controls.target);
          spherical.setFromVector3(offset);
          onTelemetryRef.current({
            distance: Math.round(spherical.radius),
            azimuthDeg: Math.round(THREE.MathUtils.radToDeg(spherical.theta)),
            polarDeg: Math.round(THREE.MathUtils.radToDeg(spherical.phi)),
          });
        }
      };

      animate();

      return () => {
        cancelAnimationFrame(animFrameId);
        resizeObserver.disconnect();
        controls.removeEventListener('start', stopFlyOnUserInput);
        renderer.domElement.removeEventListener('pointermove', handlePointerMove);
        renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
        renderer.domElement.removeEventListener('pointerup', handlePointerUp);
        controls.dispose();
        coronaTexture.dispose();
        nebulaTexture.dispose();
        renderer.dispose();
        if (renderer.domElement.parentNode === container) {
          container.removeChild(renderer.domElement);
        }
      };
    }, []);

    /**
     * Synchronize primary left-drag pointer mode (`orbit` vs `pan`) on `OrbitControls`.
     */
    useEffect(() => {
      const controls = controlsRef.current;
      if (!controls) return;
      if (controlMode === 'pan') {
        controls.mouseButtons = {
          LEFT: THREE.MOUSE.PAN,
          MIDDLE: THREE.MOUSE.DOLLY,
          RIGHT: THREE.MOUSE.ROTATE,
        };
      } else {
        controls.mouseButtons = {
          LEFT: THREE.MOUSE.ROTATE,
          MIDDLE: THREE.MOUSE.DOLLY,
          RIGHT: THREE.MOUSE.PAN,
        };
      }
    }, [controlMode]);

    /**
     * Synchronize `friends` array into Three.js star meshes & sprites whenever friends change.
     */
    useEffect(() => {
      const starsRoot = starsRootRef.current;
      const coronaTexture = coronaTextureRef.current;
      if (!starsRoot || !coronaTexture) return;

      const nextIds = new Set(friends.map((f) => f.id));

      // Remove deleted friend stars
      starEntriesRef.current.forEach((entry, id) => {
        if (!nextIds.has(id)) {
          starsRoot.remove(entry.groupObj);
          entry.coreMesh.geometry.dispose();
          (entry.coreMesh.material as THREE.Material).dispose();
          (entry.coronaSprite.material as THREE.Material).dispose();
          (entry.haloSprite.material as THREE.Material).dispose();
          entry.hitMesh.geometry.dispose();
          (entry.hitMesh.material as THREE.Material).dispose();
          starEntriesRef.current.delete(id);
        }
      });

      // Add or update existing friend stars
      friends.forEach((friend, index) => {
        const token = GROUP_TOKENS[friend.group];
        const existing = starEntriesRef.current.get(friend.id);

        if (existing) {
          existing.friend = friend;
          existing.basePosition.set(...friend.position);
          (existing.coreMesh.material as THREE.MeshBasicMaterial).color.set(
            token.glowHex
          );
          (existing.coronaSprite.material as THREE.SpriteMaterial).color.set(
            token.threeColor
          );
          (existing.haloSprite.material as THREE.SpriteMaterial).color.set(
            token.threeColor
          );
          const coreScale = 0.48 + friend.magnitude * 0.13;
          existing.coreMesh.scale.setScalar(coreScale);
          return;
        }

        const groupObj = new THREE.Group();
        groupObj.position.set(...friend.position);

        // Hot luminous star core
        const coreGeo = new THREE.SphereGeometry(1, 20, 20);
        const coreMat = new THREE.MeshBasicMaterial({ color: token.glowHex });
        const coreMesh = new THREE.Mesh(coreGeo, coreMat);
        const coreScale = 0.48 + friend.magnitude * 0.13;
        coreMesh.scale.setScalar(coreScale);
        groupObj.add(coreMesh);

        // Primary corona sprite with diffraction flare
        const coronaMat = new THREE.SpriteMaterial({
          map: coronaTexture,
          color: token.threeColor,
          transparent: true,
          opacity: 0.95,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        const coronaSprite = new THREE.Sprite(coronaMat);
        groupObj.add(coronaSprite);

        // Secondary wide atmospheric halo
        const haloMat = new THREE.SpriteMaterial({
          map: coronaTexture,
          color: token.threeColor,
          transparent: true,
          opacity: 0.24,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        const haloSprite = new THREE.Sprite(haloMat);
        groupObj.add(haloSprite);

        // Generous invisible raycast collider for effortless clicking
        const hitGeo = new THREE.SphereGeometry(2.6, 12, 12);
        const hitMat = new THREE.MeshBasicMaterial({
          visible: false,
        });
        const hitMesh = new THREE.Mesh(hitGeo, hitMat);
        hitMesh.userData = { friendId: friend.id };
        groupObj.add(hitMesh);

        starsRoot.add(groupObj);

        starEntriesRef.current.set(friend.id, {
          friend,
          groupObj,
          coreMesh,
          coronaSprite,
          haloSprite,
          hitMesh,
          basePosition: new THREE.Vector3(...friend.position),
          phaseOffset: index * 1.37,
        });
      });
    }, [friends]);

    /**
     * Expose imperative camera & wallpaper export methods to parent components.
     */
    useImperativeHandle(ref, () => ({
      zoomIn: () => {
        const camera = cameraRef.current;
        const controls = controlsRef.current;
        if (!camera || !controls) return;
        const dir = camera.position.clone().sub(controls.target);
        const targetDist = Math.max(controls.minDistance, dir.length() * 0.75);
        dir.setLength(targetDist);
        flyAnimationRef.current = {
          active: true,
          startPos: camera.position.clone(),
          endPos: controls.target.clone().add(dir),
          startTarget: controls.target.clone(),
          endTarget: controls.target.clone(),
          progress: 0,
        };
      },

      zoomOut: () => {
        const camera = cameraRef.current;
        const controls = controlsRef.current;
        if (!camera || !controls) return;
        const dir = camera.position.clone().sub(controls.target);
        const targetDist = Math.min(controls.maxDistance, dir.length() * 1.32);
        dir.setLength(targetDist);
        flyAnimationRef.current = {
          active: true,
          startPos: camera.position.clone(),
          endPos: controls.target.clone().add(dir),
          startTarget: controls.target.clone(),
          endTarget: controls.target.clone(),
          progress: 0,
        };
      },

      resetCamera: () => {
        const camera = cameraRef.current;
        const controls = controlsRef.current;
        if (!camera || !controls) return;
        flyAnimationRef.current = {
          active: true,
          startPos: camera.position.clone(),
          endPos: new THREE.Vector3(0, 26, 78),
          startTarget: controls.target.clone(),
          endTarget: new THREE.Vector3(0, 0, 0),
          progress: 0,
        };
      },

      focusOnFriend: (friendId: string) => {
        const camera = cameraRef.current;
        const controls = controlsRef.current;
        const entry = starEntriesRef.current.get(friendId);
        if (!camera || !controls || !entry) return;

        const starPos = entry.groupObj.position.clone();
        // Approach from an aesthetically pleasing radial vantage angle
        const viewDir = camera.position.clone().sub(controls.target).normalize();
        if (viewDir.lengthSq() < 0.01) viewDir.set(0.2, 0.35, 0.9).normalize();

        const desiredCamPos = starPos.clone().add(viewDir.multiplyScalar(28));
        flyAnimationRef.current = {
          active: true,
          startPos: camera.position.clone(),
          endPos: desiredCamPos,
          startTarget: controls.target.clone(),
          endTarget: starPos,
          progress: 0,
        };
      },

      exportWallpaperDataUrl: async (options: WallpaperExportOptions) => {
        const renderer = rendererRef.current;
        const scene = sceneRef.current;
        const camera = cameraRef.current;
        const reticle = reticleGroupRef.current;
        if (!renderer || !scene || !camera) {
          throw new Error('3D WebGL context is not ready');
        }

        // Save current viewport renderer state
        const prevSize = new THREE.Vector2();
        renderer.getSize(prevSize);
        const prevPixelRatio = renderer.getPixelRatio();
        const prevAspect = camera.aspect;
        const prevReticleVisible = reticle ? reticle.visible : false;

        try {
          // Hide selection reticle for pristine wallpaper capture
          if (reticle) reticle.visible = false;

          camera.aspect = options.width / options.height;
          camera.updateProjectionMatrix();
          renderer.setPixelRatio(1);
          renderer.setSize(options.width, options.height, false);
          renderer.render(scene, camera);

          // Composite onto offscreen 2D canvas for cosmic vignette + optional astronomical legend
          const outCanvas = document.createElement('canvas');
          outCanvas.width = options.width;
          outCanvas.height = options.height;
          const ctx = outCanvas.getContext('2d')!;

          // Deep-space base & WebGL starfield frame
          ctx.fillStyle = '#05070E';
          ctx.fillRect(0, 0, options.width, options.height);
          ctx.drawImage(renderer.domElement, 0, 0, options.width, options.height);

          // Subtle cinematic edge vignette
          const vig = ctx.createRadialGradient(
            options.width / 2,
            options.height / 2,
            Math.min(options.width, options.height) * 0.28,
            options.width / 2,
            options.height / 2,
            Math.max(options.width, options.height) * 0.72
          );
          vig.addColorStop(0, 'rgba(5, 7, 14, 0)');
          vig.addColorStop(1, 'rgba(3, 4, 10, 0.46)');
          ctx.fillStyle = vig;
          ctx.fillRect(0, 0, options.width, options.height);

          if (options.includeWatermark) {
            const scale = Math.min(options.width, options.height) / 1080;
            const padX = Math.round(52 * scale);
            const padY = Math.round(46 * scale);

            ctx.save();
            ctx.textBaseline = 'bottom';

            // Custom galaxy title
            ctx.font = `600 ${Math.round(28 * scale)}px "Space Grotesk", system-ui, sans-serif`;
            ctx.fillStyle = 'rgba(248, 250, 252, 0.90)';
            ctx.fillText(
              options.customTitle.trim() || 'FRIENDSHIP GALAXY',
              padX,
              options.height - padY - Math.round(28 * scale)
            );

            // Subtle telemetry subtitle + constellation color dots
            ctx.font = `400 ${Math.round(15 * scale)}px "JetBrains Mono", monospace`;
            ctx.fillStyle = 'rgba(148, 163, 184, 0.80)';
            const visibleCount = friendsRef.current.filter(
              (f) => settingsRef.current.visibleGroups[f.group]
            ).length;
            const subtitle = `${visibleCount} STARS · ${linksRef.current.length} FILAMENTS`;
            ctx.fillText(subtitle, padX, options.height - padY);

            // Right-aligned constellation legend dots
            let rightCursor = options.width - padX;
            const legendY = options.height - padY - Math.round(6 * scale);
            for (const gKey of [...GROUP_ORDER].reverse()) {
              const tok = GROUP_TOKENS[gKey];
              ctx.font = `500 ${Math.round(14 * scale)}px "Inter", sans-serif`;
              ctx.fillStyle = 'rgba(226, 232, 240, 0.82)';
              const labelWidth = ctx.measureText(tok.label).width;
              ctx.fillText(tok.label, rightCursor - labelWidth, options.height - padY);

              rightCursor -= labelWidth + Math.round(14 * scale);
              ctx.beginPath();
              ctx.arc(rightCursor, legendY, Math.round(5 * scale), 0, Math.PI * 2);
              ctx.fillStyle = tok.hex;
              ctx.shadowColor = tok.hex;
              ctx.shadowBlur = Math.round(10 * scale);
              ctx.fill();
              ctx.shadowBlur = 0;

              rightCursor -= Math.round(28 * scale);
            }

            ctx.restore();
          }

          return outCanvas.toDataURL('image/png', 1.0);
        } finally {
          // Restore live interactive viewport state cleanly
          if (reticle) reticle.visible = prevReticleVisible;
          camera.aspect = prevAspect;
          camera.updateProjectionMatrix();
          renderer.setPixelRatio(prevPixelRatio);
          renderer.setSize(prevSize.x, prevSize.y, false);
          renderer.render(scene, camera);
        }
      },

      animateCollision: (payload: GalaxyCollisionPayload) => {
        const camera = cameraRef.current;
        const controls = controlsRef.current;
        const scene = sceneRef.current;
        if (!camera || !controls || !scene) return;

        // Start collision animation
        collisionAnimationRef.current = {
          active: true,
          payload,
          progress: 0,
          startTime: performance.now(),
          bridgeEntries: new Map()
        };

        // Create bridge stars group
        const bridgeStarsGroup = new THREE.Group();
        scene.add(bridgeStarsGroup);
        bridgeStarsGroupRef.current = bridgeStarsGroup;

        // Create bridge star meshes
        payload.bridgeStars.forEach((bridgeStar) => {
          const pos = bridgeStar.position as unknown as Position;
          const entry = createBridgeStar(bridgeStar, pos);
          bridgeStarsGroup.add(entry.groupObj);
          collisionAnimationRef.current.bridgeEntries.set(bridgeStar.id, entry);
        });

        // Fly camera to collision center
        const avgPos = payload.bridgeStars.reduce((sum, bs) => {
          const p = bs.position as unknown as [number, number, number];
          return [sum[0] + p[0], sum[1] + p[1], sum[2] + p[2]];
        }, [0, 0, 0]);

        const center = new THREE.Vector3(
          avgPos[0] / payload.bridgeStars.length,
          avgPos[1] / payload.bridgeStars.length + 5,
          avgPos[2] / payload.bridgeStars.length
        );

        const viewDir = new THREE.Vector3(0.2, 0.35, 0.9).normalize();
        const desiredCamPos = center.clone().add(viewDir.multiplyScalar(35));

        flyAnimationRef.current = {
          active: true,
          startPos: camera.position.clone(),
          endPos: desiredCamPos,
          startTarget: controls.target.clone(),
          endTarget: center,
          progress: 0,
        };
      },

      flyToPosition: (position: Vector3Tuple) => {
        const camera = cameraRef.current;
        const controls = controlsRef.current;
        if (!camera || !controls) return;

        const targetPos = new THREE.Vector3(...position);
        const viewDir = camera.position.clone().sub(controls.target).normalize();
        if (viewDir.lengthSq() < 0.01) viewDir.set(0.2, 0.35, 0.9).normalize();

        const desiredCamPos = targetPos.clone().add(viewDir.multiplyScalar(28));
        flyAnimationRef.current = {
          active: true,
          startPos: camera.position.clone(),
          endPos: desiredCamPos,
          startTarget: controls.target.clone(),
          endTarget: targetPos,
          progress: 0,
        };
      },
    }));

    return (
      <div className="relative w-full h-full overflow-hidden select-none">
        {/* Subtle radial atmospheric backdrop behind Three.js canvas */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 50% 45%, rgba(18, 28, 58, 0.45) 0%, rgba(5, 7, 14, 0.95) 75%)',
          }}
        />

        {/* Full-viewport Three.js WebGL Mount */}
        <div ref={containerRef} className="relative w-full h-full" />

        {/* Projected 2D Star Labels Layer (GPU-accelerated translate3d, pointer-events-none) */}
        <div
          ref={labelsContainerRef}
          className="pointer-events-none absolute inset-0 overflow-hidden"
        >
          {friends.map((friend) => {
            const token = GROUP_TOKENS[friend.group];
            const isSelected = friend.id === selectedFriendId;
            const isHovered = friend.id === hoveredFriendId;
            return (
              <div
                key={friend.id}
                ref={(el) => {
                  if (el) {
                    labelDomMapRef.current.set(friend.id, el);
                  } else {
                    labelDomMapRef.current.delete(friend.id);
                  }
                }}
                style={{ opacity: 0, left: 0, top: 0 }}
                className={`absolute will-change-transform transition-opacity duration-150 ${
                  isSelected || isHovered ? 'scale-105' : 'scale-100'
                }`}
              >
                <div
                  className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium backdrop-blur-md border shadow-lg ${
                    isSelected
                      ? 'bg-slate-900/90 border-white/35 text-white'
                      : 'bg-slate-950/75 border-white/12 text-slate-200'
                  }`}
                >
                  <span
                    className="inline-block h-2 w-2 rounded-full shrink-0"
                    style={{
                      backgroundColor: token.hex,
                      boxShadow: token.dotShadow,
                    }}
                  />
                  <span className="tracking-tight whitespace-nowrap">
                    {friend.name}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }
);

GalaxyGraph.displayName = 'GalaxyGraph';
