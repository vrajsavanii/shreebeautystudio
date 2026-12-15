import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  SALON_DIMENSIONS,
  SALON_INTERIOR_PALETTE,
  SALON_MICRO_PROPS,
  SALON_PHOTO_GALLERY_PANELS,
  SALON_SERVICE_HOTSPOTS,
  SALON_ZONES,
  type SalonZoneId,
} from '@/lib/salon-3d-data';
import type { SalonTextureSet } from './textures';

export interface HotspotBeaconEntry {
  id: string;
  zoneId: SalonZoneId;
  group: THREE.Group;
  hitMesh: THREE.Mesh;
  ringMesh: THREE.Mesh;
  coreMesh: THREE.Mesh;
  baseY: number;
  setActive: (hovered: boolean, selected: boolean) => void;
}

export interface TeleportDiscEntry {
  zoneId: SalonZoneId;
  mesh: THREE.Mesh;
  ring: THREE.Mesh;
  position: THREE.Vector3;
  setActive: (active: boolean) => void;
}

export interface SalonArchitectureBuild {
  root: THREE.Group;
  floorHitMesh: THREE.Mesh;
  hotspotBeacons: HotspotBeaconEntry[];
  teleportDiscs: TeleportDiscEntry[];
  interactiveHitMeshes: THREE.Object3D[];
  setQualityMode: (quality: 'ultra' | 'balanced') => void;
  update: (elapsed: number, delta: number, activeZoneId?: SalonZoneId, cameraPos?: THREE.Vector3) => void;
  dispose: () => void;
}

function createCapsuleShape(width: number, height: number): THREE.Shape {
  const r = width * 0.5;
  const straightHalf = Math.max(0.05, (height - width) * 0.5);
  const shape = new THREE.Shape();
  shape.moveTo(-r, -straightHalf);
  shape.lineTo(-r, straightHalf);
  shape.absarc(0, straightHalf, r, Math.PI, 0, true);
  shape.lineTo(r, -straightHalf);
  shape.absarc(0, -straightHalf, r, 0, Math.PI, true);
  return shape;
}

function normalizeForMerge(source: THREE.BufferGeometry, matrix: THREE.Matrix4): THREE.BufferGeometry {
  const g = source.index ? source.toNonIndexed() : source.clone();
  g.clearGroups();
  if (!g.attributes.normal) {
    g.computeVertexNormals();
  }
  const count = g.attributes.position.count;
  if (!g.attributes.uv) {
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
  }
  for (const attrName of Object.keys(g.attributes)) {
    if (attrName !== 'position' && attrName !== 'normal' && attrName !== 'uv') {
      g.deleteAttribute(attrName);
    }
  }
  g.applyMatrix4(matrix);
  return g;
}

export function buildSalonArchitecture(textures: SalonTextureSet): SalonArchitectureBuild {
  const root = new THREE.Group();
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const reflectors: Reflector[] = [];
  const fallbackMirrors: THREE.Mesh[] = [];
  const ceilingFans: THREE.Group[] = [];
  const pointLights: THREE.PointLight[] = [];
  const hotspotBeacons: HotspotBeaconEntry[] = [];
  const teleportDiscs: TeleportDiscEntry[] = [];
  const interactiveHitMeshes: THREE.Object3D[] = [];
  let currentQuality: 'ultra' | 'balanced' = 'ultra';
  let lastZoneId: SalonZoneId | undefined;
  let lastCameraPos: THREE.Vector3 | undefined;
  let keyShadowLight: THREE.DirectionalLight | null = null;

  const throttleReflector = (reflector: Reflector, intervalFrames: number) => {
    let frameCounter = 0;
    const orig = reflector.onBeforeRender;
    reflector.onBeforeRender = function (renderer, scene, camera, geometry, material, group) {
      const shouldRender = frameCounter % intervalFrames === 0;
      frameCounter += 1;
      if (!shouldRender) return;
      orig.call(this, renderer, scene, camera, geometry, material, group);
    };
  };

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  const P = SALON_INTERIOR_PALETTE;
  const D = SALON_DIMENSIONS;

  // Shared Architectural Materials
  const floorMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.floorColor,
      roughnessMap: textures.floorRoughness,
      bumpMap: textures.floorBump,
      bumpScale: 0.004,
      roughness: 0.34,
      metalness: 0.08,
      envMapIntensity: 0.95,
    })
  );

  const wallMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.wallColor,
      bumpMap: textures.wallBump,
      bumpScale: 0.004,
      roughness: 0.52,
      metalness: 0.04,
      envMapIntensity: 0.65,
    })
  );

  const ceilingMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: P.ceilingWhite,
      roughness: 0.85,
      metalness: 0.02,
    })
  );

  const matteBlackMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: P.matteBlackFrame,
      roughness: 0.38,
      metalness: 0.52,
    })
  );

  const chromeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: P.chromeSteel,
      roughness: 0.09,
      metalness: 0.94,
      envMapIntensity: 1.4,
    })
  );

  const brassGoldMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: P.brandGold,
      roughness: 0.22,
      metalness: 0.88,
      envMapIntensity: 1.25,
    })
  );

  const upholsteryTealMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: P.upholsteryTeal,
      roughness: 0.48,
      metalness: 0.08,
      envMapIntensity: 0.7,
    })
  );

  const quiltedTealMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: P.quiltedTeal,
      bumpMap: textures.diamondQuiltBump,
      bumpScale: 0.012,
      roughness: 0.44,
      metalness: 0.08,
    })
  );

  const flutedTealMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.flutedTealColor,
      bumpMap: textures.flutedTealBump,
      bumpScale: 0.018,
      roughness: 0.42,
      metalness: 0.1,
    })
  );

  const ceramicBlackMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: P.ceramicBlack,
      roughness: 0.08,
      metalness: 0.22,
      envMapIntensity: 1.35,
    })
  );

  const honeyOakMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.woodPanelColor,
      roughnessMap: textures.woodPanelRoughness,
      roughness: 0.56,
      metalness: 0.06,
    })
  );

  const walnutMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: P.walnutWood,
      roughness: 0.42,
      metalness: 0.08,
    })
  );

  const beigeLeatherMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: P.beigeLeather,
      roughness: 0.5,
      metalness: 0.04,
    })
  );

  const stoneCounterMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: P.vanityStoneTop,
      roughness: 0.3,
      metalness: 0.1,
    })
  );

  const whiteCounterMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: P.receptionCounterWhite,
      roughness: 0.18,
      metalness: 0.06,
      envMapIntensity: 0.9,
    })
  );

  const mirrorEnvMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xdbe5e7,
      metalness: 0.96,
      roughness: 0.04,
      envMapIntensity: 1.55,
    })
  );

  const ledEmissiveMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: P.ledMirrorGlow,
      emissive: P.ledMirrorGlow,
      emissiveIntensity: 1.45,
      roughness: 0.2,
    })
  );

  const warmEmissiveMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: P.warmCeilingLight,
      emissive: P.warmCeilingLight,
      emissiveIntensity: 1.55,
      roughness: 0.2,
    })
  );

  const frostedGlassMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: P.frostedGlass,
      transparent: true,
      opacity: 0.28,
      roughness: 0.34,
      metalness: 0.12,
      envMapIntensity: 0.95,
      depthWrite: false,
    })
  );

  const clearGlassMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xeaf4f3,
      transparent: true,
      opacity: 0.16,
      roughness: 0.08,
      metalness: 0.18,
      envMapIntensity: 1.1,
      depthWrite: false,
    })
  );

  const plantPotMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x0e5059, roughness: 0.35, metalness: 0.12 })
  );
  const stonePlanterMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x54595e, roughness: 0.72, metalness: 0.05 })
  );
  const foliageMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x35693c, roughness: 0.65, metalness: 0.02 })
  );
  const petalCrimsonMat = trackMat(
    new THREE.MeshStandardMaterial({ color: P.petalCrimson, roughness: 0.6, metalness: 0.04 })
  );
  const curtainMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.curtainPleatColor,
      bumpMap: textures.curtainPleatBump,
      bumpScale: 0.022,
      roughness: 0.85,
      metalness: 0.02,
      side: THREE.DoubleSide,
    })
  );
  const switchboardMat = trackMat(
    new THREE.MeshStandardMaterial({ color: P.switchboardCharcoal, roughness: 0.36, metalness: 0.28 })
  );
  const copperMat = trackMat(
    new THREE.MeshStandardMaterial({ color: P.copperKalash, roughness: 0.24, metalness: 0.82, envMapIntensity: 1.2 })
  );
  const splitAcMat = trackMat(
    new THREE.MeshStandardMaterial({ color: P.splitAcWhite, roughness: 0.26, metalness: 0.08 })
  );
  const paddedNeckMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#4e5358', roughness: 0.55, metalness: 0.06 })
  );
  const poufMaterials = {
    terracotta: trackMat(new THREE.MeshStandardMaterial({ color: P.poufTerracotta, roughness: 0.78, metalness: 0.04 })),
    mustard: trackMat(new THREE.MeshStandardMaterial({ color: P.poufMustard, roughness: 0.78, metalness: 0.04 })),
    teal: trackMat(new THREE.MeshStandardMaterial({ color: P.poufTeal, roughness: 0.78, metalness: 0.04 })),
  };
  const bronzeIdolMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#2b2421', roughness: 0.34, metalness: 0.55 })
  );

  // =========================================================================
  // 1. ARCHITECTURAL SHELL (Floor, Perimeter Walls, Baseboards, Ceiling)
  // =========================================================================
  const floorHitMesh = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(D.width, D.depth)),
    floorMat
  );
  floorHitMesh.rotation.x = -Math.PI * 0.5;
  floorHitMesh.receiveShadow = true;
  floorHitMesh.userData = { kind: 'floor', noBatch: true };
  root.add(floorHitMesh);
  interactiveHitMeshes.push(floorHitMesh);

  const ceiling = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(D.width, D.depth)), ceilingMat);
  ceiling.rotation.x = Math.PI * 0.5;
  ceiling.position.y = D.height;
  root.add(ceiling);

  const addWall = (w: number, h: number, x: number, y: number, z: number, ry: number) => {
    const wall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, h, D.wallThickness)), wallMat);
    wall.position.set(x, y, z);
    wall.rotation.y = ry;
    root.add(wall);

    // Sleek matte black skirting reveal along floor
    const skirt = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, 0.09, D.wallThickness + 0.02)), matteBlackMat);
    skirt.position.set(x, 0.045, z);
    skirt.rotation.y = ry;
    root.add(skirt);
  };

  // North, South, West, East perimeter walls
  addWall(D.width + D.wallThickness, D.height, 0, D.height / 2, D.bounds.minZ - D.wallThickness / 2, 0);
  addWall(D.width + D.wallThickness, D.height, 0, D.height / 2, D.bounds.maxZ + D.wallThickness / 2, 0);
  addWall(D.depth, D.height, D.bounds.minX - D.wallThickness / 2, D.height / 2, 0, Math.PI / 2);
  addWall(D.depth, D.height, D.bounds.maxX + D.wallThickness / 2, D.height / 2, 0, Math.PI / 2);

  // =========================================================================
  // 2. LIGHTING RIG & CEILING FIXTURES (Tracks, Recessed Downlights, Fans)
  // =========================================================================
  const hemi = new THREE.HemisphereLight(0xfffaf0, 0xd9cfc2, 0.86);
  root.add(hemi);

  keyShadowLight = new THREE.DirectionalLight(0xfff5e4, 1.42);
  keyShadowLight.position.set(2.5, 5.4, 3.2);
  keyShadowLight.castShadow = true;
  keyShadowLight.shadow.mapSize.set(1024, 1024);
  keyShadowLight.shadow.camera.near = 0.5;
  keyShadowLight.shadow.camera.far = 16;
  keyShadowLight.shadow.camera.left = -8.5;
  keyShadowLight.shadow.camera.right = 8.5;
  keyShadowLight.shadow.camera.top = 7.5;
  keyShadowLight.shadow.camera.bottom = -7.5;
  keyShadowLight.shadow.bias = -0.0005;
  root.add(keyShadowLight);

  const zoneLights: Array<[number, number, number, number, number, number]> = [
    [-3.8, 3.25, 1.2, 0xfff5e4, 2.3, 11.5],  // West Styling & Reception fill
    [-4.2, 3.25, -3.1, 0xfff0d8, 1.9, 9.5],  // Backwash, Retail Wall & Skin Cabin
    [4.6, 3.15, 0.7, 0xffebbf, 2.4, 11.5],   // East Bridal Suite & Lounge
  ];
  for (const [lx, ly, lz, color, intensity, distance] of zoneLights) {
    const pt = new THREE.PointLight(color, intensity, distance, 1.35);
    pt.position.set(lx, ly, lz);
    root.add(pt);
    pointLights.push(pt);
  }

  // Recessed circular ceiling downlight pucks
  const puckGeo = trackGeo(new THREE.CylinderGeometry(0.11, 0.11, 0.025, 16));
  const downlightCoords: Array<[number, number]> = [
    [-4.6, 3.9], [-1.8, 3.9], [2.4, 3.9], [5.2, 3.5],
    [-4.8, 1.2], [-4.8, -0.4], [-4.8, -2.2], [-1.8, -0.2],
    [1.6, -1.4], [4.4, -1.4], [5.8, -2.4], [-3.2, -4.5],
  ];
  for (const [px, pz] of downlightCoords) {
    const puck = new THREE.Mesh(puckGeo, warmEmissiveMat);
    puck.position.set(px, D.height - 0.012, pz);
    root.add(puck);
  }

  // Architectural black ceiling LED track frames (Reception & Bridal)
  const addCeilingLedTrack = (cx: number, cz: number, w: number, d: number) => {
    const group = new THREE.Group();
    group.position.set(cx, D.height - 0.03, cz);
    const barThick = 0.055;
    const bars: Array<[number, number, number, number]> = [
      [w, barThick, 0, -d / 2],
      [w, barThick, 0, d / 2],
      [barThick, d, -w / 2, 0],
      [barThick, d, w / 2, 0],
    ];
    for (const [bw, bd, bx, bz] of bars) {
      const bar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(bw, 0.04, bd)), matteBlackMat);
      bar.position.set(bx, 0, bz);
      const glow = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(bw * 0.94, 0.01, bd * 0.6)), warmEmissiveMat);
      glow.position.set(bx, -0.021, bz);
      group.add(bar, glow);
    }
    root.add(group);
  };
  const M = SALON_MICRO_PROPS;
  addCeilingLedTrack(
    M.receptionAndLounge.ceilingTrackAndFan.trackCenter.x,
    M.receptionAndLounge.ceilingTrackAndFan.trackCenter.z,
    M.receptionAndLounge.ceilingTrackAndFan.trackWidth,
    M.receptionAndLounge.ceilingTrackAndFan.trackDepth
  );
  addCeilingLedTrack(-3.8, 3.6, 3.2, 2.2);
  addCeilingLedTrack(4.6, -1.4, 2.8, 2.4);

  // 4-Way White Ceiling Cassette AC above Styling Hall (1.8, 3.55, 0.45)
  const cassetteAc = new THREE.Group();
  cassetteAc.position.set(
    M.stylingFloor.ceilingCassetteAc.position.x,
    M.stylingFloor.ceilingCassetteAc.position.y,
    M.stylingFloor.ceilingCassetteAc.position.z
  );
  const acPanel = new THREE.Mesh(
    trackGeo(
      new RoundedBoxGeometry(
        M.stylingFloor.ceilingCassetteAc.width,
        0.05,
        M.stylingFloor.ceilingCassetteAc.depth,
        1,
        0.015
      )
    ),
    splitAcMat
  );
  cassetteAc.add(acPanel);
  const acGrille = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.46, 0.055, 0.46)), ceilingMat);
  cassetteAc.add(acGrille);
  for (const [vx, vz, vw, vd] of [
    [0, -0.34, 0.62, 0.045],
    [0, 0.34, 0.62, 0.045],
    [-0.34, 0, 0.045, 0.62],
    [0.34, 0, 0.045, 0.62],
  ]) {
    const vent = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(vw, 0.056, vd)), switchboardMat);
    vent.position.set(vx, -0.002, vz);
    cassetteAc.add(vent);
  }
  root.add(cassetteAc);

  // 3 Ceiling Fans (2 over Styling/Backwash + 1 centered in Reception/Lounge track)
  const addCeilingFan = (fx: number, fz: number) => {
    const fan = new THREE.Group();
    fan.position.set(fx, D.height - 0.24, fz);

    const rod = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.022, 0.022, 0.24, 10)), matteBlackMat);
    rod.position.y = 0.12;
    const hub = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.11, 0.11, 0.07, 16)), matteBlackMat);
    const ring = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.11, 0.008, 6, 20)), chromeMat);
    ring.rotation.x = Math.PI * 0.5;
    fan.add(rod, hub, ring);

    const bladesGroup = new THREE.Group();
    bladesGroup.position.set(fx, D.height - 0.24, fz);
    bladesGroup.userData.noBatch = true;
    const bladeParts: THREE.BufferGeometry[] = [];
    const tempMatrix = new THREE.Matrix4();
    const rotYMat = new THREE.Matrix4();
    const bladeMat = new THREE.Matrix4().makeRotationX(0.14);
    const bladePosMat = new THREE.Matrix4().makeTranslation(0.34, 0, 0);
    const bladeGeo = trackGeo(new THREE.BoxGeometry(0.54, 0.01, 0.11));
    for (let b = 0; b < 3; b++) {
      rotYMat.makeRotationY((b * Math.PI * 2) / 3);
      tempMatrix.multiplyMatrices(rotYMat, bladePosMat).multiply(bladeMat);
      bladeParts.push(normalizeForMerge(bladeGeo, tempMatrix));
    }
    const mergedBladesGeo = trackGeo(mergeGeometries(bladeParts, false));
    for (const bp of bladeParts) bp.dispose();
    const mergedBladesMesh = new THREE.Mesh(mergedBladesGeo, matteBlackMat);
    mergedBladesMesh.userData.noBatch = true;
    bladesGroup.add(mergedBladesMesh);

    root.add(fan, bladesGroup);
    ceilingFans.push(bladesGroup);
  };
  for (const fp of M.stylingFloor.ceilingFans) {
    addCeilingFan(fp.x, fp.z);
  }
  addCeilingFan(M.receptionAndLounge.ceilingTrackAndFan.fanPosition.x, M.receptionAndLounge.ceilingTrackAndFan.fanPosition.z);

  // =========================================================================
  // 3. HELPER PROP BUILDERS (Plants, Curtains, Switchboards, Shrines, Chairs)
  // =========================================================================
  const addPottedPlant = (
    px: number,
    py: number,
    pz: number,
    scale = 1,
    potKind: 'teal' | 'brass' | 'stone' = 'teal',
    withPetals = false
  ) => {
    const g = new THREE.Group();
    g.position.set(px, py, pz);
    g.scale.setScalar(scale);

    const pMat = potKind === 'brass' ? brassGoldMat : potKind === 'stone' ? stonePlanterMat : plantPotMat;
    if (potKind === 'brass') {
      // Gold stand legs + brass pot matching 0U3A2566
      const pot = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.115, 0.095, 0.16, 16)), brassGoldMat);
      pot.position.y = 0.14;
      g.add(pot);
      for (let l = 0; l < 3; l++) {
        const a = (l / 3) * Math.PI * 2;
        const leg = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.009, 0.009, 0.15, 6)), brassGoldMat);
        leg.position.set(Math.cos(a) * 0.09, 0.075, Math.sin(a) * 0.09);
        g.add(leg);
      }
    } else {
      const pot = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.125, 0.095, 0.22, 16)), pMat);
      pot.position.y = 0.11;
      pot.castShadow = true;
      g.add(pot);
    }

    for (let i = 0; i < 6; i++) {
      const leaf = new THREE.Mesh(trackGeo(new THREE.CapsuleGeometry(0.032, 0.14, 4, 8)), foliageMat);
      const ang = (i / 6) * Math.PI * 2;
      leaf.position.set(Math.cos(ang) * 0.06, 0.3 + (i % 2) * 0.04, Math.sin(ang) * 0.06);
      leaf.rotation.set(Math.sin(ang) * 0.5, ang, Math.cos(ang) * 0.5);
      g.add(leaf);
    }

    if (withPetals) {
      for (let p = 0; p < 10; p++) {
        const ang = (p / 10) * Math.PI * 2 + 0.2;
        const petal = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.022, 6, 5)), petalCrimsonMat);
        petal.scale.set(1.2, 0.28, 0.9);
        petal.position.set(Math.cos(ang) * 0.155, 0.008, Math.sin(ang) * 0.155);
        g.add(petal);
      }
    }
    root.add(g);
  };

  const addPleatedCurtain = (
    start: { x: number; y: number; z: number },
    end: { x: number; y: number; z: number },
    height: number
  ) => {
    const dx = end.x - start.x;
    const dz = end.z - start.z;
    const len = Math.hypot(dx, dz);
    const angle = Math.atan2(dx, dz);
    const group = new THREE.Group();
    group.position.set((start.x + end.x) / 2, start.y, (start.z + end.z) / 2);
    group.rotation.y = angle - Math.PI / 2;

    const cloth = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(len, height, 1, 1)), curtainMat);
    cloth.position.y = height / 2;
    const trackRod = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(len + 0.06, 0.04, 0.05)), matteBlackMat);
    trackRod.position.y = height + 0.02;
    group.add(cloth, trackRod);
    root.add(group);
  };

  const addWallSwitchboard = (x: number, y: number, z: number, ry: number, modules: number) => {
    const w = Math.max(0.14, modules * 0.032);
    const plate = new THREE.Mesh(trackGeo(new RoundedBoxGeometry(w, 0.1, 0.022, 1, 0.006)), switchboardMat);
    plate.position.set(x, y, z);
    plate.rotation.y = ry;
    const count = Math.min(6, Math.max(2, Math.floor(modules / 2)));
    for (let i = 0; i < count; i++) {
      const rx = -w / 2 + 0.03 + (i / Math.max(1, count - 1)) * (w - 0.06);
      const sw = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.022, 0.045, 0.026)), matteBlackMat);
      sw.position.set(rx, 0, 0.004);
      plate.add(sw);
    }
    root.add(plate);
  };

  const marigoldMat = trackMat(new THREE.MeshStandardMaterial({ color: '#e8951e', roughness: 0.7 }));
  const mandalaPlateMat = trackMat(new THREE.MeshStandardMaterial({ map: textures.folkPlateTextures.mandala, roughness: 0.45 }));
  const topLedgeMaterials = new Map<string, THREE.MeshStandardMaterial>();
  const figMaterials = ['#c43b2c', '#258b9d', '#e0a22e'].map((hex) =>
    trackMat(new THREE.MeshStandardMaterial({ color: hex, roughness: 0.5 }))
  );

  const addMeditatingIdol = (x: number, y: number, z: number, scale = 1, withMarigolds = false) => {
    const idol = new THREE.Group();
    idol.position.set(x, y, z);
    idol.scale.setScalar(scale);

    const base = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.085, 0.095, 0.035, 14)), bronzeIdolMat);
    base.position.y = 0.018;
    const body = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.068, 12, 10)), bronzeIdolMat);
    body.scale.set(1.05, 1.15, 0.92);
    body.position.y = 0.095;
    const head = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.045, 12, 10)), bronzeIdolMat);
    head.position.y = 0.185;
    const crown = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.034, 0.062, 10)), brassGoldMat);
    crown.position.y = 0.245;
    idol.add(base, body, head, crown);

    if (withMarigolds) {
      for (const mx of [-0.12, 0.12]) {
        const flower = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.028, 8, 6)), marigoldMat);
        flower.position.set(mx, 0.022, 0.02);
        idol.add(flower);
      }
    }
    root.add(idol);
  };

  const addFoldedTowelStack = (x: number, y: number, z: number, count = 2, mat: THREE.Material = whiteCounterMat) => {
    for (let i = 0; i < count; i++) {
      const towel = new THREE.Mesh(trackGeo(new RoundedBoxGeometry(0.24, 0.045, 0.18, 1, 0.015)), mat);
      towel.position.set(x, y + i * 0.048, z);
      towel.rotation.y = (i % 2) * 0.08;
      root.add(towel);
    }
  };

  const addZonePlaque = (title: string, subtitle: string, x: number, y: number, z: number, ry: number) => {
    const tex = textures.createZoneSignTexture(title, subtitle);
    const frame = new THREE.Mesh(
      trackGeo(new RoundedBoxGeometry(1.42, 0.44, 0.04, 2, 0.015)),
      brassGoldMat
    );
    frame.position.set(x, y, z);
    frame.rotation.y = ry;

    const face = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(1.36, 0.39)),
      trackMat(new THREE.MeshBasicMaterial({ map: tex }))
    );
    face.position.z = 0.022;
    frame.add(face);
    root.add(frame);
  };

  const addHydraulicStylingChair = (
    cx: number,
    cz: number,
    ry: number,
    highBack: boolean,
    withReclineLever = false
  ) => {
    const chair = new THREE.Group();
    chair.position.set(cx, 0, cz);
    chair.rotation.y = ry;

    // Square mirror-chrome base + hydraulic piston + foot pedal pump
    const base = new THREE.Mesh(
      trackGeo(new RoundedBoxGeometry(0.56, 0.03, 0.56, 2, 0.01)),
      chromeMat
    );
    base.position.y = 0.015;
    base.receiveShadow = true;
    const piston = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.045, 0.055, 0.4, 16)), chromeMat);
    piston.position.y = 0.22;
    piston.castShadow = true;

    const pumpPedal = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.01, 0.01, 0.24, 8)), chromeMat);
    pumpPedal.rotation.x = Math.PI * 0.45;
    pumpPedal.position.set(-0.1, 0.14, -0.14);

    // Footrest U-bar
    const footBar = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.18, 0.012, 8, 18, Math.PI)), chromeMat);
    footBar.rotation.x = Math.PI * 0.5;
    footBar.position.set(0, 0.16, 0.25);

    // Cushioned teal seat
    const seat = new THREE.Mesh(
      trackGeo(new RoundedBoxGeometry(0.54, 0.11, 0.52, 2, 0.04)),
      upholsteryTealMat
    );
    seat.position.y = 0.45;
    seat.castShadow = true;

    if (highBack) {
      const backrest = new THREE.Mesh(
        trackGeo(new RoundedBoxGeometry(0.52, 0.56, 0.11, 2, 0.04)),
        upholsteryTealMat
      );
      backrest.position.set(0, 0.76, -0.22);
      backrest.rotation.x = -0.1;
      backrest.castShadow = true;

      const headrest = new THREE.Mesh(
        trackGeo(new RoundedBoxGeometry(0.24, 0.13, 0.08, 1, 0.03)),
        upholsteryTealMat
      );
      headrest.position.set(0, 1.12, -0.27);
      chair.add(backrest, headrest);

      // Sleek rectangular chrome loop arms + upholstery inner panels
      for (const side of [-1, 1]) {
        const armSide = new THREE.Mesh(
          trackGeo(new RoundedBoxGeometry(0.055, 0.24, 0.44, 1, 0.02)),
          upholsteryTealMat
        );
        armSide.position.set(side * 0.28, 0.56, -0.02);

        const chromeRail = new THREE.Mesh(
          trackGeo(new RoundedBoxGeometry(0.032, 0.032, 0.44, 1, 0.01)),
          chromeMat
        );
        chromeRail.position.set(side * 0.28, 0.68, -0.01);
        chair.add(armSide, chromeRail);
      }

      if (withReclineLever) {
        const lever = new THREE.Mesh(trackGeo(new RoundedBoxGeometry(0.03, 0.09, 0.05, 1, 0.01)), matteBlackMat);
        lever.position.set(0.32, 0.46, 0.08);
        chair.add(lever);
      }
    } else {
      // Curved bucket chair with signature rear lumbar cutout (Chair #2 in frame_23.jpg)
      const backLeft = new THREE.Mesh(trackGeo(new RoundedBoxGeometry(0.14, 0.36, 0.1, 1, 0.03)), upholsteryTealMat);
      backLeft.position.set(-0.18, 0.72, -0.2);
      const backRight = new THREE.Mesh(trackGeo(new RoundedBoxGeometry(0.14, 0.36, 0.1, 1, 0.03)), upholsteryTealMat);
      backRight.position.set(0.18, 0.72, -0.2);
      const backRimTop = new THREE.Mesh(trackGeo(new RoundedBoxGeometry(0.52, 0.16, 0.1, 2, 0.04)), upholsteryTealMat);
      backRimTop.position.set(0, 0.84, -0.21);
      chair.add(backLeft, backRight, backRimTop);

      for (const side of [-1, 1]) {
        const curvedArm = new THREE.Mesh(
          trackGeo(new RoundedBoxGeometry(0.06, 0.2, 0.38, 1, 0.025)),
          upholsteryTealMat
        );
        curvedArm.position.set(side * 0.27, 0.61, -0.04);
        chair.add(curvedArm);
      }
    }

    chair.add(base, piston, pumpPedal, footBar, seat);
    root.add(chair);
  };

  // =========================================================================
  // 4. FROSTED GLASS PARTITIONS (Reception Divider & Private Skin Cabin)
  // =========================================================================
  const addGlassWallSegment = (x1: number, z1: number, x2: number, z2: number, hasAjarDoor = false) => {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    const angle = Math.atan2(dx, dz);

    const group = new THREE.Group();
    group.position.set((x1 + x2) / 2, 0, (z1 + z2) / 2);
    group.rotation.y = angle - Math.PI / 2;

    if (hasAjarDoor) {
      // Swinging double glass door propped open ~75 deg so visitors & sightlines pass cleanly
      const doorFrame = new THREE.Group();
      doorFrame.position.set(-len / 2, 0, 0);
      doorFrame.rotation.y = 1.25;
      const panel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(len, 2.38, 0.02)), frostedGlassMat);
      panel.position.set(len / 2, 1.19, 0);
      const handle = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.015, 0.015, 0.42, 10)), matteBlackMat);
      handle.position.set(len - 0.14, 1.1, 0.04);
      doorFrame.add(panel, handle);
      group.add(doorFrame);

      // Clear upper transom above doorway
      const transom = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(len, D.height - 2.42, 0.02)), clearGlassMat);
      transom.position.set(0, 2.42 + (D.height - 2.42) / 2, 0);
      group.add(transom);
    } else {
      const lowerFrosted = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(len, 2.38, 0.02)), frostedGlassMat);
      lowerFrosted.position.y = 1.19;
      const upperClear = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(len, D.height - 2.4, 0.02)), clearGlassMat);
      upperClear.position.y = 2.4 + (D.height - 2.4) / 2;
      group.add(lowerFrosted, upperClear);
    }

    // Black steel mullions
    const postGeo = trackGeo(new THREE.BoxGeometry(0.045, D.height, 0.05));
    const postL = new THREE.Mesh(postGeo, matteBlackMat);
    postL.position.set(-len / 2, D.height / 2, 0);
    const postR = new THREE.Mesh(postGeo, matteBlackMat);
    postR.position.set(len / 2, D.height / 2, 0);
    const barMid = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(len, 0.04, 0.045)), matteBlackMat);
    barMid.position.set(0, 2.4, 0);
    const barTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(len, 0.045, 0.05)), matteBlackMat);
    barTop.position.set(0, D.height - 0.022, 0);

    group.add(postL, postR, barMid, barTop);
    root.add(group);
  };

  // Reception frosted glass partition at z = 2.2 (with open doorway x in [-0.8, 0.9] and open East corridor)
  const recZ = D.partitions.receptionGlassZ;
  addGlassWallSegment(-7.0, recZ, D.partitions.receptionDoorGap.minX, recZ, false);
  addGlassWallSegment(D.partitions.receptionDoorGap.minX, recZ, D.partitions.receptionDoorGap.maxX, recZ, true);
  addGlassWallSegment(D.partitions.receptionDoorGap.maxX, recZ, 3.2, recZ, false);

  // Private Skin Cabin glass walls in NW corner
  const skinZ = D.partitions.skinCabinGlassZ;
  const skinMaxX = D.partitions.skinCabinMaxX;
  addGlassWallSegment(-7.0, skinZ, D.partitions.skinCabinDoorGap.minX, skinZ, false);
  addGlassWallSegment(D.partitions.skinCabinDoorGap.minX, skinZ, D.partitions.skinCabinDoorGap.maxX, skinZ, true);
  addGlassWallSegment(D.partitions.skinCabinDoorGap.maxX, skinZ, skinMaxX, skinZ, false);
  addGlassWallSegment(skinMaxX, skinZ, skinMaxX, -5.5, false);

  // =========================================================================
  // 5. ZONE 1: RECEPTION & CONCIERGE (South-West)
  // =========================================================================
  const deskGroup = new THREE.Group();
  deskGroup.position.set(-3.75, 0, 3.55);

  // Curved fluted teal front desk body + mid-height horizontal dark reveal groove
  const deskBody = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(1.02, 1.02, 0.98, 28, 1, false, -Math.PI * 0.1, Math.PI * 1.2)),
    flutedTealMat
  );
  deskBody.scale.set(0.75, 1, 1.25);
  deskBody.position.y = 0.49;
  deskBody.castShadow = true;
  deskBody.receiveShadow = true;
  deskGroup.add(deskBody);

  const deskRevealGroove = new THREE.Mesh(
    trackGeo(
      new THREE.CylinderGeometry(
        1.03,
        1.03,
        M.receptionAndLounge.receptionDeskDetails.horizontalGrooveHeight,
        28,
        1,
        true,
        -Math.PI * 0.1,
        Math.PI * 1.2
      )
    ),
    matteBlackMat
  );
  deskRevealGroove.scale.set(0.75, 1, 1.25);
  deskRevealGroove.position.y = M.receptionAndLounge.receptionDeskDetails.horizontalGrooveY;
  deskGroup.add(deskRevealGroove);

  // Warm honey-oak inner wooden desk surface & interior liner visible behind counter
  const deskInnerWood = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.92, 0.92, 0.04, 24, 1, false, -Math.PI * 0.08, Math.PI * 1.16)),
    honeyOakMat
  );
  deskInnerWood.scale.set(0.74, 1, 1.24);
  deskInnerWood.position.y = 0.78;
  deskGroup.add(deskInnerWood);

  // Crisp white wrap-around top counter rim
  const deskTop = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(1.06, 1.06, 0.09, 28, 1, false, -Math.PI * 0.12, Math.PI * 1.24)),
    whiteCounterMat
  );
  deskTop.scale.set(0.76, 1, 1.26);
  deskTop.position.y = 1.01;
  deskTop.castShadow = true;
  deskGroup.add(deskTop);

  // Circular illuminated white Shree medallion on front curve facing East (+X)
  const medallionRim = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.32, 0.32, 0.05, 28)),
    brassGoldMat
  );
  medallionRim.rotation.z = Math.PI * 0.5;
  medallionRim.position.set(0.76, 0.56, 0);
  deskGroup.add(medallionRim);

  const medallionFace = new THREE.Mesh(
    trackGeo(new THREE.CircleGeometry(0.295, 28)),
    trackMat(
      new THREE.MeshBasicMaterial({
        map: textures.receptionMedallion,
      })
    )
  );
  medallionFace.rotation.y = Math.PI * 0.5;
  medallionFace.position.set(0.788, 0.56, 0);
  deskGroup.add(medallionFace);

  // Reception monitor shifted cleanly aside so Kajal's left-chest Shree logo stays fully visible
  const monitorStand = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.025, 0.05, 0.18, 10)), matteBlackMat);
  monitorStand.position.set(-0.18, 0.89, -0.52);
  const monitorPanel = new THREE.Mesh(
    trackGeo(new RoundedBoxGeometry(0.03, 0.34, 0.52, 2, 0.01)),
    matteBlackMat
  );
  monitorPanel.position.set(-0.16, 1.08, -0.52);
  monitorPanel.rotation.y = -0.22;
  deskGroup.add(monitorStand, monitorPanel);
  root.add(deskGroup);

  // Black ergonomic rolling office chair tucked cleanly beside Kajal behind Reception Desk
  const officeChair = new THREE.Group();
  officeChair.position.set(
    M.receptionAndLounge.receptionDeskDetails.officeChairPosition.x + 0.1,
    0,
    M.receptionAndLounge.receptionDeskDetails.officeChairPosition.z - 0.52
  );
  officeChair.rotation.y = Math.PI * 0.38;
  const ocBase = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.26, 0.28, 0.03, 12)), matteBlackMat);
  ocBase.position.y = 0.05;
  const ocStem = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.025, 0.03, 0.38, 10)), chromeMat);
  ocStem.position.y = 0.24;
  const ocSeat = new THREE.Mesh(trackGeo(new RoundedBoxGeometry(0.46, 0.07, 0.44, 2, 0.02)), matteBlackMat);
  ocSeat.position.y = 0.44;
  const ocBack = new THREE.Mesh(trackGeo(new RoundedBoxGeometry(0.42, 0.5, 0.05, 2, 0.02)), matteBlackMat);
  ocBack.position.set(0, 0.72, -0.2);
  ocBack.rotation.x = -0.1;
  officeChair.add(ocBase, ocStem, ocSeat, ocBack);
  root.add(officeChair);

  // Copper/Brass Kalash ritual vessel & Dark-Framed Frosted Entrance Glass Door on West Reception Wall
  const kalashPos = M.receptionAndLounge.receptionDeskDetails.copperKalashPosition;
  const kalash = new THREE.Group();
  kalash.position.set(kalashPos.x, 0, kalashPos.z);
  const kalashPot = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.11, 14, 12)), copperMat);
  kalashPot.scale.set(1, 1.15, 1);
  kalashPot.position.y = 0.12;
  const kalashNeck = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.06, 0.08, 0.08, 12)), copperMat);
  kalashNeck.position.y = 0.25;
  const kalashTop = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.055, 10, 8)), copperMat);
  kalashTop.position.y = 0.31;
  kalash.add(kalashPot, kalashNeck, kalashTop);
  root.add(kalash);

  const entryDoorCenter = M.receptionAndLounge.receptionDeskDetails.entranceGlassDoorCenter;
  const entryDoor = new THREE.Group();
  entryDoor.position.set(entryDoorCenter.x, 0, entryDoorCenter.z);
  const eFrame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.05, 2.38, 0.96)), matteBlackMat);
  eFrame.position.y = 1.19;
  const eGlass = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.025, 2.26, 0.86)), frostedGlassMat);
  eGlass.position.set(0.015, 1.18, 0);
  const eHandle = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.014, 0.014, 0.36, 8)), matteBlackMat);
  eHandle.position.set(0.045, 1.05, -0.32);
  entryDoor.add(eFrame, eGlass, eHandle);
  root.add(entryDoor);

  // Backlit SHREE BEAUTY STUDIO Reception Sign (logo-with-name.png) & Smart TV showing Shree Eye Emblem
  const signBacking = new THREE.Mesh(
    trackGeo(new RoundedBoxGeometry(0.06, 0.82, 1.72, 2, 0.02)),
    brassGoldMat
  );
  signBacking.position.set(-6.91, 2.48, 3.22);
  const signFace = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(1.64, 0.74)),
    trackMat(
      new THREE.MeshStandardMaterial({
        map: textures.receptionLogoSign,
        emissiveMap: textures.receptionLogoSign,
        emissive: new THREE.Color(0xfff4dd),
        emissiveIntensity: 0.16,
        roughness: 0.44,
        metalness: 0.04,
      })
    )
  );
  signFace.rotation.y = Math.PI * 0.5;
  signFace.position.x = 0.033;
  signBacking.add(signFace);
  root.add(signBacking);

  // Wall smart menu TV screen centered below Reception plaque
  const tvFrame = new THREE.Mesh(trackGeo(new RoundedBoxGeometry(0.05, 0.64, 1.14, 2, 0.01)), matteBlackMat);
  tvFrame.position.set(-6.91, 1.56, 3.22);
  const tvScreen = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(1.06, 0.57)),
    trackMat(
      new THREE.MeshBasicMaterial({
        map: textures.receptionTvEyebrow,
      })
    )
  );
  tvScreen.rotation.y = Math.PI * 0.5;
  tvScreen.position.x = 0.028;
  tvFrame.add(tvScreen);
  root.add(tvFrame);

  // Emerald-veined marble rectangular rug & full-height pleated curtains in Reception/Lounge
  const rugSpec = M.receptionAndLounge.marbleAreaRug;
  const marbleRug = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(rugSpec.width, 0.012, rugSpec.depth)),
    trackMat(new THREE.MeshStandardMaterial({ map: textures.emeraldMarbleRug, roughness: 0.65, metalness: 0.06 }))
  );
  marbleRug.position.set(rugSpec.position.x, rugSpec.position.y, rugSpec.position.z);
  marbleRug.receiveShadow = true;
  root.add(marbleRug);

  for (const curtain of M.receptionAndLounge.pleatedCurtains) {
    addPleatedCurtain(curtain.start, curtain.end, curtain.height);
  }

  addPottedPlant(-4.3, 0, 2.75, 1.05, 'teal', false);
  addZonePlaque('Reception & Concierge', 'Shree Beauty Studio · Katargam', -6.88, 3.16, 3.22, Math.PI * 0.5);

  // =========================================================================
  // 6. ZONE 2: HAIR & STYLING FLOOR (3 Perimeter-LED Arched Mirrors + Chairs)
  // =========================================================================
  const mirrorZPositions = [-0.75, 0.35, 1.45];
  const mirrorShape = createCapsuleShape(0.84, 2.02);
  const mirrorFrameGeo = trackGeo(new THREE.ShapeGeometry(mirrorShape, 24));
  const mirrorLedRimShape = createCapsuleShape(0.79, 1.97);
  const mirrorLedRimGeo = trackGeo(new THREE.ShapeGeometry(mirrorLedRimShape, 24));
  const mirrorGlassShape = createCapsuleShape(0.73, 1.91);
  const mirrorGlassGeo = trackGeo(new THREE.ShapeGeometry(mirrorGlassShape, 24));
  const mirrorHaloShape = createCapsuleShape(0.9, 2.08);
  const mirrorHaloGeo = trackGeo(new THREE.ShapeGeometry(mirrorHaloShape, 24));

  mirrorZPositions.forEach((mz, idx) => {
    const mirrorGroup = new THREE.Group();
    mirrorGroup.position.set(-6.91, 1.38, mz);
    mirrorGroup.rotation.y = Math.PI * 0.5;

    // Backlit outer LED halo + bright inner perimeter LED ring inside black arch bezel
    const halo = new THREE.Mesh(mirrorHaloGeo, ledEmissiveMat);
    halo.position.z = -0.015;

    const frame = new THREE.Mesh(mirrorFrameGeo, matteBlackMat);
    frame.position.z = 0.004;

    const innerLedRing = new THREE.Mesh(mirrorLedRimGeo, ledEmissiveMat);
    innerLedRing.position.z = 0.009;

    if (idx === 0) {
      // Hero Planar Mirror #1 (proximity-gated & throttled in Ultra, envMap in Balanced)
      const reflector = new Reflector(mirrorGlassGeo, {
        clipBias: 0.003,
        textureWidth: 256,
        textureHeight: 256,
        color: 0xcfdad9,
        multisample: 0,
      });
      throttleReflector(reflector, 4);
      reflector.position.z = 0.016;
      reflector.visible = false;
      reflector.userData.noBatch = true;
      mirrorGroup.add(reflector);
      reflectors.push(reflector);

      const fallback = new THREE.Mesh(mirrorGlassGeo, mirrorEnvMat);
      fallback.position.z = 0.015;
      fallback.visible = true;
      fallback.userData.noBatch = true;
      mirrorGroup.add(fallback);
      fallbackMirrors.push(fallback);
    } else {
      const mirrorGlass = new THREE.Mesh(mirrorGlassGeo, mirrorEnvMat);
      mirrorGlass.position.z = 0.015;
      mirrorGroup.add(mirrorGlass);
    }

    mirrorGroup.add(halo, frame, innerLedRing);
    root.add(mirrorGroup);
  });

  // Floating black mini shelves between mirrors + 3 painted folk art plates + petal-ringed floor plants
  for (const shelfSpec of M.stylingFloor.floatingPlantShelves) {
    const shelf = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 0.14, 0.42)), matteBlackMat);
    shelf.position.set(shelfSpec.position.x, shelfSpec.position.y, shelfSpec.position.z);
    root.add(shelf);
    addPottedPlant(shelfSpec.position.x, shelfSpec.position.y + 0.07, shelfSpec.position.z, 0.52, 'teal', false);
  }

  for (const plate of M.stylingFloor.folkArtPlates) {
    const artPlate = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.145, 0.145, 0.02, 20)),
      brassGoldMat
    );
    artPlate.rotation.z = Math.PI * 0.5;
    artPlate.position.set(plate.position.x, plate.position.y, plate.position.z);
    const artInner = new THREE.Mesh(
      trackGeo(new THREE.CircleGeometry(0.125, 20)),
      trackMat(new THREE.MeshStandardMaterial({ map: textures.folkPlateTextures[plate.motif], roughness: 0.42 }))
    );
    artInner.rotation.y = Math.PI * 0.5;
    artInner.position.x = 0.012;
    artPlate.add(artInner);
    root.add(artPlate);
  }

  for (const fp of M.stylingFloor.floorPetalPlants) {
    addPottedPlant(fp.position.x, fp.position.y, fp.position.z, 0.88, 'stone', true);
  }

  // Hydraulic Styling Chairs (Station 1 high-back + lever, Station 2 curved cutout bucket, Station 3 walnut stool)
  addHydraulicStylingChair(-5.45, -0.75, -Math.PI * 0.5, true, true);
  addHydraulicStylingChair(-5.45, 0.35, -Math.PI * 0.5, false, false);

  // Station 3 Walnut & Beige Swivel Stool w/ chrome foot ring (frame_23.jpg)
  const stool = new THREE.Group();
  stool.position.set(-5.65, 0, 1.45);
  stool.rotation.y = -Math.PI * 0.5;
  const stoolBase = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.24, 0.26, 0.025, 24)), chromeMat);
  stoolBase.position.y = 0.012;
  const stoolStem = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.03, 0.035, 0.44, 14)), chromeMat);
  stoolStem.position.y = 0.23;
  const stoolFootRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.17, 0.01, 6, 20)), chromeMat);
  stoolFootRing.rotation.x = Math.PI * 0.5;
  stoolFootRing.position.y = 0.22;
  const stoolCushion = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.21, 0.21, 0.07, 20)), beigeLeatherMat);
  stoolCushion.position.y = 0.47;
  const stoolBack = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.22, 0.22, 0.28, 20, 1, true, Math.PI * 0.65, Math.PI * 0.7)),
    walnutMat
  );
  stoolBack.position.y = 0.63;
  stool.add(stoolBase, stoolStem, stoolFootRing, stoolCushion, stoolBack);
  root.add(stool);

  // Detailed 3-Tier Rolling Black Salon Trolley w/ Blowdryer, Straightener, Spray Bottle, Tint Bowl, Comb & Towels
  const trolleySpec = M.stylingFloor.rollingStylingTrolley;
  const trolley = new THREE.Group();
  trolley.position.set(trolleySpec.position.x, 0, trolleySpec.position.z);
  for (const [cx, cz] of [[-0.14, -0.16], [0.14, -0.16], [-0.14, 0.16], [0.14, 0.16]]) {
    const post = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.012, 0.012, 0.84, 8)), matteBlackMat);
    post.position.set(cx, 0.44, cz);
    const wheel = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.022, 0.022, 0.018, 8)), matteBlackMat);
    wheel.rotation.z = Math.PI * 0.5;
    wheel.position.set(cx, 0.022, cz);
    trolley.add(post, wheel);
  }
  for (const ty of [0.14, 0.48, 0.84]) {
    const tray = new THREE.Mesh(trackGeo(new RoundedBoxGeometry(0.32, 0.028, 0.36, 1, 0.008)), matteBlackMat);
    tray.position.y = ty;
    trolley.add(tray);
  }
  // Top tray salon tools
  const topBowl = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.075, 0.055, 0.05, 14)), ceramicBlackMat);
  topBowl.position.set(-0.06, 0.88, 0.08);
  const sprayBottle = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.024, 0.026, 0.14, 10)), upholsteryTealMat);
  sprayBottle.position.set(0.08, 0.92, -0.08);
  const dryerNozzle = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.022, 0.026, 0.15, 10)), matteBlackMat);
  dryerNozzle.rotation.z = Math.PI * 0.45;
  dryerNozzle.position.set(0.18, 0.82, 0.02);
  const flatIron = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.025, 0.018, 0.22)), matteBlackMat);
  flatIron.position.set(0.04, 0.87, 0.05);
  const combPin = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.015, 0.008, 0.16)), brassGoldMat);
  combPin.position.set(-0.08, 0.865, -0.09);
  trolley.add(topBowl, sprayBottle, dryerNozzle, flatIron, combPin);
  root.add(trolley);
  addFoldedTowelStack(trolleySpec.position.x, 0.51, trolleySpec.position.z, 2, whiteCounterMat);

  addZonePlaque('Hair & Styling Floor', '3 LED Mirrors · Nanoplastia · Botox', -6.88, 2.75, 0.45, Math.PI * 0.5);

  // =========================================================================
  // 7. ZONE 3 & 4: BACKWASH SPA, PEDICURE THRONE & FORMULATION WALL
  // =========================================================================
  // Backwash Recliner (-5.65, -1.95) + Ceramic Shampoo Bowl
  const backwashGroup = new THREE.Group();
  backwashGroup.position.set(-5.65, 0, -1.95);
  backwashGroup.rotation.y = Math.PI * 0.5; // faces +X, ceramic bowl on -Z local -> -X wall side

  const bwSeat = new THREE.Mesh(trackGeo(new RoundedBoxGeometry(0.68, 0.38, 0.74, 3, 0.05)), quiltedTealMat);
  bwSeat.position.set(0, 0.22, 0.08);
  bwSeat.castShadow = true;
  const bwBack = new THREE.Mesh(trackGeo(new RoundedBoxGeometry(0.66, 0.54, 0.2, 3, 0.05)), quiltedTealMat);
  bwBack.position.set(0, 0.5, -0.22);
  bwBack.rotation.x = -0.45;
  bwBack.castShadow = true;
  for (const s of [-1, 1]) {
    const bwArm = new THREE.Mesh(trackGeo(new RoundedBoxGeometry(0.14, 0.46, 0.74, 3, 0.04)), quiltedTealMat);
    bwArm.position.set(s * 0.37, 0.34, 0.05);
    bwArm.castShadow = true;
    backwashGroup.add(bwArm);
  }
  const pedestal = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.18, 0.22, 0.68, 16)), matteBlackMat);
  pedestal.position.set(0, 0.34, -0.62);
  // Sculpted Lathe black ceramic shampoo bowl
  const bowlProfile = [
    new THREE.Vector2(0.01, 0),
    new THREE.Vector2(0.15, 0.02),
    new THREE.Vector2(0.28, 0.14),
    new THREE.Vector2(0.29, 0.22),
    new THREE.Vector2(0.25, 0.22),
    new THREE.Vector2(0.14, 0.06),
    new THREE.Vector2(0.01, 0.05),
  ];
  const bowl = new THREE.Mesh(trackGeo(new THREE.LatheGeometry(bowlProfile, 24)), ceramicBlackMat);
  bowl.position.set(0, 0.66, -0.6);
  bowl.castShadow = true;
  // Padded charcoal neck rest + chrome mixer & handheld sprayer on backwash bowl
  const neckRest = new THREE.Mesh(trackGeo(new RoundedBoxGeometry(0.18, 0.05, 0.09, 1, 0.02)), paddedNeckMat);
  neckRest.position.set(0, 0.88, -0.35);
  const faucet = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.018, 0.02, 0.16, 10)), chromeMat);
  faucet.position.set(0, 0.88, -0.78);
  faucet.rotation.x = 0.55;
  const mixerDial = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.024, 0.024, 0.04, 10)), chromeMat);
  mixerDial.position.set(0.11, 0.86, -0.76);
  backwashGroup.add(bwSeat, bwBack, pedestal, bowl, neckRest, faucet, mixerDial);
  root.add(backwashGroup);
  const bwTowelsPos = M.backwashAndPedicure.backwashNeckCushion.stackedTowelsPosition;
  addFoldedTowelStack(bwTowelsPos.x, bwTowelsPos.y, bwTowelsPos.z, 3, whiteCounterMat);

  // Pedicure Spa Throne (-5.65, -3.05) w/ recessed armrest cubbies, chrome levers & Manmade Whirlpool Basin
  const pediGroup = new THREE.Group();
  pediGroup.position.set(-5.65, 0, -3.05);
  pediGroup.rotation.y = Math.PI * 0.5;
  const pediChair = new THREE.Mesh(trackGeo(new RoundedBoxGeometry(0.74, 0.44, 0.78, 2, 0.05)), quiltedTealMat);
  pediChair.position.set(0, 0.25, -0.05);
  pediChair.castShadow = true;
  const pediBack = new THREE.Mesh(trackGeo(new RoundedBoxGeometry(0.72, 0.64, 0.2, 2, 0.05)), quiltedTealMat);
  pediBack.position.set(0, 0.64, -0.35);
  pediBack.rotation.x = -0.18;
  pediBack.castShadow = true;
  for (const s of [-1, 1]) {
    const pArm = new THREE.Mesh(trackGeo(new RoundedBoxGeometry(0.17, 0.52, 0.78, 2, 0.04)), quiltedTealMat);
    pArm.position.set(s * 0.41, 0.36, -0.05);
    // Recessed control cubby & chrome lever
    const cubby = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.1, 0.14, 0.06)), matteBlackMat);
    cubby.position.set(s * 0.41, 0.22, 0.34);
    const lever = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.012, 0.014, 0.075, 8)), chromeMat);
    lever.position.set(s * 0.41, 0.22, 0.37);
    lever.rotation.x = 0.28;
    pediGroup.add(pArm, cubby, lever);
  }
  const footTub = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.32, 0.29, 0.32, 24)), ceramicBlackMat);
  footTub.position.set(0, 0.16, 0.58);
  footTub.castShadow = true;
  const tubWater = new THREE.Mesh(
    trackGeo(new THREE.CircleGeometry(0.26, 20)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0x3b7a85, roughness: 0.08, metalness: 0.22, envMapIntensity: 1.25 }))
  );
  tubWater.rotation.x = -Math.PI * 0.5;
  tubWater.position.set(0, 0.305, 0.58);
  const waterfallSpout = new THREE.Mesh(trackGeo(new RoundedBoxGeometry(0.08, 0.03, 0.11, 1, 0.01)), chromeMat);
  waterfallSpout.position.set(0, 0.33, 0.34);
  const drainDial = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.025, 0.025, 0.02, 10)), chromeMat);
  drainDial.position.set(0.15, 0.32, 0.38);
  const handSprayer = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.018, 0.014, 0.11, 8)), chromeMat);
  handSprayer.position.set(-0.18, 0.33, 0.4);
  handSprayer.rotation.x = 0.35;
  pediGroup.add(pediChair, pediBack, footTub, tubWater, waterfallSpout, drainDial, handSprayer);
  root.add(pediGroup);
  addFoldedTowelStack(-5.05, 0.34, -3.32, 2, whiteCounterMat);

  // 5 Matte-Black Floating Formulation Shelves (x = -6.88, z = -2.5, y = 1.65..2.45)
  const retailGroup = new THREE.Group();
  retailGroup.position.set(-6.84, 0, -2.5);

  const shelfBoxes: Array<[number, number, number, number]> = [
    [1.76, 0.96, 0.34, -0.52],  // Upper Left box
    [2.16, 0.94, 0.34, 0.48],   // Upper Right box
    [1.36, 0.72, 0.32, -0.64],  // Lower Left box
    [1.36, 0.68, 0.32, 0.08],   // Lower Center box
    [1.36, 0.62, 0.32, 0.74],   // Lower Right box
  ];

  const bottleGeo = trackGeo(new THREE.CylinderGeometry(0.032, 0.035, 0.19, 12));
  const jarGeo = trackGeo(new THREE.CylinderGeometry(0.048, 0.046, 0.09, 12));
  const capGeo = trackGeo(new THREE.CylinderGeometry(0.015, 0.017, 0.035, 10));
  const labelKeys = Object.keys(textures.retailLabels);

  // Cache 6 shared materials across all retail bottles for minimal shader/draw overhead
  const retailMaterials = new Map<string, THREE.MeshStandardMaterial>();
  for (const key of labelKeys) {
    retailMaterials.set(
      key,
      trackMat(
        new THREE.MeshStandardMaterial({
          map: textures.retailLabels[key],
          roughness: 0.24,
          metalness: 0.12,
          envMapIntensity: 1.1,
        })
      )
    );
  }

  shelfBoxes.forEach(([cy, w, h, cz], boxIdx) => {
    const boxFrame = new THREE.Group();
    boxFrame.position.set(0, cy, cz);

    const topP = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.22, 0.025, w)), matteBlackMat);
    topP.position.y = h / 2;
    const botP = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.22, 0.025, w)), matteBlackMat);
    botP.position.y = -h / 2;
    const leftP = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.22, h, 0.025)), matteBlackMat);
    leftP.position.z = -w / 2;
    const rightP = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.22, h, 0.025)), matteBlackMat);
    rightP.position.z = w / 2;
    boxFrame.add(topP, botP, leftP, rightP);

    // Stock bottles cleanly along the shelf floor using cached materials
    const count = Math.max(4, Math.floor((w - 0.14) / 0.13));
    for (let i = 0; i < count; i++) {
      const bz = -w / 2 + 0.1 + i * ((w - 0.2) / Math.max(1, count - 1));
      const lblKey = labelKeys[(boxIdx * 3 + i) % labelKeys.length];
      const prodMat = retailMaterials.get(lblKey)!;
      const isJar = (boxIdx + i) % 3 === 2;
      const item = new THREE.Mesh(isJar ? jarGeo : bottleGeo, prodMat);
      item.position.set(0.02, -h / 2 + (isJar ? 0.058 : 0.108), bz);
      item.rotation.y = Math.PI * 0.5;
      boxFrame.add(item);

      if (!isJar) {
        const cap = new THREE.Mesh(capGeo, brassGoldMat);
        cap.position.set(0.02, -h / 2 + 0.215, bz);
        boxFrame.add(cap);
      }
    }

    retailGroup.add(boxFrame);
  });

  // Top outer ledge items above upper shelves (cached materials for single-batch rendering)
  for (const topItem of M.backwashAndPedicure.productTopLedgeItems) {
    let ledgeMat = topLedgeMaterials.get(topItem.colorHex);
    if (!ledgeMat) {
      ledgeMat = trackMat(new THREE.MeshStandardMaterial({ color: topItem.colorHex, roughness: 0.3, metalness: 0.06 }));
      topLedgeMaterials.set(topItem.colorHex, ledgeMat);
    }
    const isBottle = topItem.height > 0.25;
    const itemMesh = new THREE.Mesh(
      trackGeo(
        isBottle
          ? new THREE.CylinderGeometry(0.038, 0.042, topItem.height, 12)
          : new THREE.BoxGeometry(0.12, topItem.height, 0.22)
      ),
      ledgeMat
    );
    const baseLedgeY = topItem.zOffset < 0 ? 1.94 : 2.34;
    itemMesh.position.set(0.02, baseLedgeY + topItem.height / 2, topItem.zOffset);
    retailGroup.add(itemMesh);
  }

  root.add(retailGroup);

  addZonePlaque('Formulation Dispensary', 'L’Oréal · Selective · Metal DX', -6.88, 2.75, -2.5, Math.PI * 0.5);

  // =========================================================================
  // 8. ZONE 5: BRIDAL & SKIN SUITE (East Suite + NW Private Skin Cabin)
  // =========================================================================
  // Freestanding 360° Double-Sided Arched Capsule Mirror at (4.25, 0, -1.45)
  const bridalMirrorGroup = new THREE.Group();
  bridalMirrorGroup.position.set(4.25, 0, -1.45);
  bridalMirrorGroup.rotation.y = 0.28;

  const mirrorFoot = new THREE.Mesh(trackGeo(new RoundedBoxGeometry(0.95, 0.04, 0.42, 2, 0.01)), matteBlackMat);
  mirrorFoot.position.y = 0.02;
  const mirrorColumn = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.04, 0.04, 0.28, 12)), matteBlackMat);
  mirrorColumn.position.y = 0.15;

  const freestandingFrame = new THREE.Mesh(
    trackGeo(new THREE.ExtrudeGeometry(createCapsuleShape(0.86, 2.08), { depth: 0.09, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01 })),
    matteBlackMat
  );
  freestandingFrame.position.set(0, 1.24, -0.045);

  // Front & back reflective mirror faces
  const bMirrorGeo = trackGeo(new THREE.ShapeGeometry(createCapsuleShape(0.78, 1.98), 24));
  const bReflector = new Reflector(bMirrorGeo, {
    clipBias: 0.003,
    textureWidth: 256,
    textureHeight: 256,
    color: 0xd7e1e0,
    multisample: 0,
  });
  throttleReflector(bReflector, 4);
  bReflector.position.set(0, 1.24, 0.058);
  bReflector.visible = false;
  bReflector.userData.noBatch = true;
  reflectors.push(bReflector);

  const bFallbackFront = new THREE.Mesh(bMirrorGeo, mirrorEnvMat);
  bFallbackFront.position.set(0, 1.24, 0.057);
  bFallbackFront.visible = true;
  bFallbackFront.userData.noBatch = true;
  fallbackMirrors.push(bFallbackFront);

  const bMirrorBack = new THREE.Mesh(bMirrorGeo, mirrorEnvMat);
  bMirrorBack.rotation.y = Math.PI;
  bMirrorBack.position.set(0, 1.24, -0.058);

  // Integrated dark-grey switch plate on side edge of freestanding mirror + twin floor foot rails
  const mirrorEdgeSwitch = new THREE.Mesh(trackGeo(new RoundedBoxGeometry(0.06, 0.14, 0.04, 1, 0.008)), switchboardMat);
  mirrorEdgeSwitch.position.set(M.bridalSuite.freestandingMirrorEdgeSwitch.sideOffset, M.bridalSuite.freestandingMirrorEdgeSwitch.yOffset, 0);

  bridalMirrorGroup.add(mirrorFoot, mirrorColumn, freestandingFrame, mirrorEdgeSwitch, bReflector, bFallbackFront, bMirrorBack);
  root.add(bridalMirrorGroup);

  // Flanking bridal makeup hydraulic chairs
  addHydraulicStylingChair(3.4, -1.72, Math.PI * 0.42, true, true);
  addHydraulicStylingChair(5.08, -1.18, -Math.PI * 0.58, true, true);

  // Honey-Oak Trousseau Vanity Counter along East Wall (x = 6.58, z = -1.45) w/ 12 matte-black handles
  const vanityGroup = new THREE.Group();
  vanityGroup.position.set(6.58, 0, -1.45);
  const cabinetBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.68, 0.84, 3.6)), honeyOakMat);
  cabinetBody.position.y = 0.42;
  cabinetBody.castShadow = true;
  cabinetBody.receiveShadow = true;
  const cabinetTop = new THREE.Mesh(trackGeo(new RoundedBoxGeometry(0.74, 0.05, 3.66, 2, 0.01)), stoneCounterMat);
  cabinetTop.position.y = 0.865;
  vanityGroup.add(cabinetBody, cabinetTop);

  // Matte-black horizontal drawer/cabinet handles facing -X into suite
  const handleGeo = trackGeo(new THREE.BoxGeometry(0.024, 0.014, 0.14));
  for (let col = 0; col < 6; col++) {
    const hz = -1.45 + col * 0.58;
    for (const hy of [0.34, 0.64]) {
      const pull = new THREE.Mesh(handleGeo, matteBlackMat);
      pull.position.set(-0.35, hy, hz);
      vanityGroup.add(pull);
    }
  }
  root.add(vanityGroup);

  // Detailed bridal vanity props (makeup pouch, palette, brush cup, serum bottles)
  for (const vp of M.bridalSuite.vanityProps) {
    if (vp.kind === 'makeup-pouch') {
      const pouch = new THREE.Mesh(trackGeo(new RoundedBoxGeometry(0.18, 0.11, 0.24, 1, 0.02)), matteBlackMat);
      pouch.position.set(vp.position.x, vp.position.y, vp.position.z);
      root.add(pouch);
    } else if (vp.kind === 'palette') {
      const pal = new THREE.Mesh(trackGeo(new RoundedBoxGeometry(0.14, 0.018, 0.19, 1, 0.005)), matteBlackMat);
      pal.position.set(vp.position.x, vp.position.y, vp.position.z);
      root.add(pal);
    } else if (vp.kind === 'brush-cup') {
      const cup = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.048, 0.042, 0.1, 12)), brassGoldMat);
      cup.position.set(vp.position.x, vp.position.y, vp.position.z);
      root.add(cup);
      for (const bz of [-0.015, 0.015]) {
        const brush = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.006, 0.006, 0.15, 6)), matteBlackMat);
        brush.position.set(vp.position.x, vp.position.y + 0.06, vp.position.z + bz);
        brush.rotation.z = bz * 4;
        root.add(brush);
      }
    } else {
      for (const sz of [-0.045, 0.045]) {
        const bottle = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.022, 0.024, 0.12, 10)), retailMaterials.get('jeannot_teal')!);
        bottle.position.set(vp.position.x, vp.position.y, vp.position.z + sz);
        root.add(bottle);
      }
    }
  }

  addPottedPlant(6.55, 0.89, -2.95, 0.72, 'brass', false);
  addPottedPlant(6.55, 0.89, 0.05, 0.72, 'brass', false);

  // 3 Cultural Shadow Boxes w/ Folk Musician Trios & Center Meditating Buddhas/Elephants + 4 Folk Art Plates
  for (const sb of M.bridalSuite.culturalShadowBoxes) {
    const box = new THREE.Group();
    box.position.set(sb.position.x, sb.position.y, sb.position.z);
    const frameW = sb.width;
    const h = 0.34;
    const tBoxTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.2, 0.025, frameW)), matteBlackMat);
    tBoxTop.position.y = h / 2;
    const tBoxBot = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.2, 0.025, frameW)), matteBlackMat);
    tBoxBot.position.y = -h / 2;
    const tBoxL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.2, h, 0.025)), matteBlackMat);
    tBoxL.position.z = -frameW / 2;
    const tBoxR = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.2, h, 0.025)), matteBlackMat);
    tBoxR.position.z = frameW / 2;
    box.add(tBoxTop, tBoxBot, tBoxL, tBoxR);
    root.add(box);

    if (sb.contents === 'folk-musicians-trio') {
      figMaterials.forEach((figMat, idx) => {
        const fig = new THREE.Mesh(trackGeo(new THREE.CapsuleGeometry(0.032, 0.09, 4, 8)), figMat);
        fig.position.set(sb.position.x - 0.02, sb.position.y - 0.09, sb.position.z + (idx - 1) * 0.22);
        root.add(fig);
      });
    } else {
      // 2 black elephants & miniature shrine inside center shelf + 3 meditating figurines on top ledge
      for (const ez of [-0.36, 0.36]) {
        const elephant = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 0.11, 0.13)), bronzeIdolMat);
        elephant.position.set(sb.position.x - 0.02, sb.position.y - 0.1, sb.position.z + ez);
        root.add(elephant);
      }
      addMeditatingIdol(sb.position.x - 0.02, sb.position.y - 0.15, sb.position.z, 0.52, false);
      for (const bz of [-0.34, 0, 0.34]) {
        addMeditatingIdol(sb.position.x - 0.02, sb.position.y + 0.18, sb.position.z + bz, 0.44, false);
      }
    }
  }

  for (const plate of M.bridalSuite.folkArtPlates) {
    const pMesh = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.125, 0.125, 0.02, 18)), brassGoldMat);
    pMesh.rotation.z = Math.PI * 0.5;
    pMesh.position.set(plate.position.x, plate.position.y, plate.position.z);
    const pFace = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.108, 18)), mandalaPlateMat);
    pFace.rotation.y = -Math.PI * 0.5;
    pFace.position.x = -0.012;
    pMesh.add(pFace);
    root.add(pMesh);
  }

  // Warm wooden side door & switchboard on Bridal Suite East/North side wall
  const bDoor = new THREE.Group();
  bDoor.position.set(6.91, M.bridalSuite.sideWallSwitchAndDoor.woodenDoorPos.y, -4.45);
  const bDoorLeaf = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.06, 2.08, 0.92)), walnutMat);
  const bDoorHandle = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.014, 0.014, 0.14, 8)), matteBlackMat);
  bDoorHandle.rotation.z = Math.PI * 0.5;
  bDoorHandle.position.set(-0.04, -0.05, 0.34);
  bDoor.add(bDoorLeaf, bDoorHandle);
  root.add(bDoor);
  addWallSwitchboard(
    M.bridalSuite.sideWallSwitchAndDoor.switchPos.x,
    M.bridalSuite.sideWallSwitchAndDoor.switchPos.y,
    M.bridalSuite.sideWallSwitchAndDoor.switchPos.z,
    0,
    4
  );

  // Recessed Mandala Niche Feature Wall on North Bridal Wall (z = -5.42, x = 4.35)
  const nicheFrame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.4, 2.2, 0.08)), stoneCounterMat);
  nicheFrame.position.set(4.35, 1.5, -5.44);
  const nicheMosaic = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(2.18, 1.98)),
    trackMat(new THREE.MeshStandardMaterial({ map: textures.featureMosaicColor, roughness: 0.62 }))
  );
  nicheMosaic.position.z = 0.045;
  nicheFrame.add(nicheMosaic);
  root.add(nicheFrame);

  // Champagne-Gold Bridal Chandelier + Vanity Glow Bulbs over Bridal Suite
  const chandelier = new THREE.Group();
  chandelier.position.set(4.4, 3.05, -1.45);
  const cStem = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.018, 0.018, 0.55, 10)), brassGoldMat);
  cStem.position.y = 0.28;
  const cRingOuter = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.46, 0.018, 10, 32)), brassGoldMat);
  cRingOuter.rotation.x = Math.PI * 0.5;
  const cRingInner = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.28, 0.014, 10, 24)), brassGoldMat);
  cRingInner.rotation.x = Math.PI * 0.5;
  cRingInner.position.y = -0.14;
  chandelier.add(cStem, cRingOuter, cRingInner);
  const globeGeo = trackGeo(new THREE.SphereGeometry(0.048, 12, 10));
  for (let g = 0; g < 8; g++) {
    const ang = (g / 8) * Math.PI * 2;
    const globe = new THREE.Mesh(globeGeo, warmEmissiveMat);
    globe.position.set(Math.cos(ang) * 0.46, -0.02, Math.sin(ang) * 0.46);
    chandelier.add(globe);
  }
  root.add(chandelier);

  addZonePlaque('Bridal & Skin Suite', '360° Mirror · HD Bridal · Facials', 6.86, 2.75, -1.45, -Math.PI * 0.5);

  // Private Skin & HydraFacial Cabin (NW corner: 2 Beds, 2 Stools, HydraFacial Tower, Split AC, Jeannot Shelves, Curtains)
  const cabin = M.privateSkinCabin;
  for (const bedSpec of cabin.facialBeds) {
    const fBed = new THREE.Group();
    fBed.position.set(bedSpec.position.x, 0, bedSpec.position.z);
    fBed.rotation.y = bedSpec.rotationY;
    const plinth = new THREE.Mesh(trackGeo(new RoundedBoxGeometry(0.84, 0.44, 1.85, 2, 0.025)), honeyOakMat);
    plinth.position.y = 0.24;
    plinth.castShadow = true;
    const mattress = new THREE.Mesh(trackGeo(new RoundedBoxGeometry(0.86, 0.14, 1.86, 2, 0.04)), flutedTealMat);
    mattress.position.y = 0.53;
    const pillow = new THREE.Mesh(trackGeo(new RoundedBoxGeometry(0.46, 0.08, 0.28, 1, 0.025)), whiteCounterMat);
    pillow.position.set(0, 0.62, -0.72);
    fBed.add(plinth, mattress, pillow);
    root.add(fBed);
  }

  for (const stSpec of cabin.rollingTechnicianStools) {
    const tStool = new THREE.Group();
    tStool.position.set(stSpec.position.x, 0, stSpec.position.z);
    const goldRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.18, 0.012, 6, 18)), brassGoldMat);
    goldRing.rotation.x = Math.PI * 0.5;
    goldRing.position.y = 0.04;
    const ped = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.028, 0.032, 0.42, 10)), chromeMat);
    ped.position.y = 0.24;
    const drum = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.175, 0.175, 0.18, 18)), flutedTealMat);
    drum.position.y = 0.48;
    tStool.add(goldRing, ped, drum);
    root.add(tStool);
  }

  // Rolling Multi-Probe HydraFacial Machine
  const hydra = new THREE.Group();
  hydra.position.set(cabin.hydraFacialMachine.position.x, 0, cabin.hydraFacialMachine.position.z);
  hydra.rotation.y = cabin.hydraFacialMachine.rotationY;
  const hBody = new THREE.Mesh(trackGeo(new RoundedBoxGeometry(0.42, 0.92, 0.36, 2, 0.03)), splitAcMat);
  hBody.position.y = 0.5;
  hBody.castShadow = true;
  const hScreen = new THREE.Mesh(trackGeo(new RoundedBoxGeometry(0.32, 0.22, 0.04, 1, 0.01)), switchboardMat);
  hScreen.position.set(0, 1.06, 0.06);
  hScreen.rotation.x = -0.35;
  const hScreenGlow = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.28, 0.18)), ledEmissiveMat);
  hScreenGlow.position.set(0, 0, 0.022);
  hScreen.add(hScreenGlow);
  for (const px of [-0.14, -0.05, 0.05, 0.14]) {
    const probe = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.012, 0.015, 0.14, 8)), chromeMat);
    probe.position.set(px, 0.92, -0.14);
    hydra.add(probe);
  }
  hydra.add(hBody, hScreen);
  root.add(hydra);

  // White 3-tier aesthetic skincare cart between the 2 beds
  const cartPos = cabin.aestheticThreeTierCart.position;
  const cart = new THREE.Group();
  cart.position.set(cartPos.x, 0, cartPos.z);
  for (const [cx, cz] of [[-0.18, -0.15], [0.18, -0.15], [-0.18, 0.15], [0.18, 0.15]]) {
    const post = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.012, 0.012, 0.78, 8)), chromeMat);
    post.position.set(cx, 0.4, cz);
    cart.add(post);
  }
  for (const cy of [0.14, 0.44, 0.74]) {
    const shelf = new THREE.Mesh(trackGeo(new RoundedBoxGeometry(0.42, 0.025, 0.34, 1, 0.008)), splitAcMat);
    shelf.position.y = cy;
    cart.add(shelf);
  }
  root.add(cart);
  addFoldedTowelStack(cartPos.x, 0.77, cartPos.z, 2, whiteCounterMat);

  // Honey-oak sink vanity + wall mirror on Cabin West wall
  const cSink = new THREE.Group();
  cSink.position.set(cabin.sinkVanityAndMirror.position.x, 0, cabin.sinkVanityAndMirror.position.z);
  cSink.rotation.y = cabin.sinkVanityAndMirror.rotationY;
  const cCabinet = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.75, 0.82, 0.5)), honeyOakMat);
  cCabinet.position.y = 0.41;
  const cBasin = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.18, 0.14, 0.12, 16)), whiteCounterMat);
  cBasin.position.y = 0.86;
  const cTap = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.012, 0.014, 0.16, 8)), chromeMat);
  cTap.position.set(0, 0.96, -0.14);
  const cMirror = new THREE.Mesh(trackGeo(new RoundedBoxGeometry(0.56, 0.78, 0.025, 1, 0.01)), mirrorEnvMat);
  cMirror.position.set(0, 1.48, -0.22);
  cSink.add(cCabinet, cBasin, cTap, cMirror);
  root.add(cSink);

  // Wall-mounted white Split AC above Skin Cabin beds
  const acSpec = cabin.splitAcUnit;
  const splitAc = new THREE.Group();
  splitAc.position.set(acSpec.position.x, acSpec.position.y, acSpec.position.z);
  const acBody = new THREE.Mesh(trackGeo(new RoundedBoxGeometry(acSpec.width, acSpec.height, acSpec.depth, 2, 0.03)), splitAcMat);
  const acVent = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(acSpec.width * 0.86, 0.045, 0.04)), switchboardMat);
  acVent.position.set(0, -acSpec.height * 0.38, acSpec.depth * 0.42);
  const acSticker = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.055, 0.095, 0.01)), brassGoldMat);
  acSticker.position.set(acSpec.width * 0.38, 0.04, acSpec.depth * 0.51);
  splitAc.add(acBody, acVent, acSticker);
  root.add(splitAc);

  // 3 Jeannot Cabin Shelves + Mini Ganesha Idol under Split AC
  const jeannotBoxMat = trackMat(new THREE.MeshStandardMaterial({ map: textures.retailLabels.jeannot_teal, roughness: 0.25 }));
  for (const cs of cabin.jeannotCabinShelves) {
    const sBox = new THREE.Group();
    sBox.position.set(cs.position.x, cs.position.y, cs.position.z);
    const w = cs.width;
    const h = 0.28;
    const topP = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, 0.02, 0.22)), matteBlackMat);
    topP.position.y = h / 2;
    const botP = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, 0.02, 0.22)), matteBlackMat);
    botP.position.y = -h / 2;
    const lP = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.02, h, 0.22)), matteBlackMat);
    lP.position.x = -w / 2;
    const rP = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.02, h, 0.22)), matteBlackMat);
    rP.position.x = w / 2;
    sBox.add(topP, botP, lP, rP);
    for (let k = 0; k < 4; k++) {
      const box = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.11, 0.14, 0.08)), jeannotBoxMat);
      box.position.set(-w / 2 + 0.15 + k * 0.2, -h / 2 + 0.08, 0.02);
      sBox.add(box);
    }
    root.add(sBox);
    if (cs.hasMiniGanesha) {
      addMeditatingIdol(cs.position.x, cs.position.y + h / 2 + 0.01, cs.position.z + 0.02, 0.65, false);
    }
  }

  addPleatedCurtain(cabin.cabinCurtains.start, cabin.cabinCurtains.end, cabin.cabinCurtains.height);
  for (const cp of cabin.cabinPlants) {
    addPottedPlant(cp.x, cp.y, cp.z, 0.9, 'stone', false);
  }

  // =========================================================================
  // 9. ZONE 6: LOUNGE, VELVET POUFS, AWARDS, GANESHA & JEANNOT TOWER (South-East)
  // =========================================================================
  // 3-Seater Petrol-Teal Sofa along East wall (x = 6.32, z = 3.65, facing -X)
  const sofa = new THREE.Group();
  sofa.position.set(6.32, 0, 3.65);
  sofa.rotation.y = -Math.PI * 0.5;
  const sofaBase = new THREE.Mesh(trackGeo(new RoundedBoxGeometry(2.15, 0.3, 0.84, 2, 0.04)), upholsteryTealMat);
  sofaBase.position.y = 0.24;
  sofaBase.castShadow = true;
  const sofaBack = new THREE.Mesh(trackGeo(new RoundedBoxGeometry(2.15, 0.52, 0.22, 2, 0.04)), upholsteryTealMat);
  sofaBack.position.set(0, 0.55, -0.32);
  sofaBack.rotation.x = -0.1;
  sofaBack.castShadow = true;
  sofa.add(sofaBase, sofaBack);
  for (const sx of [-1, 1]) {
    const arm = new THREE.Mesh(trackGeo(new RoundedBoxGeometry(0.16, 0.44, 0.84, 2, 0.04)), upholsteryTealMat);
    arm.position.set(sx * 1.0, 0.4, 0);
    sofa.add(arm);
  }
  for (const lx of [-0.95, 0, 0.95]) {
    for (const lz of [-0.34, 0.34]) {
      const sLeg = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.015, 0.012, 0.1, 8)), matteBlackMat);
      sLeg.position.set(lx, 0.05, lz);
      sofa.add(sLeg);
    }
  }
  // Woven terracotta-gold accent throws on sofa (0U3A2553)
  const throwMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xb63a28, roughness: 0.78 }));
  for (const tx of [-0.35, 0.35]) {
    const mat = new THREE.Mesh(trackGeo(new RoundedBoxGeometry(0.48, 0.03, 0.45, 1, 0.01)), throwMat);
    mat.position.set(tx, 0.4, 0.06);
    sofa.add(mat);
  }
  root.add(sofa);

  // 3 Round Velvet Pouf Ottomans (terracotta, mustard, teal) beside Lounge Sofa
  for (const pouf of M.receptionAndLounge.velvetPoufs) {
    const pMat = poufMaterials[pouf.colorName as keyof typeof poufMaterials] ?? poufMaterials.teal;
    const pGroup = new THREE.Group();
    pGroup.position.set(pouf.position.x, 0, pouf.position.z);
    const plinth = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(pouf.radius * 0.92, pouf.radius * 0.92, 0.04, 18)), matteBlackMat);
    plinth.position.y = 0.02;
    const cushion = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(pouf.radius, pouf.radius * 0.98, pouf.height - 0.04, 20)), pMat);
    cushion.position.y = 0.04 + (pouf.height - 0.04) / 2;
    cushion.castShadow = true;
    const seam = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(pouf.radius * 0.98, 0.008, 6, 20)), pMat);
    seam.rotation.x = Math.PI * 0.5;
    seam.position.y = pouf.height - 0.01;
    pGroup.add(plinth, cushion, seam);
    root.add(pGroup);
  }

  // Framed Diplomas, Silhouette Trophy + Succulents Shelf & Lord Ganesha Sanctuary
  const certFaceMat = trackMat(new THREE.MeshStandardMaterial({ map: textures.diplomaCertificate, roughness: 0.42 }));
  for (const shelf of M.receptionAndLounge.awardsAndGaneshaShelves) {
    if (shelf.kind === 'certificate') {
      const plaque = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.035, 0.34, shelf.width)), matteBlackMat);
      plaque.position.set(shelf.position.x, shelf.position.y, shelf.position.z);
      const cert = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(shelf.width - 0.06, 0.28)), certFaceMat);
      cert.rotation.y = -Math.PI * 0.5;
      cert.position.x = -0.02;
      plaque.add(cert);
      root.add(plaque);
    } else if (shelf.kind === 'trophy-succulents') {
      const ledge = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 0.025, shelf.width)), matteBlackMat);
      ledge.position.set(shelf.position.x, shelf.position.y, shelf.position.z);
      root.add(ledge);
      const trophyBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 0.06, 0.08)), brassGoldMat);
      trophyBase.position.set(shelf.position.x - 0.02, shelf.position.y + 0.045, shelf.position.z);
      const trophyTop = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.032, 0.22, 10)), matteBlackMat);
      trophyTop.position.set(shelf.position.x - 0.02, shelf.position.y + 0.18, shelf.position.z);
      root.add(trophyBase, trophyTop);
      addPottedPlant(shelf.position.x - 0.02, shelf.position.y + 0.015, shelf.position.z - 0.16, 0.36, 'stone', false);
      addPottedPlant(shelf.position.x - 0.02, shelf.position.y + 0.015, shelf.position.z + 0.16, 0.36, 'stone', false);
    } else {
      const gShelf = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.22, 0.03, shelf.width)), matteBlackMat);
      gShelf.position.set(shelf.position.x, shelf.position.y, shelf.position.z);
      root.add(gShelf);
      addMeditatingIdol(shelf.position.x - 0.02, shelf.position.y + 0.02, shelf.position.z, 1.05, true);
    }
  }

  // Jeannot Ceuticals Barcelona Open-Front 4-Tier Display Tower (x = 6.18, z = 2.05)
  const jeannotTower = new THREE.Group();
  jeannotTower.position.set(6.18, 0, 2.05);
  jeannotTower.rotation.y = -Math.PI * 0.5;
  const tBackPanel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.68, 1.72, 0.03)), matteBlackMat);
  tBackPanel.position.set(0, 0.86, -0.17);
  tBackPanel.castShadow = true;
  const tPostL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.04, 1.72, 0.36)), matteBlackMat);
  tPostL.position.set(-0.32, 0.86, 0);
  const tPostR = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.04, 1.72, 0.36)), matteBlackMat);
  tPostR.position.set(0.32, 0.86, 0);
  const tBasePlate = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.68, 0.04, 0.38)), matteBlackMat);
  tBasePlate.position.set(0, 0.02, 0);
  const tTopBar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.68, 0.04, 0.38)), matteBlackMat);
  tTopBar.position.set(0, 1.7, 0);
  const tHeader = new THREE.Mesh(trackGeo(new RoundedBoxGeometry(0.72, 0.24, 0.08, 2, 0.02)), whiteCounterMat);
  tHeader.position.set(0, 1.84, 0.16);
  const tHeaderFace = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(0.66, 0.2)),
    trackMat(new THREE.MeshBasicMaterial({ map: textures.retailLabels.jeannot_teal }))
  );
  tHeaderFace.position.z = 0.043;
  tHeader.add(tHeaderFace);
  jeannotTower.add(tBackPanel, tPostL, tPostR, tBasePlate, tTopBar, tHeader);

  // Two protruding European skincare portrait side cards sticking out on left edge (frame_14.jpg)
  for (const py of [1.08, 1.44]) {
    const sideCard = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.26, 0.22, 0.018)), whiteCounterMat);
    sideCard.position.set(-0.46, py, 0.16);
    const cardFace = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.24, 0.2)), jeannotBoxMat);
    cardFace.position.z = 0.011;
    sideCard.add(cardFace);
    jeannotTower.add(sideCard);
  }

  // Illuminated skincare shelf rows
  for (let tier = 0; tier < 4; tier++) {
    const ty = 0.32 + tier * 0.36;
    const shelfGlow = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.6, 0.02, 0.32)), ledEmissiveMat);
    shelfGlow.position.set(0, ty, 0.06);
    jeannotTower.add(shelfGlow);
    for (let b = 0; b < 4; b++) {
      const box = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.09, 0.16, 0.08)), jeannotBoxMat);
      box.position.set(-0.2 + b * 0.13, ty + 0.09, 0.12);
      jeannotTower.add(box);
    }
  }
  root.add(jeannotTower);

  // Indoor Waiting Bench near Glass Partition (0U3A2568)
  const bench = new THREE.Mesh(trackGeo(new RoundedBoxGeometry(1.45, 0.42, 0.46, 2, 0.04)), upholsteryTealMat);
  bench.position.set(2.15, 0.24, 1.55);
  bench.castShadow = true;
  root.add(bench);

  addPottedPlant(6.35, 0, 4.9, 0.95, 'teal', true);
  addZonePlaque('Lounge & Jeannot Boutique', '25+ Yr Awards · Skin Consultation', 6.86, 2.75, 3.65, -Math.PI * 0.5);

  // =========================================================================
  // 10. REAL STUDIO PHOTO GALLERY PANELS + ALL 8 MODULAR WALL SWITCHBOARDS
  // =========================================================================
  for (const sw of M.wallSwitchboards) {
    addWallSwitchboard(sw.position.x, sw.position.y, sw.position.z, sw.rotationY, sw.modules);
  }

  for (const panel of SALON_PHOTO_GALLERY_PANELS) {
    const frameGroup = new THREE.Group();
    frameGroup.position.set(panel.position.x, panel.position.y, panel.position.z);
    frameGroup.rotation.y = panel.rotationY;

    const outerFrame = new THREE.Mesh(
      trackGeo(new RoundedBoxGeometry(panel.width + 0.1, panel.height + 0.1, 0.045, 2, 0.012)),
      matteBlackMat
    );
    const goldInlay = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(panel.width + 0.035, panel.height + 0.035, 0.048)),
      brassGoldMat
    );
    const photoPlane = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(panel.width, panel.height)),
      trackMat(
        new THREE.MeshBasicMaterial({
          map: textures.getPhotoTexture(panel.photoPath),
        })
      )
    );
    photoPlane.position.z = 0.026;

    frameGroup.add(outerFrame, goldInlay, photoPlane);
    root.add(frameGroup);
  }

  // Additional framed /salon-bg/* studio lookbook panels on unobstructed South wall between curtains
  const salonBgGallery: Array<{ path: string; x: number; y: number; z: number; ry: number }> = [
    { path: '/salon-bg/styling-floor.jpg', x: -3.55, y: 1.85, z: 5.4, ry: Math.PI },
    { path: '/salon-bg/backwash-station.jpg', x: -0.75, y: 1.85, z: 5.4, ry: Math.PI },
    { path: '/salon-bg/product-wall.jpg', x: 0.75, y: 1.85, z: 5.4, ry: Math.PI },
  ];
  for (const item of salonBgGallery) {
    const fg = new THREE.Group();
    fg.position.set(item.x, item.y, item.z);
    fg.rotation.y = item.ry;
    const outer = new THREE.Mesh(
      trackGeo(new RoundedBoxGeometry(1.22, 0.84, 0.045, 2, 0.012)),
      matteBlackMat
    );
    const inlay = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.16, 0.78, 0.048)), brassGoldMat);
    const pic = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(1.12, 0.74)),
      trackMat(new THREE.MeshBasicMaterial({ map: textures.getPhotoTexture(item.path) }))
    );
    pic.position.z = 0.026;
    fg.add(outer, inlay, pic);
    root.add(fg);
  }

  // =========================================================================
  // 10B. STATIC GEOMETRY BATCHING (Reduces ~300+ static meshes to ~22 draw calls)
  // =========================================================================
  root.updateMatrixWorld(true);
  const batchBuckets = new Map<
    string,
    {
      material: THREE.Material;
      castShadow: boolean;
      receiveShadow: boolean;
      geometries: THREE.BufferGeometry[];
    }
  >();
  const toRemove: THREE.Mesh[] = [];

  const hasNoBatchAncestor = (obj: THREE.Object3D): boolean => {
    let cur: THREE.Object3D | null = obj;
    while (cur) {
      if (cur.userData?.noBatch) return true;
      cur = cur.parent;
    }
    return false;
  };

  root.traverse((obj) => {
    if (!(obj as THREE.Mesh).isMesh) return;
    const mesh = obj as THREE.Mesh;
    if (hasNoBatchAncestor(mesh)) return;
    if (Array.isArray(mesh.material)) return;
    if (!mesh.geometry) return;

    const mat = mesh.material;
    const key = `${mat.uuid}|${mesh.castShadow ? 1 : 0}|${mesh.receiveShadow ? 1 : 0}`;
    let bucket = batchBuckets.get(key);
    if (!bucket) {
      bucket = {
        material: mat,
        castShadow: mesh.castShadow,
        receiveShadow: mesh.receiveShadow,
        geometries: [],
      };
      batchBuckets.set(key, bucket);
    }
    bucket.geometries.push(normalizeForMerge(mesh.geometry, mesh.matrixWorld));
    toRemove.push(mesh);
  });

  for (const mesh of toRemove) {
    mesh.parent?.remove(mesh);
  }

  batchBuckets.forEach((bucket) => {
    if (bucket.geometries.length === 0) return;
    const mergedGeo =
      bucket.geometries.length === 1
        ? bucket.geometries[0]
        : mergeGeometries(bucket.geometries, false);
    if (bucket.geometries.length > 1) {
      for (const g of bucket.geometries) g.dispose();
    }
    trackGeo(mergedGeo);
    const mergedMesh = new THREE.Mesh(mergedGeo, bucket.material);
    mergedMesh.castShadow = bucket.castShadow;
    mergedMesh.receiveShadow = bucket.receiveShadow;
    root.add(mergedMesh);
  });

  // =========================================================================
  // 11. INTERACTIVE 3D HOTSPOT BEACONS & FLOOR TELEPORT DISCS
  // =========================================================================
  const ringGeo = trackGeo(new THREE.TorusGeometry(0.16, 0.014, 10, 28));
  const coreGeo = trackGeo(new THREE.OctahedronGeometry(0.085, 0));
  const hitGeo = trackGeo(new THREE.SphereGeometry(0.28, 12, 10));
  const invisibleHitMat = trackMat(
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
  );

  for (const hs of SALON_SERVICE_HOTSPOTS) {
    const g = new THREE.Group();
    g.position.set(hs.position.x, hs.position.y, hs.position.z);

    const ringMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: P.brandGold,
        emissive: P.brandGold,
        emissiveIntensity: 0.7,
        roughness: 0.2,
        metalness: 0.8,
      })
    );
    const coreMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: P.brandTeal,
        emissive: P.brandGold,
        emissiveIntensity: 0.55,
        roughness: 0.15,
        metalness: 0.4,
      })
    );

    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.rotation.x = Math.PI * 0.35;
    const coreMesh = new THREE.Mesh(coreGeo, coreMat);
    const hitMesh = new THREE.Mesh(hitGeo, invisibleHitMat);
    hitMesh.userData = {
      kind: 'hotspot',
      hotspotId: hs.id,
      zoneId: hs.zoneId,
    };

    g.add(ringMesh, coreMesh, hitMesh);
    root.add(g);
    interactiveHitMeshes.push(hitMesh);

    hotspotBeacons.push({
      id: hs.id,
      zoneId: hs.zoneId,
      group: g,
      hitMesh,
      ringMesh,
      coreMesh,
      baseY: hs.position.y,
      setActive: (hovered, selected) => {
        ringMat.emissiveIntensity = selected ? 1.8 : hovered ? 1.35 : 0.7;
        coreMat.emissiveIntensity = selected ? 1.5 : hovered ? 1.1 : 0.55;
        g.scale.setScalar(selected ? 1.28 : hovered ? 1.18 : 1.0);
      },
    });
  }

  // Floor Walk/Teleport Discs at each SALON_ZONES walkTarget
  const discInnerGeo = trackGeo(new THREE.CircleGeometry(0.24, 24));
  const discRingGeo = trackGeo(new THREE.RingGeometry(0.27, 0.34, 28));

  for (const zone of SALON_ZONES) {
    const discMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: P.brandTeal,
        transparent: true,
        opacity: 0.28,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    const dRingMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: P.brandGold,
        transparent: true,
        opacity: 0.55,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );

    const mesh = new THREE.Mesh(discInnerGeo, discMat);
    mesh.rotation.x = -Math.PI * 0.5;
    mesh.position.set(zone.walkTarget.x, 0.016, zone.walkTarget.z);
    mesh.userData = {
      kind: 'teleport',
      zoneId: zone.id,
      position: zone.walkTarget,
    };

    const ring = new THREE.Mesh(discRingGeo, dRingMat);
    ring.rotation.x = -Math.PI * 0.5;
    ring.position.set(zone.walkTarget.x, 0.017, zone.walkTarget.z);

    root.add(mesh, ring);
    interactiveHitMeshes.push(mesh);

    teleportDiscs.push({
      zoneId: zone.id,
      mesh,
      ring,
      position: new THREE.Vector3(zone.walkTarget.x, 0, zone.walkTarget.z),
      setActive: (active) => {
        discMat.opacity = active ? 0.65 : 0.28;
        dRingMat.opacity = active ? 0.95 : 0.55;
        ring.scale.setScalar(active ? 1.18 : 1.0);
      },
    });
  }

  const syncReflectorGating = (activeZoneId?: SalonZoneId, cameraPos?: THREE.Vector3) => {
    const isUltra = currentQuality === 'ultra';
    const allowStylingMirror =
      isUltra &&
      (activeZoneId === 'hair_styling' ||
        activeZoneId === 'hair_wash_spa' ||
        activeZoneId === 'retail_wall' ||
        (cameraPos ? cameraPos.x < 1.2 && cameraPos.z < 2.2 : false));
    const allowBridalMirror =
      isUltra &&
      (activeZoneId === 'bridal_skin_suite' ||
        (cameraPos ? cameraPos.x > 0.2 && cameraPos.z < 2.1 : false));

    if (reflectors[0] && fallbackMirrors[0]) {
      reflectors[0].visible = allowStylingMirror;
      fallbackMirrors[0].visible = !allowStylingMirror;
    }
    if (reflectors[1] && fallbackMirrors[1]) {
      reflectors[1].visible = allowBridalMirror;
      fallbackMirrors[1].visible = !allowBridalMirror;
    }
  };

  const setQualityMode = (quality: 'ultra' | 'balanced') => {
    currentQuality = quality;
    const isUltra = quality === 'ultra';
    syncReflectorGating(lastZoneId, lastCameraPos);
    for (const pt of pointLights) {
      pt.visible = isUltra;
    }
    hemi.intensity = isUltra ? 0.86 : 1.18;
    if (keyShadowLight) {
      keyShadowLight.intensity = isUltra ? 1.42 : 1.55;
      const targetSize = isUltra ? 1024 : 512;
      if (keyShadowLight.shadow.mapSize.x !== targetSize) {
        keyShadowLight.shadow.mapSize.set(targetSize, targetSize);
        keyShadowLight.shadow.map?.dispose();
        keyShadowLight.shadow.map = null;
      }
    }
  };

  const update = (elapsed: number, delta: number, activeZoneId?: SalonZoneId, cameraPos?: THREE.Vector3) => {
    lastZoneId = activeZoneId;
    lastCameraPos = cameraPos;
    syncReflectorGating(activeZoneId, cameraPos);
    for (const blades of ceilingFans) {
      blades.rotation.y += delta * 2.2;
    }
    hotspotBeacons.forEach((b, idx) => {
      const phase = elapsed * 2.1 + idx * 0.75;
      b.group.position.y = b.baseY + Math.sin(phase) * 0.045;
      b.coreMesh.rotation.y += delta * 1.4;
      b.ringMesh.rotation.z += delta * 0.9;
    });
    teleportDiscs.forEach((d, idx) => {
      const pulse = 1 + Math.sin(elapsed * 2.6 + idx * 0.9) * 0.05;
      d.mesh.scale.setScalar(pulse);
    });
  };

  const dispose = () => {
    for (const ref of reflectors) {
      ref.dispose();
    }
    for (const g of geometries) g.dispose();
    for (const m of materials) m.dispose();
    geometries.length = 0;
    materials.length = 0;
  };

  return {
    root,
    floorHitMesh,
    hotspotBeacons,
    teleportDiscs,
    interactiveHitMeshes,
    setQualityMode,
    update,
    dispose,
  };
}
