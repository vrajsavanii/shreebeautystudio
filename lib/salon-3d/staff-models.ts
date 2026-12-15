import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { SalonTextureSet } from './textures';

function normalizeAvatarGeo(source: THREE.BufferGeometry, matrix: THREE.Matrix4): THREE.BufferGeometry {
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

function mergeGroupMeshesByMaterial(
  group: THREE.Group,
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T
): void {
  group.updateMatrixWorld(true);
  const inverseRoot = new THREE.Matrix4().copy(group.matrixWorld).invert();
  const relMatrix = new THREE.Matrix4();
  const buckets = new Map<
    string,
    { material: THREE.Material; castShadow: boolean; receiveShadow: boolean; geometries: THREE.BufferGeometry[] }
  >();
  const toRemove: THREE.Mesh[] = [];

  group.traverse((obj) => {
    if (!(obj as THREE.Mesh).isMesh) return;
    const mesh = obj as THREE.Mesh;
    if (Array.isArray(mesh.material) || !mesh.geometry) return;
    const mat = mesh.material;
    const key = `${mat.uuid}|${mesh.castShadow ? 1 : 0}|${mesh.receiveShadow ? 1 : 0}`;
    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = {
        material: mat,
        castShadow: mesh.castShadow,
        receiveShadow: mesh.receiveShadow,
        geometries: [],
      };
      buckets.set(key, bucket);
    }
    relMatrix.multiplyMatrices(inverseRoot, mesh.matrixWorld);
    bucket.geometries.push(normalizeAvatarGeo(mesh.geometry, relMatrix));
    toRemove.push(mesh);
  });

  if (toRemove.length <= buckets.size) {
    buckets.forEach((b) => {
      for (const g of b.geometries) g.dispose();
    });
    return;
  }

  for (const m of toRemove) {
    m.parent?.remove(m);
  }
  buckets.forEach((b) => {
    const merged = b.geometries.length === 1 ? b.geometries[0] : mergeGeometries(b.geometries, false);
    if (b.geometries.length > 1) {
      for (const g of b.geometries) g.dispose();
    }
    trackGeo(merged);
    const mesh = new THREE.Mesh(merged, b.material);
    mesh.castShadow = b.castShadow;
    mesh.receiveShadow = b.receiveShadow;
    group.add(mesh);
  });
}

export type StaffPose = 'reception' | 'styling' | 'backwash' | 'bridal' | 'consulting';

export interface StaffAvatarSpec {
  id: string;
  name: string;
  role: string;
  stationId: string;
  position: readonly [number, number, number] | { x: number; y: number; z: number };
  rotationY: number;
  pose: StaffPose;
  hairStyle?: string;
  skinTone?: string;
  hairColor?: string;
  hasApron?: boolean;
}

export interface StaffAvatarInstance {
  id: string;
  stationId: string;
  group: THREE.Group;
  hitMeshes: THREE.Object3D[];
  setHighlighted: (highlighted: boolean) => void;
  update: (elapsed: number, delta: number) => void;
}

export interface ClientSeatSpec {
  variant: 'styling' | 'backwash' | 'bridal';
  position: readonly [number, number, number];
  rotationY: number;
  skinTone?: string;
  hairColor?: string;
  capeColor?: string;
}

function toVec3(pos: readonly [number, number, number] | { x: number; y: number; z: number }): THREE.Vector3 {
  if (Array.isArray(pos)) {
    return new THREE.Vector3(pos[0], pos[1], pos[2]);
  }
  const obj = pos as { x: number; y: number; z: number };
  return new THREE.Vector3(obj.x, obj.y, obj.z);
}

/**
 * Creates a sculpted female polo torso LatheGeometry with seam on wearer's right (-X)
 * so u=0.25 is seamless front center (+Z), u=0.34 is left chest, and u=0.75 is upper back (-Z).
 */
function createPoloTorsoGeometry(): THREE.BufferGeometry {
  const profile: THREE.Vector2[] = [
    new THREE.Vector2(0.145, -0.23), // hip hem
    new THREE.Vector2(0.136, -0.16), // lower torso
    new THREE.Vector2(0.118, -0.05), // natural waist
    new THREE.Vector2(0.132, 0.07),  // mid ribcage
    new THREE.Vector2(0.146, 0.14),  // bust contour
    new THREE.Vector2(0.142, 0.21),  // upper chest
    new THREE.Vector2(0.130, 0.25),  // shoulder taper
    new THREE.Vector2(0.068, 0.27),  // neckline base
  ];

  const geom = new THREE.LatheGeometry(profile, 32, -Math.PI * 0.5, Math.PI * 2);
  const pos = geom.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    // Slightly wider across shoulders/hips (X), anatomically slimmer front-to-back (Z)
    const bustPush = y > 0.06 && y < 0.2 && z > 0 ? 0.018 * Math.sin(((y - 0.06) / 0.14) * Math.PI) : 0;
    pos.setXYZ(i, x * 1.24, y, z * 0.84 + bustPush);
  }
  geom.computeVertexNormals();
  return geom;
}

/**
 * Creates shared geometries & materials used across staff avatars so rendering stays well under 60 FPS budget.
 */
export function createStaffRigFactory(textures: SalonTextureSet): {
  createEmployee: (spec: StaffAvatarSpec, phaseOffset?: number) => StaffAvatarInstance;
  createSeatedClient: (spec: ClientSeatSpec) => THREE.Group;
  dispose: () => void;
} {
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  // Shared geometries
  const torsoGeo = trackGeo(createPoloTorsoGeometry());
  const collarRingGeo = trackGeo(new THREE.TorusGeometry(0.068, 0.014, 10, 24, Math.PI * 1.65));
  const innerNeckTrimGeo = trackGeo(new THREE.TorusGeometry(0.056, 0.007, 8, 22, Math.PI * 1.75));
  const collarFlapGeo = trackGeo(new THREE.BoxGeometry(0.036, 0.036, 0.012));
  const sleeveGeo = trackGeo(new THREE.CylinderGeometry(0.045, 0.039, 0.145, 16));
  const sleeveCuffGeo = trackGeo(new THREE.TorusGeometry(0.039, 0.0055, 6, 18));
  const upperArmGeo = trackGeo(new THREE.CapsuleGeometry(0.031, 0.19, 6, 12));
  const forearmGeo = trackGeo(new THREE.CapsuleGeometry(0.025, 0.18, 6, 12));
  const handGeo = trackGeo(new THREE.SphereGeometry(0.031, 12, 10));
  const hipGeo = trackGeo(new THREE.CylinderGeometry(0.135, 0.142, 0.12, 20));
  const thighGeo = trackGeo(new THREE.CapsuleGeometry(0.056, 0.31, 6, 14));
  const calfGeo = trackGeo(new THREE.CapsuleGeometry(0.043, 0.34, 6, 14));
  const shoeGeo = trackGeo(new THREE.CapsuleGeometry(0.036, 0.1, 6, 12));
  const neckGeo = trackGeo(new THREE.CylinderGeometry(0.042, 0.048, 0.085, 16));
  const headGeo = trackGeo(new THREE.SphereGeometry(0.095, 22, 18));
  const hairCapGeo = trackGeo(new THREE.SphereGeometry(0.1, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.46));
  const hairBunGeo = trackGeo(new THREE.SphereGeometry(0.055, 14, 12));
  const hairWaveGeo = trackGeo(new THREE.CapsuleGeometry(0.064, 0.17, 6, 14));
  const eyeGeo = trackGeo(new THREE.SphereGeometry(0.0105, 8, 8));
  const apronGeo = trackGeo(new THREE.CylinderGeometry(0.146, 0.168, 0.34, 20, 1, true, -Math.PI * 0.42, Math.PI * 0.84));
  const haloGeo = trackGeo(new THREE.RingGeometry(0.32, 0.38, 36));
  const earringGeo = trackGeo(new THREE.SphereGeometry(0.008, 8, 8));

  // Shared materials
  const poloMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.poloShirtColor,
      bumpMap: textures.poloShirtBump,
      bumpScale: 0.0035,
      roughnessMap: textures.poloShirtRoughness,
      roughness: 0.86,
      metalness: 0.04,
    })
  );

  const poloSleeveMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x111317,
      bumpMap: textures.poloShirtBump,
      bumpScale: 0.003,
      roughness: 0.88,
      metalness: 0.04,
    })
  );

  const collarMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x0b0d11,
      roughness: 0.82,
      metalness: 0.05,
    })
  );

  const tealTrimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x05424a,
      roughness: 0.7,
      metalness: 0.08,
    })
  );

  const trouserMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x171a21,
      roughness: 0.78,
      metalness: 0.04,
    })
  );

  const apronMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x0c0e12,
      roughness: 0.72,
      metalness: 0.06,
      side: THREE.DoubleSide,
    })
  );

  const goldAccentMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xeaba38,
      roughness: 0.25,
      metalness: 0.88,
    })
  );

  const shoeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x101216,
      roughness: 0.38,
      metalness: 0.14,
    })
  );

  const hairMatDark = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1b1411,
      roughness: 0.36,
      metalness: 0.1,
    })
  );

  const hairMatChestnut = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x2c1b14,
      roughness: 0.38,
      metalness: 0.08,
    })
  );

  const eyeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x161210,
      roughness: 0.15,
      metalness: 0.1,
    })
  );

  const lipMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xa65057,
      roughness: 0.42,
      metalness: 0.04,
    })
  );

  const propMetalMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x20252d,
      roughness: 0.26,
      metalness: 0.75,
    })
  );

  const attachHairStyle = (headGroup: THREE.Group, styleRaw: string | undefined, hairMat: THREE.Material) => {
    const style = (styleRaw || 'bun').toLowerCase();

    const crown = new THREE.Mesh(hairCapGeo, hairMat);
    crown.position.set(0, 0.028, -0.018);
    crown.rotation.x = -0.34;
    crown.scale.set(1.02, 1.03, 1.04);
    headGroup.add(crown);

    // Soft temple hair swoops framing sides of head without covering eyebrows or eyes
    for (const side of [-1, 1]) {
      const swoop = new THREE.Mesh(trackGeo(new THREE.CapsuleGeometry(0.02, 0.07, 4, 10)), hairMat);
      swoop.position.set(side * 0.078, 0.015, 0.008);
      swoop.rotation.set(0.24, 0, side * 0.25);
      headGroup.add(swoop);
    }

    if (style.includes('pony')) {
      const band = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.028, 0.006, 6, 14)), goldAccentMat);
      band.position.set(0, 0.052, -0.092);
      band.rotation.x = Math.PI * 0.38;
      headGroup.add(band);

      const pony = new THREE.Mesh(hairWaveGeo, hairMat);
      pony.position.set(0, -0.048, -0.115);
      pony.rotation.x = 0.44;
      pony.scale.set(0.66, 1.02, 0.66);
      headGroup.add(pony);
    } else if (style.includes('wave') || style.includes('wavy') || style.includes('long') || style.includes('open')) {
      const backHair = new THREE.Mesh(hairWaveGeo, hairMat);
      backHair.position.set(0, -0.088, -0.062);
      backHair.rotation.x = 0.12;
      backHair.scale.set(1.42, 1.22, 0.8);
      headGroup.add(backHair);
    } else if (style.includes('bob') || style.includes('lob')) {
      const bob = new THREE.Mesh(hairWaveGeo, hairMat);
      bob.position.set(0, -0.032, -0.034);
      bob.scale.set(1.44, 0.78, 0.98);
      headGroup.add(bob);
    } else {
      // Classic sleek salon top-knot / low chignon bun with gold hair pin
      const bun = new THREE.Mesh(hairBunGeo, hairMat);
      bun.position.set(0, style.includes('high') ? 0.085 : style.includes('low') ? -0.015 : 0.018, -0.105);
      bun.scale.set(1.06, 0.94, 0.96);
      headGroup.add(bun);

      const hairPin = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(0.046, 0.0045, 6, 16)),
        goldAccentMat
      );
      hairPin.position.copy(bun.position);
      hairPin.rotation.x = Math.PI * 0.5;
      headGroup.add(hairPin);
    }
  };

  const buildHead = (
    skinMat: THREE.Material,
    hairStyle: string | undefined,
    hairMat: THREE.Material
  ): THREE.Group => {
    const headGroup = new THREE.Group();

    const skull = new THREE.Mesh(headGeo, skinMat);
    skull.scale.set(0.91, 1.11, 0.96);
    skull.castShadow = true;
    headGroup.add(skull);

    // Delicate nose bridge & refined chin contour
    const nose = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.013, 0.036, 8)), skinMat);
    nose.rotation.x = Math.PI * 0.36;
    nose.position.set(0, -0.008, 0.092);
    headGroup.add(nose);

    // Subtle arched eyebrows, almond eyes, lips & gold studs
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(eyeGeo, eyeMat);
      eye.scale.set(1.25, 0.85, 0.9);
      eye.position.set(side * 0.031, 0.012, 0.082);
      headGroup.add(eye);

      const brow = new THREE.Mesh(trackGeo(new THREE.CapsuleGeometry(0.0032, 0.019, 3, 6)), hairMat);
      brow.rotation.z = Math.PI * 0.5 - side * 0.12;
      brow.position.set(side * 0.031, 0.029, 0.081);
      headGroup.add(brow);
    }

    const lips = new THREE.Mesh(trackGeo(new THREE.CapsuleGeometry(0.0055, 0.019, 4, 8)), lipMat);
    lips.rotation.z = Math.PI * 0.5;
    lips.position.set(0, -0.044, 0.083);
    headGroup.add(lips);

    const earL = new THREE.Mesh(earringGeo, goldAccentMat);
    earL.position.set(0.088, -0.012, 0.006);
    const earR = new THREE.Mesh(earringGeo, goldAccentMat);
    earR.position.set(-0.088, -0.012, 0.006);
    headGroup.add(earL, earR);

    attachHairStyle(headGroup, hairStyle, hairMat);
    mergeGroupMeshesByMaterial(headGroup, trackGeo);
    return headGroup;
  };

  const attachPoseProps = (
    pose: StaffPose,
    rightHandPivot: THREE.Group,
    leftHandPivot: THREE.Group
  ) => {
    if (pose === 'styling') {
      // Sleek matte-black & gold hair dryer in right hand
      const dryerBody = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.028, 0.024, 0.16, 12)),
        propMetalMat
      );
      dryerBody.rotation.x = Math.PI * 0.5;
      dryerBody.position.set(0, 0.03, 0.05);
      const dryerHandle = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.014, 0.012, 0.11, 10)),
        propMetalMat
      );
      dryerHandle.position.set(0, -0.03, 0.02);
      const nozzleTip = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.022, 0.025, 0.022, 12)),
        goldAccentMat
      );
      nozzleTip.rotation.x = Math.PI * 0.5;
      nozzleTip.position.set(0, 0.03, 0.135);
      rightHandPivot.add(dryerBody, dryerHandle, nozzleTip);

      // Carbon styling comb in left hand
      const comb = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.012, 0.14, 0.026)), propMetalMat);
      comb.position.set(0, 0.03, 0.04);
      leftHandPivot.add(comb);
    } else if (pose === 'bridal') {
      // Gold makeup brush in right hand
      const brushShaft = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.005, 0.007, 0.14, 8)),
        goldAccentMat
      );
      brushShaft.rotation.x = Math.PI * 0.35;
      brushShaft.position.set(0, 0.03, 0.05);
      const bristle = new THREE.Mesh(
        trackGeo(new THREE.ConeGeometry(0.016, 0.036, 10)),
        trackMat(new THREE.MeshStandardMaterial({ color: 0x3b2a26, roughness: 0.9 }))
      );
      bristle.rotation.x = Math.PI * 0.35;
      bristle.position.set(0, 0.068, 0.105);
      rightHandPivot.add(brushShaft, bristle);

      // Makeup palette in left hand
      const palette = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.11, 0.012, 0.075)), propMetalMat);
      palette.position.set(0, 0.01, 0.04);
      leftHandPivot.add(palette);
    } else if (pose === 'reception') {
      // Matte booking tablet held lightly at desk
      const tablet = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.16, 0.01, 0.11)), propMetalMat);
      tablet.position.set(0, 0.01, 0.06);
      rightHandPivot.add(tablet);
    } else if (pose === 'consulting') {
      // Retail serum bottle in right hand
      const bottle = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.022, 0.024, 0.11, 12)),
        trackMat(new THREE.MeshStandardMaterial({ color: 0x05424a, roughness: 0.25, metalness: 0.2 }))
      );
      bottle.position.set(0, 0.04, 0.03);
      const cap = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.012, 0.014, 0.03, 10)),
        goldAccentMat
      );
      cap.position.set(0, 0.105, 0.03);
      rightHandPivot.add(bottle, cap);
    }
  };

  const createEmployee = (spec: StaffAvatarSpec, phaseOffset = 0): StaffAvatarInstance => {
    const root = new THREE.Group();
    const pos = toVec3(spec.position);
    root.position.copy(pos);
    root.rotation.y = spec.rotationY;
    root.userData = {
      kind: 'employee',
      employeeId: spec.id,
      stationId: spec.stationId,
      name: spec.name,
      role: spec.role,
    };

    const skinMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: spec.skinTone || '#d69d78',
        roughness: 0.56,
        metalness: 0.02,
      })
    );
    const hairMat = spec.hairColor
      ? trackMat(new THREE.MeshStandardMaterial({ color: spec.hairColor, roughness: 0.36, metalness: 0.1 }))
      : (spec.id.charCodeAt(spec.id.length - 1) || 0) % 2 === 0
      ? hairMatDark
      : hairMatChestnut;

    // Interactive floor halo ring
    const haloMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xeaba38,
        transparent: true,
        opacity: 0.26,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    const halo = new THREE.Mesh(haloGeo, haloMat);
    halo.rotation.x = -Math.PI * 0.5;
    halo.position.y = 0.012;
    root.add(halo);

    // Lower body: hips, legs, black salon shoes, apron (merged by material to minimize draw calls)
    const lowerBodyGroup = new THREE.Group();
    root.add(lowerBodyGroup);

    const pelvis = new THREE.Mesh(hipGeo, trouserMat);
    pelvis.scale.set(1.2, 1, 0.86);
    pelvis.position.set(0, 0.84, 0);
    pelvis.castShadow = true;
    lowerBodyGroup.add(pelvis);

    const buildLeg = (sideSign: number) => {
      const legGroup = new THREE.Group();
      legGroup.position.set(sideSign * 0.088, 0.82, 0);

      const thigh = new THREE.Mesh(thighGeo, trouserMat);
      thigh.position.set(0, -0.19, 0);
      thigh.castShadow = true;

      const calf = new THREE.Mesh(calfGeo, trouserMat);
      calf.position.set(0, -0.56, 0);

      const shoe = new THREE.Mesh(shoeGeo, shoeMat);
      shoe.rotation.x = Math.PI * 0.5;
      shoe.scale.set(1.05, 1.15, 0.72);
      shoe.position.set(0, -0.785, 0.042);

      legGroup.add(thigh, calf, shoe);
      lowerBodyGroup.add(legGroup);
      return legGroup;
    };

    buildLeg(1);
    buildLeg(-1);

    // Optional waist salon apron w/ gold piping & shears/comb/clips holster (leaves black polo & Shree logos uncovered)
    if (spec.hasApron ?? (spec.pose === 'styling' || spec.pose === 'backwash' || spec.pose === 'bridal')) {
      const apron = new THREE.Mesh(apronGeo, apronMat);
      apron.position.set(0, 0.71, 0.01);
      apron.scale.set(1.22, 1, 0.88);
      lowerBodyGroup.add(apron);

      const belt = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(0.125, 0.01, 6, 24)),
        goldAccentMat
      );
      belt.rotation.x = Math.PI * 0.5;
      belt.scale.set(1.2, 0.86, 1);
      belt.position.set(0, 0.875, 0);
      lowerBodyGroup.add(belt);

      // Gold-piped pocket & tucked shears/tail-comb holster on right hip
      const pocketPiping = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.095, 0.012, 0.02)), goldAccentMat);
      pocketPiping.position.set(-0.085, 0.78, 0.135);
      pocketPiping.rotation.y = -0.35;
      const holsterShears = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.004, 0.005, 0.12, 8)), propMetalMat);
      holsterShears.position.set(-0.095, 0.81, 0.142);
      holsterShears.rotation.z = 0.22;
      const holsterComb = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.014, 0.13, 0.006)), goldAccentMat);
      holsterComb.position.set(-0.072, 0.815, 0.145);
      holsterComb.rotation.z = -0.15;
      lowerBodyGroup.add(pocketPiping, holsterShears, holsterComb);
    }

    mergeGroupMeshesByMaterial(lowerBodyGroup, trackGeo);

    // Upper body pivot (subtle breathing, lean, turn)
    const upperBody = new THREE.Group();
    upperBody.position.set(0, 0.88, 0);
    root.add(upperBody);

    // Black Collared Polo Shirt with Left-Chest & Centered Upper-Back Shree Logos
    const torso = new THREE.Mesh(torsoGeo, poloMat);
    torso.position.set(0, 0.24, 0);
    torso.castShadow = true;
    torso.receiveShadow = true;
    upperBody.add(torso);

    // 3D Ribbed Polo Collar Ring + #05424A Teal Inner Collar Trim + Open Front Placket Flaps (merged)
    const collarGroup = new THREE.Group();
    const collarRing = new THREE.Mesh(collarRingGeo, collarMat);
    collarRing.rotation.x = Math.PI * 0.5;
    collarRing.rotation.z = -Math.PI * 0.32;
    collarRing.position.set(0, 0.505, -0.006);
    collarGroup.add(collarRing);

    const innerTrim = new THREE.Mesh(innerNeckTrimGeo, tealTrimMat);
    innerTrim.rotation.x = Math.PI * 0.5;
    innerTrim.rotation.z = -Math.PI * 0.38;
    innerTrim.position.set(0, 0.512, -0.004);
    collarGroup.add(innerTrim);

    const flapL = new THREE.Mesh(collarFlapGeo, collarMat);
    flapL.position.set(0.032, 0.485, 0.068);
    flapL.rotation.set(-0.28, 0.35, -0.22);
    const flapR = new THREE.Mesh(collarFlapGeo, collarMat);
    flapR.position.set(-0.032, 0.485, 0.068);
    flapR.rotation.set(-0.28, -0.35, 0.22);
    collarGroup.add(flapL, flapR);
    mergeGroupMeshesByMaterial(collarGroup, trackGeo);
    upperBody.add(collarGroup);

    // Neck & Head pivot
    const headPivot = new THREE.Group();
    headPivot.position.set(0, 0.515, 0);
    upperBody.add(headPivot);

    const neck = new THREE.Mesh(neckGeo, skinMat);
    neck.position.set(0, 0.035, 0);
    headPivot.add(neck);

    const head = buildHead(skinMat, spec.hairStyle, hairMat);
    head.position.set(0, 0.145, 0.008);
    headPivot.add(head);

    // Articulated Left & Right Arms
    const buildArm = (sideSign: number) => {
      const shoulder = new THREE.Group();
      shoulder.position.set(sideSign * 0.195, 0.445, 0);
      upperBody.add(shoulder);

      // Short cuffed knit polo sleeve + rounded shoulder cap to prevent arm-pivot gaps
      const rigidUpperArm = new THREE.Group();
      shoulder.add(rigidUpperArm);

      const shoulderCap = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.045, 10, 8)), poloSleeveMat);
      shoulderCap.position.set(sideSign * 0.004, -0.005, 0);
      rigidUpperArm.add(shoulderCap);

      const sleeve = new THREE.Mesh(sleeveGeo, poloSleeveMat);
      sleeve.position.set(sideSign * 0.012, -0.055, 0);
      sleeve.rotation.z = sideSign * 0.14;
      rigidUpperArm.add(sleeve);

      const cuff = new THREE.Mesh(sleeveCuffGeo, collarMat);
      cuff.position.set(sideSign * 0.022, -0.122, 0);
      cuff.rotation.x = Math.PI * 0.5;
      cuff.rotation.y = sideSign * 0.14;
      rigidUpperArm.add(cuff);

      const upperArm = new THREE.Mesh(upperArmGeo, skinMat);
      upperArm.position.set(sideSign * 0.015, -0.14, 0);
      rigidUpperArm.add(upperArm);

      mergeGroupMeshesByMaterial(rigidUpperArm, trackGeo);

      const elbow = new THREE.Group();
      elbow.position.set(sideSign * 0.015, -0.25, 0);
      shoulder.add(elbow);

      const forearm = new THREE.Mesh(forearmGeo, skinMat);
      forearm.position.set(0, -0.11, 0);
      elbow.add(forearm);

      const handPivot = new THREE.Group();
      handPivot.position.set(0, -0.225, 0);
      elbow.add(handPivot);

      const hand = new THREE.Mesh(handGeo, skinMat);
      hand.scale.set(0.88, 1.15, 0.72);
      handPivot.add(hand);

      return { shoulder, elbow, handPivot };
    };

    const leftArm = buildArm(1);
    const rightArm = buildArm(-1);

    attachPoseProps(spec.pose, rightArm.handPivot, leftArm.handPivot);

    // Propagate raycast metadata cleanly down to all interactive meshes
    const hitMeshes: THREE.Object3D[] = [];
    root.traverse((child) => {
      if ((child as THREE.Mesh).isMesh && child !== halo) {
        child.userData = {
          kind: 'employee',
          employeeId: spec.id,
          stationId: spec.stationId,
        };
        hitMeshes.push(child);
      }
    });

    const update = (elapsed: number, _delta: number) => {
      const t = elapsed + phaseOffset;
      // Subtle breathing & organic shift
      upperBody.position.y = 0.88 + Math.sin(t * 1.9) * 0.004;

      switch (spec.pose) {
        case 'styling': {
          upperBody.rotation.y = Math.sin(t * 0.85) * 0.1;
          upperBody.rotation.x = 0.05 + Math.sin(t * 1.6) * 0.025;
          headPivot.rotation.x = 0.12 + Math.sin(t * 1.3) * 0.04;
          headPivot.rotation.y = Math.sin(t * 0.7) * 0.08;

          // Blow-drying wave motion
          rightArm.shoulder.rotation.set(-0.78 + Math.sin(t * 2.6) * 0.14, -0.2, -0.18);
          rightArm.elbow.rotation.set(-0.85 + Math.cos(t * 3.1) * 0.18, 0, 0.15);

          // Combing motion
          leftArm.shoulder.rotation.set(-0.62 + Math.cos(t * 2.1) * 0.12, 0.18, 0.16);
          leftArm.elbow.rotation.set(-0.92 + Math.sin(t * 2.4) * 0.16, 0, -0.1);
          break;
        }
        case 'backwash': {
          upperBody.rotation.x = 0.14 + Math.sin(t * 1.4) * 0.03;
          upperBody.rotation.y = Math.sin(t * 0.75) * 0.06;
          headPivot.rotation.x = 0.24 + Math.sin(t * 1.1) * 0.03;

          // Rhythmic soothing scalp massage circles
          rightArm.shoulder.rotation.set(-0.82 + Math.sin(t * 2.4) * 0.08, -0.14, -0.1);
          rightArm.elbow.rotation.set(-0.55 + Math.cos(t * 2.4) * 0.12, 0, 0);

          leftArm.shoulder.rotation.set(-0.82 + Math.cos(t * 2.4) * 0.08, 0.14, 0.1);
          leftArm.elbow.rotation.set(-0.55 + Math.sin(t * 2.4) * 0.12, 0, 0);
          break;
        }
        case 'bridal': {
          upperBody.rotation.y = Math.sin(t * 0.6) * 0.07;
          upperBody.rotation.x = 0.06;
          headPivot.rotation.x = 0.1 + Math.sin(t * 1.2) * 0.03;
          headPivot.rotation.y = Math.sin(t * 0.8) * 0.06;

          // Delicate bridal brush dabbing
          rightArm.shoulder.rotation.set(-0.95 + Math.sin(t * 2.8) * 0.07, -0.26, -0.12);
          rightArm.elbow.rotation.set(-0.98 + Math.cos(t * 3.2) * 0.1, 0, 0.2);

          // Holding palette steady
          leftArm.shoulder.rotation.set(-0.48, 0.22, 0.12);
          leftArm.elbow.rotation.set(-1.12, 0, -0.18);
          break;
        }
        case 'reception': {
          upperBody.rotation.y = Math.sin(t * 0.55) * 0.12;
          headPivot.rotation.y = Math.sin(t * 0.8) * 0.14;
          headPivot.rotation.x = Math.sin(t * 1.3) * 0.05;

          rightArm.shoulder.rotation.set(-0.52 + Math.sin(t * 1.5) * 0.06, -0.15, -0.08);
          rightArm.elbow.rotation.set(-0.95, 0, 0.18);

          leftArm.shoulder.rotation.set(-0.35 + Math.sin(t * 1.2) * 0.12, 0.12, 0.14);
          leftArm.elbow.rotation.set(-0.75 + Math.cos(t * 1.4) * 0.14, 0, -0.12);
          break;
        }
        case 'consulting':
        default: {
          upperBody.rotation.y = Math.sin(t * 0.7) * 0.14;
          headPivot.rotation.y = Math.sin(t * 0.9) * 0.11;

          rightArm.shoulder.rotation.set(-0.58 + Math.sin(t * 1.6) * 0.08, -0.15, -0.12);
          rightArm.elbow.rotation.set(-0.88 + Math.cos(t * 1.6) * 0.08, 0, 0.15);

          leftArm.shoulder.rotation.set(-0.22 + Math.sin(t * 1.1) * 0.08, 0.08, 0.14);
          leftArm.elbow.rotation.set(-0.55 + Math.sin(t * 1.3) * 0.12, 0, 0);
          break;
        }
      }
    };

    const setHighlighted = (highlighted: boolean) => {
      haloMat.opacity = highlighted ? 0.85 : 0.26;
      halo.scale.setScalar(highlighted ? 1.16 : 1.0);
    };

    return {
      id: spec.id,
      stationId: spec.stationId,
      group: root,
      hitMeshes,
      setHighlighted,
      update,
    };
  };

  /**
   * Builds a natural seated salon client wearing either a #05424A styling cape,
   * white spa towel (for reclined backwash), or bridal silk drape.
   */
  const createSeatedClient = (spec: ClientSeatSpec): THREE.Group => {
    const client = new THREE.Group();
    client.position.set(spec.position[0], spec.position[1], spec.position[2]);
    client.rotation.y = spec.rotationY;

    const skinMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: spec.skinTone || '#d8a280',
        roughness: 0.56,
        metalness: 0.02,
      })
    );
    const hairMat = spec.hairColor
      ? trackMat(new THREE.MeshStandardMaterial({ color: spec.hairColor, roughness: 0.36, metalness: 0.1 }))
      : hairMatDark;

    const capeColorHex =
      spec.variant === 'bridal'
        ? '#7f1d2d'
        : spec.variant === 'backwash'
        ? '#f0ede7'
        : spec.capeColor || '#05424a';
    const drapeMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: capeColorHex,
        roughness: spec.variant === 'bridal' ? 0.35 : 0.68,
        metalness: spec.variant === 'bridal' ? 0.18 : 0.05,
        side: THREE.DoubleSide,
      })
    );

    const torsoAnchor = new THREE.Group();
    if (spec.variant === 'backwash') {
      // Reclined posture resting head comfortably at ceramic wash basin
      torsoAnchor.position.set(0, 0.45, -0.02);
      torsoAnchor.rotation.x = -0.62;
    } else {
      torsoAnchor.position.set(0, 0.48, 0.02);
    }
    client.add(torsoAnchor);

    // Seated thighs & lower calves
    const lap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.28, 0.1, 0.36)), drapeMat);
    lap.position.set(0, 0.04, 0.16);
    lap.castShadow = true;
    torsoAnchor.add(lap);

    const lowerLegs = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.26, spec.variant === 'backwash' ? 0.28 : 0.38, 0.12)),
      trouserMat
    );
    if (spec.variant === 'backwash') {
      lowerLegs.position.set(0, -0.26, 0.28);
      lowerLegs.rotation.x = 0.14;
    } else {
      lowerLegs.position.set(0, -0.18, 0.31);
      lowerLegs.rotation.x = 0.05;
    }
    lowerLegs.castShadow = true;
    torsoAnchor.add(lowerLegs);

    // Draped cape / bridal torso cone
    const cape = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.125, 0.21, 0.46, 20)),
      drapeMat
    );
    cape.scale.set(1.16, 1, 0.88);
    cape.position.set(0, 0.27, 0.02);
    cape.castShadow = true;
    torsoAnchor.add(cape);

    if (spec.variant === 'bridal') {
      // Gold necklace collar accent
      const necklace = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(0.085, 0.008, 6, 20)),
        goldAccentMat
      );
      necklace.rotation.x = Math.PI * 0.42;
      necklace.position.set(0, 0.48, 0.045);
      torsoAnchor.add(necklace);
    }

    const neck = new THREE.Mesh(neckGeo, skinMat);
    neck.position.set(0, 0.52, 0.02);
    torsoAnchor.add(neck);

    const head = buildHead(skinMat, spec.variant === 'bridal' ? 'bun' : 'wavy', hairMat);
    head.position.set(0, 0.64, 0.025);
    if (spec.variant === 'backwash') {
      head.rotation.x = -0.35; // gently tilted back into shampoo bowl
    }
    torsoAnchor.add(head);

    mergeGroupMeshesByMaterial(torsoAnchor, trackGeo);
    return client;
  };

  const dispose = () => {
    for (const g of geometries) g.dispose();
    for (const m of materials) m.dispose();
    geometries.length = 0;
    materials.length = 0;
  };

  return { createEmployee, createSeatedClient, dispose };
}
