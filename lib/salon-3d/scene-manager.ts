import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  SALON_DIMENSIONS,
  SALON_EMPLOYEES_3D,
  SALON_SERVICE_HOTSPOTS,
  SALON_TEXTURE_ASSETS,
  SALON_ZONES,
  getHotspotById,
  getZoneById,
  type SalonEmployee3D,
  type SalonServiceHotspot,
  type SalonZone,
  type SalonZoneId,
} from '@/lib/salon-3d-data';
import { buildSalonArchitecture } from './architecture';
import { createStaffRigFactory, type StaffAvatarInstance } from './staff-models';
import { createSalonTextureLibrary } from './textures';

export type SalonQualityMode = 'ultra' | 'balanced';

export interface SalonHoverTarget {
  kind: 'hotspot' | 'employee' | 'teleport';
  id: string;
  label: string;
}

export interface Salon3DCallbacks {
  onReady?: () => void;
  onZoneChange?: (zone: SalonZone) => void;
  onSelectHotspot?: (hotspot: SalonServiceHotspot) => void;
  onSelectEmployee?: (employee: SalonEmployee3D) => void;
  onHoverTarget?: (target: SalonHoverTarget | null) => void;
  onFpsUpdate?: (fps: number) => void;
  onAutoTourChange?: (active: boolean) => void;
  onWebGLError?: (message: string) => void;
  onContextLost?: () => void;
}

export interface Salon3DController {
  focusZone: (zoneId: SalonZoneId) => void;
  focusHotspot: (hotspotId: string) => void;
  focusEmployee: (employeeId: string) => void;
  resetView: () => void;
  setQuality: (quality: SalonQualityMode) => void;
  setAutoTour: (enabled: boolean) => void;
  setSelectedHotspot: (hotspotId: string | null) => void;
  setWalkDirection: (forward: number, right: number) => void;
  getActiveZoneId: () => SalonZoneId;
  getQuality: () => SalonQualityMode;
  dispose: () => void;
}

interface CollisionCircle {
  x: number;
  z: number;
  r: number;
}

// Keep WASD / teleport walking comfortably clear of major studio fixtures
const OBSTACLE_CIRCLES: CollisionCircle[] = [
  { x: -3.75, z: 3.55, r: 1.05 },  // Curved reception desk
  { x: -5.45, z: -0.75, r: 0.55 }, // Styling chair 1
  { x: -5.45, z: 0.35, r: 0.55 },  // Styling chair 2
  { x: -5.65, z: 1.45, r: 0.45 },  // Styling stool 3
  { x: -5.85, z: -0.18, r: 0.38 }, // Rolling styling trolley
  { x: -5.65, z: -1.95, r: 0.72 }, // Backwash lounger
  { x: -5.65, z: -3.05, r: 0.78 }, // Pedicure throne + tub
  { x: -4.25, z: -4.92, r: 0.82 }, // Skin cabin facial bed west
  { x: -1.75, z: -4.92, r: 0.82 }, // Skin cabin facial bed east
  { x: 4.25, z: -1.45, r: 0.62 },  // 360 freestanding bridal mirror
  { x: 6.32, z: 3.65, r: 0.95 },   // 3-seater lounge sofa
  { x: 5.42, z: 4.72, r: 0.58 },   // Lounge velvet poufs
  { x: 6.18, z: 2.05, r: 0.55 },   // Jeannot retail tower
];

function clampWalkPoint(pos: THREE.Vector3): void {
  const wb = SALON_DIMENSIONS.walkBounds;
  pos.x = THREE.MathUtils.clamp(pos.x, wb.minX, wb.maxX);
  pos.z = THREE.MathUtils.clamp(pos.z, wb.minZ, wb.maxZ);
  pos.y = THREE.MathUtils.clamp(pos.y, 0.95, 2.85);

  for (const obs of OBSTACLE_CIRCLES) {
    const dx = pos.x - obs.x;
    const dz = pos.z - obs.z;
    const distSq = dx * dx + dz * dz;
    if (distSq < obs.r * obs.r && distSq > 1e-6) {
      const dist = Math.sqrt(distSq);
      const push = obs.r - dist;
      pos.x += (dx / dist) * push;
      pos.z += (dz / dist) * push;
    }
  }

  pos.x = THREE.MathUtils.clamp(pos.x, wb.minX, wb.maxX);
  pos.z = THREE.MathUtils.clamp(pos.z, wb.minZ, wb.maxZ);
}

export function createSalon3DController(
  container: HTMLElement,
  callbacks: Salon3DCallbacks = {}
): Salon3DController {
  let qualityMode: SalonQualityMode = 'ultra';
  let activeZoneId: SalonZoneId = SALON_ZONES[0].id;
  let selectedHotspotId: string | null = null;
  let hoveredKey: string | null = null;
  let autoTourEnabled = false;
  let autoTourElapsed = 0;
  let autoTourZoneIndex = 0;
  let disposed = false;

  // Initialize WebGLRenderer cleanly with graceful error handling
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
      alpha: false,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'WebGL initialization failed';
    callbacks.onWebGLError?.(msg);
    throw err;
  }

  const getPixelCap = (mode: SalonQualityMode) => (mode === 'ultra' ? 1.5 : 1.0);
  const initialW = Math.max(container.clientWidth, 320);
  const initialH = Math.max(container.clientHeight, 240);

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, getPixelCap(qualityMode)));
  renderer.setSize(initialW, initialH);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  renderer.domElement.style.display = 'block';
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  renderer.domElement.style.outline = 'none';
  renderer.domElement.tabIndex = 0;

  container.innerHTML = '';
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#e8e2d7');
  scene.fog = new THREE.Fog('#e8e2d7', 16, 26);

  // RoomEnvironment PMREM for photographic reflections across mirrors, chrome, ceramic & floor
  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  const roomEnv = new RoomEnvironment();
  const envRenderTarget = pmremGenerator.fromScene(roomEnv, 0.04);
  scene.environment = envRenderTarget.texture;
  roomEnv.dispose();
  pmremGenerator.dispose();

  const camera = new THREE.PerspectiveCamera(52, initialW / initialH, 0.1, 45);
  const initialZone = SALON_ZONES[0];
  camera.position.set(initialZone.cameraPos.x, initialZone.cameraPos.y, initialZone.cameraPos.z);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.075;
  controls.enablePan = true;
  controls.panSpeed = 0.7;
  controls.rotateSpeed = 0.72;
  controls.zoomSpeed = 0.85;
  controls.minDistance = 0.85;
  controls.maxDistance = 8.8;
  controls.minPolarAngle = 0.28;
  controls.maxPolarAngle = Math.PI * 0.49;
  controls.target.set(initialZone.lookAt.x, initialZone.lookAt.y, initialZone.lookAt.z);
  controls.update();

  // Build textures, architectural shell, staff avatars, and seated salon clients
  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const textures = createSalonTextureLibrary(maxAniso);

  // Preload core photo & logo assets so framed studio panels & displays appear crisp immediately
  for (const logoPath of Object.values(SALON_TEXTURE_ASSETS.logos)) {
    textures.getPhotoTexture(logoPath);
  }
  for (const photoPath of Object.values(SALON_TEXTURE_ASSETS.studioPhotos)) {
    textures.getPhotoTexture(photoPath);
  }
  for (const bgPath of Object.values(SALON_TEXTURE_ASSETS.salonBg)) {
    textures.getPhotoTexture(bgPath);
  }

  const architecture = buildSalonArchitecture(textures);
  scene.add(architecture.root);

  const staffFactory = createStaffRigFactory(textures);
  const staffInstances: StaffAvatarInstance[] = [];
  const staffById = new Map<string, SalonEmployee3D>();
  const staffHitMeshes: THREE.Object3D[] = [];

  SALON_EMPLOYEES_3D.forEach((emp, idx) => {
    staffById.set(emp.id, emp);
    const avatar = staffFactory.createEmployee(
      {
        id: emp.id,
        name: emp.name,
        role: emp.role,
        stationId: emp.stationId,
        position: emp.position,
        rotationY: emp.rotationY,
        pose: emp.pose,
        hairStyle: emp.hairStyle,
        skinTone: emp.skinTone,
        hairColor: emp.hairColor,
      },
      idx * 1.15
    );
    scene.add(avatar.group);
    staffInstances.push(avatar);
    staffHitMeshes.push(...avatar.hitMeshes);
  });

  // Add realistic seated clients at styling, backwash, and bridal chairs
  const seatedClients: THREE.Group[] = [
    staffFactory.createSeatedClient({
      variant: 'styling',
      position: [-5.45, 0, -0.75],
      rotationY: -Math.PI * 0.5,
      skinTone: '#d9a481',
      capeColor: '#05424A',
    }),
    staffFactory.createSeatedClient({
      variant: 'backwash',
      position: [-5.65, 0, -1.95],
      rotationY: Math.PI * 0.5,
      skinTone: '#cf9876',
    }),
    staffFactory.createSeatedClient({
      variant: 'bridal',
      position: [5.08, 0, -1.18],
      rotationY: -Math.PI * 0.58,
      skinTone: '#dcab8b',
    }),
  ];
  for (const clientGroup of seatedClients) {
    scene.add(clientGroup);
  }

  // Fly-to camera state
  let isFlying = false;
  const flyTargetCam = new THREE.Vector3().copy(camera.position);
  const flyTargetLook = new THREE.Vector3().copy(controls.target);

  const startFlyTo = (camPos: THREE.Vector3, lookPos: THREE.Vector3) => {
    flyTargetCam.copy(camPos);
    clampWalkPoint(flyTargetCam);
    flyTargetLook.copy(lookPos);
    isFlying = true;
  };

  const syncZoneSelection = (zoneId: SalonZoneId) => {
    activeZoneId = zoneId;
    for (const disc of architecture.teleportDiscs) {
      disc.setActive(disc.zoneId === zoneId);
    }
    callbacks.onZoneChange?.(getZoneById(zoneId));
  };

  const syncHotspotHighlights = () => {
    for (const beacon of architecture.hotspotBeacons) {
      const isHover = hoveredKey === `hotspot:${beacon.id}`;
      const isSelected = selectedHotspotId === beacon.id;
      beacon.setActive(isHover, isSelected);
    }
    for (const st of staffInstances) {
      const isHover = hoveredKey === `employee:${st.id}`;
      st.setHighlighted(isHover || (selectedHotspotId !== null && st.stationId === selectedHotspotId));
    }
  };

  const focusZone = (zoneId: SalonZoneId) => {
    const zone = getZoneById(zoneId);
    syncZoneSelection(zone.id);
    startFlyTo(
      new THREE.Vector3(zone.cameraPos.x, zone.cameraPos.y, zone.cameraPos.z),
      new THREE.Vector3(zone.lookAt.x, zone.lookAt.y, zone.lookAt.z)
    );
  };

  const focusHotspot = (hotspotId: string) => {
    const hs = getHotspotById(hotspotId);
    if (!hs) return;
    selectedHotspotId = hs.id;
    const zone = getZoneById(hs.zoneId);
    syncZoneSelection(zone.id);
    syncHotspotHighlights();

    const hsPos = new THREE.Vector3(hs.position.x, hs.position.y, hs.position.z);
    let blendedCam: THREE.Vector3;
    let lookTarget = hsPos;
    if (hs.id === 'hs_skin_facial_cabin') {
      // Position cleanly inside the frosted-glass skin cabin doorway framing both facial beds, HydraFacial & Split AC
      blendedCam = new THREE.Vector3(0.55, 1.62, -4.25);
      lookTarget = new THREE.Vector3(-3.35, 1.15, -4.85);
    } else {
      const zoneCam = new THREE.Vector3(zone.cameraPos.x, zone.cameraPos.y, zone.cameraPos.z);
      blendedCam = zoneCam.clone().lerp(hsPos, 0.22);
      blendedCam.y = THREE.MathUtils.clamp(zoneCam.y, 1.48, 1.85);
    }
    startFlyTo(blendedCam, lookTarget);
    callbacks.onSelectHotspot?.(hs);
  };

  const focusEmployee = (employeeId: string) => {
    const emp = staffById.get(employeeId);
    if (!emp) return;
    const zone = getZoneById(emp.zoneId);
    syncZoneSelection(zone.id);
    selectedHotspotId = emp.stationId;
    syncHotspotHighlights();

    const empPos = new THREE.Vector3(emp.position.x, 1.32, emp.position.z);
    const zoneCam = new THREE.Vector3(zone.cameraPos.x, zone.cameraPos.y, zone.cameraPos.z);
    const camPos = zoneCam.clone().lerp(empPos, 0.28);
    camPos.y = 1.62;
    startFlyTo(camPos, empPos);
    callbacks.onSelectEmployee?.(emp);
  };

  const setAutoTour = (enabled: boolean) => {
    if (autoTourEnabled === enabled) return;
    autoTourEnabled = enabled;
    if (enabled) {
      autoTourElapsed = 0;
      const idx = SALON_ZONES.findIndex((z) => z.id === activeZoneId);
      autoTourZoneIndex = idx >= 0 ? idx : 0;
      focusZone(SALON_ZONES[autoTourZoneIndex].id);
    }
    callbacks.onAutoTourChange?.(enabled);
  };

  // Manual interaction cancels auto-tour and fly-to
  const cancelAutoOnManual = () => {
    isFlying = false;
    if (autoTourEnabled) {
      setAutoTour(false);
    }
  };

  const handleControlsStart = () => {
    cancelAutoOnManual();
  };
  controls.addEventListener('start', handleControlsStart);

  // WASD / Arrow keyboard free-walk state
  const pressedKeys = new Set<string>();
  let externalWalkForward = 0;
  let externalWalkRight = 0;

  const isTypingTarget = (target: EventTarget | null): boolean => {
    if (!(target instanceof HTMLElement)) return false;
    const tag = target.tagName;
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (isTypingTarget(e.target)) return;
    const code = e.code;
    if (
      code === 'KeyW' ||
      code === 'KeyA' ||
      code === 'KeyS' ||
      code === 'KeyD' ||
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      code === 'ShiftLeft' ||
      code === 'ShiftRight'
    ) {
      pressedKeys.add(code);
      if (code !== 'ShiftLeft' && code !== 'ShiftRight') {
        cancelAutoOnManual();
      }
      if (code.startsWith('Arrow')) {
        e.preventDefault();
      }
    }
  };

  const onKeyUp = (e: KeyboardEvent) => {
    pressedKeys.delete(e.code);
  };

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  // GPU Raycaster for hover + click (hotspot beacons, staff avatars, teleport discs, floor)
  const raycaster = new THREE.Raycaster();
  const pointerNDC = new THREE.Vector2();
  const allPickables: THREE.Object3D[] = [...architecture.interactiveHitMeshes, ...staffHitMeshes];
  const hoverPickables: THREE.Object3D[] = allPickables.filter(
    (m) => m !== architecture.floorHitMesh
  );

  let pointerDownPos = { x: 0, y: 0 };

  const updatePointerNDC = (clientX: number, clientY: number) => {
    const rect = renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return false;
    pointerNDC.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointerNDC.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    return true;
  };

  const onPointerMove = (e: PointerEvent) => {
    if (!updatePointerNDC(e.clientX, e.clientY)) return;
    raycaster.setFromCamera(pointerNDC, camera);
    const hits = raycaster.intersectObjects(hoverPickables, false);

    if (hits.length === 0) {
      if (hoveredKey !== null) {
        hoveredKey = null;
        renderer.domElement.style.cursor = 'grab';
        syncHotspotHighlights();
        callbacks.onHoverTarget?.(null);
      }
      return;
    }

    const ud = hits[0].object.userData as {
      kind?: 'hotspot' | 'employee' | 'teleport';
      hotspotId?: string;
      employeeId?: string;
      zoneId?: SalonZoneId;
    };

    if (ud.kind === 'hotspot' && ud.hotspotId) {
      const nextKey = `hotspot:${ud.hotspotId}`;
      if (hoveredKey !== nextKey) {
        hoveredKey = nextKey;
        renderer.domElement.style.cursor = 'pointer';
        syncHotspotHighlights();
        const hs = getHotspotById(ud.hotspotId);
        callbacks.onHoverTarget?.({
          kind: 'hotspot',
          id: ud.hotspotId,
          label: hs?.title || 'Service Station',
        });
      }
    } else if (ud.kind === 'employee' && ud.employeeId) {
      const nextKey = `employee:${ud.employeeId}`;
      if (hoveredKey !== nextKey) {
        hoveredKey = nextKey;
        renderer.domElement.style.cursor = 'pointer';
        syncHotspotHighlights();
        const emp = staffById.get(ud.employeeId);
        callbacks.onHoverTarget?.({
          kind: 'employee',
          id: ud.employeeId,
          label: emp ? `${emp.name} · ${emp.role}` : 'Shree Specialist',
        });
      }
    } else if (ud.kind === 'teleport' && ud.zoneId) {
      const nextKey = `teleport:${ud.zoneId}`;
      if (hoveredKey !== nextKey) {
        hoveredKey = nextKey;
        renderer.domElement.style.cursor = 'pointer';
        syncHotspotHighlights();
        const z = getZoneById(ud.zoneId);
        callbacks.onHoverTarget?.({
          kind: 'teleport',
          id: ud.zoneId,
          label: `Walk to ${z.shortLabel}`,
        });
      }
    }
  };

  const onPointerDown = (e: PointerEvent) => {
    pointerDownPos = { x: e.clientX, y: e.clientY };
  };

  const onPointerUp = (e: PointerEvent) => {
    const moved = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
    if (moved > 6) return; // Dragging camera, not a click

    if (!updatePointerNDC(e.clientX, e.clientY)) return;
    raycaster.setFromCamera(pointerNDC, camera);
    const hits = raycaster.intersectObjects(allPickables, false);
    if (hits.length === 0) return;

    // Prioritize beacons, employees, and teleport discs over generic floor hits
    const priorityHit =
      hits.find((h) => h.object.userData?.kind !== 'floor') ?? hits[0];
    const ud = priorityHit.object.userData as {
      kind?: 'hotspot' | 'employee' | 'teleport' | 'floor';
      hotspotId?: string;
      employeeId?: string;
      zoneId?: SalonZoneId;
    };

    cancelAutoOnManual();

    if (ud.kind === 'hotspot' && ud.hotspotId) {
      focusHotspot(ud.hotspotId);
    } else if (ud.kind === 'employee' && ud.employeeId) {
      focusEmployee(ud.employeeId);
    } else if (ud.kind === 'teleport' && ud.zoneId) {
      focusZone(ud.zoneId);
    } else if (ud.kind === 'floor') {
      const hitPt = priorityHit.point;
      const gazeOffset = new THREE.Vector3().subVectors(controls.target, camera.position);
      const nextCam = new THREE.Vector3(hitPt.x, SALON_DIMENSIONS.eyeHeight, hitPt.z);
      clampWalkPoint(nextCam);
      const nextLook = nextCam.clone().add(gazeOffset);
      startFlyTo(nextCam, nextLook);
    }
  };

  renderer.domElement.style.cursor = 'grab';
  renderer.domElement.addEventListener('pointermove', onPointerMove);
  renderer.domElement.addEventListener('pointerdown', onPointerDown);
  renderer.domElement.addEventListener('pointerup', onPointerUp);

  const onContextLost = (e: Event) => {
    e.preventDefault();
    callbacks.onContextLost?.();
  };
  renderer.domElement.addEventListener('webglcontextlost', onContextLost);

  // ResizeObserver for crisp responsive viewport
  const handleResize = () => {
    if (disposed) return;
    const w = Math.max(container.clientWidth, 1);
    const h = Math.max(container.clientHeight, 1);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  };

  const resizeObserver = new ResizeObserver(handleResize);
  resizeObserver.observe(container);
  window.addEventListener('resize', handleResize);

  // Pause GPU rendering automatically when embedded viewport is scrolled off-screen
  let isInViewport = true;
  let hasRenderedOnce = false;
  const intersectionObserver =
    typeof IntersectionObserver !== 'undefined'
      ? new IntersectionObserver(
          (entries) => {
            const entry = entries[0];
            if (!entry) return;
            const visibleNow = entry.isIntersecting;
            if (visibleNow && !isInViewport) {
              lastFrameMs = performance.now();
              fpsFrameCount = 0;
              fpsAccumulatorMs = 0;
            }
            isInViewport = visibleNow;
          },
          { threshold: 0.01 }
        )
      : null;
  intersectionObserver?.observe(container);

  // Render Loop & FPS Meter
  const forwardVec = new THREE.Vector3();
  const rightVec = new THREE.Vector3();
  const moveDelta = new THREE.Vector3();
  const upAxis = new THREE.Vector3(0, 1, 0);

  let rafId = 0;
  let lastFrameMs = performance.now();
  let fpsAccumulatorMs = 0;
  let fpsFrameCount = 0;
  let totalElapsed = 0;
  let shadowFrameCounter = 0;

  // Trigger initial zone sync
  syncZoneSelection(initialZone.id);
  callbacks.onReady?.();

  const animate = (nowMs: number) => {
    if (disposed) return;
    rafId = requestAnimationFrame(animate);

    if (!isInViewport && hasRenderedOnce) {
      lastFrameMs = nowMs;
      return;
    }

    const rawDelta = (nowMs - lastFrameMs) / 1000;
    lastFrameMs = nowMs;
    const delta = Math.min(rawDelta, 0.05);
    totalElapsed += delta;

    // Live FPS sampling every ~500ms
    fpsFrameCount += 1;
    fpsAccumulatorMs += rawDelta * 1000;
    if (fpsAccumulatorMs >= 500) {
      const fps = Math.min(120, Math.round((fpsFrameCount * 1000) / fpsAccumulatorMs));
      callbacks.onFpsUpdate?.(fps);
      fpsFrameCount = 0;
      fpsAccumulatorMs = 0;
    }

    // Auto-tour progression
    if (autoTourEnabled) {
      autoTourElapsed += delta;
      if (autoTourElapsed >= 6.5) {
        autoTourElapsed = 0;
        autoTourZoneIndex = (autoTourZoneIndex + 1) % SALON_ZONES.length;
        focusZone(SALON_ZONES[autoTourZoneIndex].id);
      }
    }

    // Exponential fly-to interpolation
    if (isFlying) {
      const alpha = 1 - Math.exp(-5.4 * delta);
      camera.position.lerp(flyTargetCam, alpha);
      controls.target.lerp(flyTargetLook, alpha);
      if (
        camera.position.distanceToSquared(flyTargetCam) < 0.0004 &&
        controls.target.distanceToSquared(flyTargetLook) < 0.0004
      ) {
        camera.position.copy(flyTargetCam);
        controls.target.copy(flyTargetLook);
        isFlying = false;
      }
    }

    // WASD / Arrow / Touch Free-Walk movement
    let moveForward = externalWalkForward;
    let moveRight = externalWalkRight;
    if (pressedKeys.has('KeyW') || pressedKeys.has('ArrowUp')) moveForward += 1;
    if (pressedKeys.has('KeyS') || pressedKeys.has('ArrowDown')) moveForward -= 1;
    if (pressedKeys.has('KeyD') || pressedKeys.has('ArrowRight')) moveRight += 1;
    if (pressedKeys.has('KeyA') || pressedKeys.has('ArrowLeft')) moveRight -= 1;

    if (moveForward !== 0 || moveRight !== 0) {
      const sprint = pressedKeys.has('ShiftLeft') || pressedKeys.has('ShiftRight') ? 1.65 : 1.0;
      const walkSpeed = 3.2 * sprint * delta;

      camera.getWorldDirection(forwardVec);
      forwardVec.y = 0;
      if (forwardVec.lengthSq() > 1e-6) {
        forwardVec.normalize();
      } else {
        forwardVec.set(0, 0, -1);
      }
      rightVec.crossVectors(forwardVec, upAxis).normalize();

      moveDelta
        .set(0, 0, 0)
        .addScaledVector(forwardVec, moveForward)
        .addScaledVector(rightVec, moveRight);

      if (moveDelta.lengthSq() > 1e-6) {
        moveDelta.normalize().multiplyScalar(walkSpeed);
        const prevCam = camera.position.clone();
        camera.position.add(moveDelta);
        clampWalkPoint(camera.position);
        const appliedDelta = camera.position.clone().sub(prevCam);
        controls.target.add(appliedDelta);
      }
    }

    // Clamp camera inside studio interior bounds even when orbiting
    clampWalkPoint(camera.position);

    controls.update();
    architecture.update(totalElapsed, delta, activeZoneId, camera.position);
    for (const st of staffInstances) {
      st.update(totalElapsed, delta);
    }

    if (qualityMode === 'ultra' && shadowFrameCounter++ % 4 === 0) {
      renderer.shadowMap.needsUpdate = true;
    }

    renderer.render(scene, camera);
    hasRenderedOnce = true;
  };

  rafId = requestAnimationFrame(animate);

  return {
    focusZone,
    focusHotspot,
    focusEmployee,
    resetView: () => {
      selectedHotspotId = null;
      syncHotspotHighlights();
      focusZone(SALON_ZONES[0].id);
    },
    setQuality: (mode: SalonQualityMode) => {
      qualityMode = mode;
      const isUltra = mode === 'ultra';
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, getPixelCap(mode)));
      renderer.shadowMap.enabled = isUltra;
      architecture.setQualityMode(mode);
      if (isUltra) {
        renderer.shadowMap.needsUpdate = true;
      }
    },
    setAutoTour,
    setSelectedHotspot: (hotspotId: string | null) => {
      selectedHotspotId = hotspotId;
      syncHotspotHighlights();
    },
    setWalkDirection: (forward: number, right: number) => {
      externalWalkForward = THREE.MathUtils.clamp(forward, -1, 1);
      externalWalkRight = THREE.MathUtils.clamp(right, -1, 1);
      if (forward !== 0 || right !== 0) {
        cancelAutoOnManual();
      }
    },
    getActiveZoneId: () => activeZoneId,
    getQuality: () => qualityMode,
    dispose: () => {
      if (disposed) return;
      disposed = true;
      cancelAnimationFrame(rafId);

      resizeObserver.disconnect();
      intersectionObserver?.disconnect();
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      controls.removeEventListener('start', handleControlsStart);

      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);

      controls.dispose();
      staffFactory.dispose();
      architecture.dispose();
      textures.dispose();
      envRenderTarget.dispose();
      renderer.dispose();

      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    },
  };
}
