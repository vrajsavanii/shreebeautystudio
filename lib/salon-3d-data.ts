// lib/salon-3d-data.ts
// Authentic architectural palette, spatial layout, service hotspots, micro-prop specs, and 3D staff manifest
// for Shree Beauty Studio (22, Radhika Society, Opp. Cancer Hospital, Katargam, Surat).
// Grounded in direct visual inspection of:
// - All 11 public/studio-photos/*.webp, public/salon-bg/*.jpg, public/studio-bg/*.webp, and Shree logos
// - All 9 Instagram Highlight photos + full 60-second walkthrough video (60 1fps frames)
// Mapped verbatim to real service IDs & prices from lib/store.ts (DEFAULT_DATA.services).

export type SalonZoneId =
  | 'reception'
  | 'hair_styling'
  | 'hair_wash_spa'
  | 'retail_wall'
  | 'bridal_skin_suite'
  | 'nail_waiting';

export type EmployeePose = 'reception' | 'styling' | 'backwash' | 'bridal' | 'consulting';

export type EmployeeHairStyle =
  | 'sleek-bun'
  | 'high-ponytail'
  | 'low-bun'
  | 'shoulder-waves'
  | 'side-part-lob';

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface FallbackServiceItem {
  id: string;
  name: string;
  price: number;
  duration: number;
  category: string;
  pricingType?: 'fixed' | 'hair_length' | 'skin_type' | 'starting';
  description?: string;
}

export interface SalonZone {
  id: SalonZoneId;
  label: string;
  shortLabel: string;
  subtitle: string;
  description: string;
  cameraPos: Vec3;
  lookAt: Vec3;
  walkTarget: Vec3;
  galleryPhotos: string[];
  accentColor: string;
  highlights: string[];
}

export interface SalonServiceHotspot {
  id: string;
  zoneId: SalonZoneId;
  title: string;
  subtitle: string;
  badge: string;
  position: Vec3;
  matchedServiceIds: string[];
  fallbackServices: FallbackServiceItem[];
  featuredPhoto: string;
  bookingServiceQuery: string;
}

export interface SalonEmployee3D {
  id: string;
  staffId?: string;
  name: string;
  role: string;
  stationId: string;
  zoneId: SalonZoneId;
  position: Vec3;
  rotationY: number;
  pose: EmployeePose;
  uniform: 'black-polo-logo';
  hairStyle: EmployeeHairStyle;
  skinTone: string;
  hairColor: string;
  greetingLine: string;
  specialties: string[];
}

export interface SalonPhotoGalleryPanel {
  id: string;
  title: string;
  photoPath: string;
  position: Vec3;
  rotationY: number;
  width: number;
  height: number;
  zoneId: SalonZoneId;
}

export interface SalonMicroPropPlacement {
  id: string;
  label: string;
  position: Vec3;
  rotationY?: number;
  size?: Vec3;
  colorHex?: string;
  notes?: string;
}

export interface SalonMicroPropsSpec {
  receptionAndLounge: {
    marbleAreaRug: { position: Vec3; width: number; depth: number; colorHex: string; veinHex: string };
    velvetPoufs: Array<{ id: string; colorName: string; colorHex: string; position: Vec3; radius: number; height: number }>;
    pleatedCurtains: Array<{ id: string; start: Vec3; end: Vec3; height: number; colorHex: string }>;
    awardsAndGaneshaShelves: Array<{ id: string; kind: 'certificate' | 'trophy-succulents' | 'ganesha'; position: Vec3; width: number }>;
    receptionDeskDetails: {
      horizontalGrooveY: number;
      horizontalGrooveHeight: number;
      innerWoodLinerColor: string;
      officeChairPosition: Vec3;
      copperKalashPosition: Vec3;
      entranceGlassDoorCenter: Vec3;
    };
    ceilingTrackAndFan: {
      trackCenter: Vec3;
      trackWidth: number;
      trackDepth: number;
      fanPosition: Vec3;
    };
  };
  stylingFloor: {
    mirrorPerimeterLed: { enabled: boolean; glowColor: string; rimThickness: number };
    folkArtPlates: Array<{ id: string; motif: 'elephant' | 'peacock' | 'lotus'; position: Vec3; accentHex: string }>;
    floatingPlantShelves: Array<{ id: string; position: Vec3; switchboardY: number }>;
    floorPetalPlants: Array<{ id: string; position: Vec3; petalColor: string }>;
    rollingStylingTrolley: {
      position: Vec3;
      tools: Array<'blowdryer' | 'flat-iron' | 'spray-bottle' | 'tint-bowl' | 'comb-shears' | 'folded-towels'>;
    };
    ceilingCassetteAc: { position: Vec3; width: number; depth: number };
    ceilingFans: Vec3[];
  };
  backwashAndPedicure: {
    pedicureArmrestControls: { cubbyCount: number; chromeLeverFinish: string };
    pedicureWhirlpoolFixtures: { waterfallSpout: boolean; handheldSprayer: boolean; drainDial: boolean; foldedTowels: boolean };
    backwashNeckCushion: { colorHex: string; chromeMixerSprayer: boolean; stackedTowelsPosition: Vec3 };
    productTopLedgeItems: Array<{ label: string; zOffset: number; height: number; colorHex: string }>;
  };
  bridalSuite: {
    freestandingMirrorEdgeSwitch: { yOffset: number; sideOffset: number };
    vanityProps: Array<{ id: string; kind: 'makeup-pouch' | 'palette' | 'brush-cup' | 'serum-bottles'; position: Vec3 }>;
    culturalShadowBoxes: Array<{
      id: string;
      position: Vec3;
      width: number;
      contents: 'folk-musicians-trio' | 'buddhas-and-elephants-shrine';
    }>;
    folkArtPlates: Array<{ id: string; position: Vec3; accentHex: string }>;
    sideWallSwitchAndDoor: { switchPos: Vec3; woodenDoorPos: Vec3 };
  };
  privateSkinCabin: {
    facialBeds: Array<{ id: string; position: Vec3; rotationY: number; baseHex: string; mattressHex: string }>;
    rollingTechnicianStools: Array<{ id: string; position: Vec3; upholsteryHex: string; baseRingHex: string }>;
    hydraFacialMachine: { position: Vec3; rotationY: number; bodyHex: string; hasProbesAndScreen: boolean };
    aestheticThreeTierCart: { position: Vec3; colorHex: string };
    sinkVanityAndMirror: { position: Vec3; rotationY: number };
    splitAcUnit: { position: Vec3; width: number; height: number; depth: number; colorHex: string };
    jeannotCabinShelves: Array<{ id: string; position: Vec3; width: number; hasMiniGanesha?: boolean }>;
    cabinCurtains: { start: Vec3; end: Vec3; height: number; colorHex: string };
    cabinPlants: Vec3[];
  };
  wallSwitchboards: Array<{ id: string; position: Vec3; rotationY: number; modules: number }>;
}

/**
 * Physical studio footprint derived from real Shree Beauty Studio proportions (~14m x 11m x 3.6m).
 * Coordinate convention (Three.js right-handed Y-up):
 *   X: -7.0 (West styling/wash wall) -> +7.0 (East lounge/bridal wall)
 *   Y:  0.0 (Herringbone porcelain floor) -> 3.6 (Recessed gypsum ceiling)
 *   Z: -5.5 (North private skin cabin & bridal corner) -> +5.5 (South entrance & reception lounge)
 */
export const SALON_DIMENSIONS = {
  width: 14.0,
  depth: 11.0,
  height: 3.6,
  wallThickness: 0.16,
  eyeHeight: 1.65,
  bounds: {
    minX: -7.0,
    maxX: 7.0,
    minY: 0.0,
    maxY: 3.6,
    minZ: -5.5,
    maxZ: 5.5,
  },
  walkBounds: {
    minX: -6.25,
    maxX: 6.25,
    minZ: -5.05,
    maxZ: 5.05,
  },
  partitions: {
    receptionGlassZ: 2.2,
    receptionDoorGap: { minX: -0.8, maxX: 0.9, height: 2.4 },
    skinCabinGlassZ: -3.6,
    skinCabinDoorGap: { minX: -0.2, maxX: 1.2, height: 2.4 },
    skinCabinMaxX: 1.8,
  },
} as const;

/**
 * Surface finishes & brand palette directly observed across the 11 studio photos,
 * 9 IG Highlight images, 60s walkthrough video, and official Shree logos.
 */
export const SALON_INTERIOR_PALETTE = {
  // Brand & signage colors (from shree-logo-transparent.png & logo-with-name.png)
  brandTeal: '#05424A',
  brandTealDark: '#032B30',
  brandGold: '#EABA38',
  champagneBrass: '#C99A2E',
  logoHeartRed: '#F22613',

  // Real studio upholstery & fluted carpentry
  flutedTeal: '#1F5E6D',
  upholsteryTeal: '#286A79',
  quiltedTeal: '#2B6E7D',

  // Real architectural wall, floor & ceiling finishes
  marbleWall: '#EDEBE6',
  marbleVein: '#D4CFC6',
  groutReveal: '#585C60',
  floorHerringboneLight: '#E6DFD3',
  floorHerringboneMid: '#D8CEBE',
  floorGrout: '#C4B9A7',
  ceilingWhite: '#F7F6F2',
  mandalaNicheBg: '#D8D4CE',

  // Metals, glass & wood cabinetry
  matteBlackFrame: '#16181C',
  chromeSteel: '#D8DDE2',
  ceramicBlack: '#101214',
  frostedGlass: '#DDE6E5',
  warmHoneyOak: '#A67749',
  walnutWood: '#4A3326',
  beigeLeather: '#CBB89D',
  vanityStoneTop: '#949492',
  receptionCounterWhite: '#FBFBFB',

  // Video-verified Phase 2 micro-detail finishes
  rugEmeraldMarble: '#1A3437',
  rugMarbleVein: '#DCE3E2',
  poufTerracotta: '#B34B30',
  poufMustard: '#D6A828',
  poufTeal: '#1D5462',
  curtainBeige: '#D6D1C4',
  switchboardCharcoal: '#2A2D32',
  copperKalash: '#B86B43',
  splitAcWhite: '#F2F3F4',
  hydraDeviceWhite: '#F4F6F8',
  petalCrimson: '#C92A58',

  // Lighting temperatures
  ledMirrorGlow: '#FFFDF7',
  warmCeilingLight: '#FFF3DC',
  goldSpotlight: '#FFE6A8',

  // Staff uniform (black piqué polo tee + Shree logo)
  poloBlack: '#111317',
  poloWeave: '#1C2026',
  trouserBlack: '#0D0F13',
  apronBlack: '#0B0D10',
} as const;

/**
 * Exact staff uniform specification observed for Shree Beauty Studio specialists:
 * Black piqué knit collared polo t-shirt with crisp Shree Beauty Studio logo on left chest and centered upper back.
 */
export const SALON_STAFF_UNIFORM = {
  id: 'black-polo-logo',
  garmentName: 'Black Collared Polo T-Shirt (Shree Branded)',
  baseColor: SALON_INTERIOR_PALETTE.poloBlack,
  weaveAccent: SALON_INTERIOR_PALETTE.poloWeave,
  collarStyle: 'ribbed-flat-knit-polo',
  placketButtons: 2,
  collarInnerTrim: SALON_INTERIOR_PALETTE.brandTeal,
  sleeveStyle: 'tailored-short-cuffed',
  chestLogo: {
    placement: 'left-chest',
    assetPath: '/shree-logo-transparent.png',
    iconPath: '/only-eye-icon-hd.png',
    accentColor: SALON_INTERIOR_PALETTE.brandGold,
    textColor: '#FFFFFF',
    label: 'Shree Beauty Studio',
  },
  backLogo: {
    placement: 'centered-upper-back',
    assetPath: '/logo-with-name.png',
    accentColor: SALON_INTERIOR_PALETTE.brandGold,
    textColor: '#FFFFFF',
    label: 'Shree Beauty Studio',
  },
  apronAndTools: {
    apronColor: SALON_INTERIOR_PALETTE.apronBlack,
    pipingColor: SALON_INTERIOR_PALETTE.brandGold,
    holsterTools: ['shears', 'tail-comb', 'styling-clips'],
  },
  bottomWear: 'Tailored matte-black salon trousers',
  footwear: 'Closed-toe black studio comfort flats',
} as const;

/**
 * Verified public/ asset manifest for Three.js TextureLoader preloading (zero 404s).
 */
export const SALON_TEXTURE_ASSETS = {
  logos: {
    transparent: '/shree-logo-transparent.png',
    withName: '/logo-with-name.png',
    eyeIcon: '/only-eye-icon-hd.png',
  },
  studioPhotos: {
    lounge: '/studio-photos/0U3A2553.webp',
    reception: '/studio-photos/0U3A2557.webp',
    backwash: '/studio-photos/0U3A2558.webp',
    backwashWide: '/studio-photos/0U3A2560.webp',
    stationsWide: '/studio-photos/0U3A2561.webp',
    bridalSuite: '/studio-photos/0U3A2566.webp',
    stylingFloor: '/studio-photos/0U3A2567.webp',
    sideStations: '/studio-photos/0U3A2568.webp',
    entrance: '/studio-photos/0U3A2570.webp',
    productWallWide: '/studio-photos/0U3A2572.webp',
    productsCloseUp: '/studio-photos/0U3A2574.webp',
  },
  salonBg: {
    backwashStation: '/salon-bg/backwash-station.jpg',
    backwashWide: '/salon-bg/backwash-wide.jpg',
    bridalSuite: '/salon-bg/bridal-suite.jpg',
    productWall: '/salon-bg/product-wall.jpg',
    stylingFloor: '/salon-bg/styling-floor.jpg',
  },
  studioBg: [
    '/studio-bg/salon-bg-1.webp',
    '/studio-bg/salon-bg-2.webp',
    '/studio-bg/salon-bg-3.webp',
    '/studio-bg/salon-bg-4.webp',
    '/studio-bg/salon-bg-5.webp',
  ],
} as const;

/**
 * Comprehensive micro-prop placements extracted directly from the 60-second continuous walkthrough video
 * and 9 highlight photos so every smallest real-world detail is rendered cleanly at 60 FPS.
 */
export const SALON_MICRO_PROPS: SalonMicroPropsSpec = {
  receptionAndLounge: {
    marbleAreaRug: {
      position: { x: 1.55, y: 0.008, z: 3.85 },
      width: 1.75,
      depth: 1.15,
      colorHex: SALON_INTERIOR_PALETTE.rugEmeraldMarble,
      veinHex: SALON_INTERIOR_PALETTE.rugMarbleVein,
    },
    velvetPoufs: [
      { id: 'pouf_terracotta', colorName: 'terracotta', colorHex: SALON_INTERIOR_PALETTE.poufTerracotta, position: { x: 5.55, y: 0, z: 4.35 }, radius: 0.24, height: 0.42 },
      { id: 'pouf_mustard', colorName: 'mustard', colorHex: SALON_INTERIOR_PALETTE.poufMustard, position: { x: 5.55, y: 0, z: 4.92 }, radius: 0.25, height: 0.42 },
      { id: 'pouf_teal', colorName: 'teal', colorHex: SALON_INTERIOR_PALETTE.poufTeal, position: { x: 4.98, y: 0, z: 4.92 }, radius: 0.23, height: 0.42 },
    ],
    pleatedCurtains: [
      { id: 'curtain_reception_sw', start: { x: -6.85, y: 0, z: 5.42 }, end: { x: -4.2, y: 0, z: 5.42 }, height: 3.48, colorHex: SALON_INTERIOR_PALETTE.curtainBeige },
      { id: 'curtain_lounge_se', start: { x: 2.1, y: 0, z: 5.42 }, end: { x: 6.85, y: 0, z: 5.42 }, height: 3.48, colorHex: SALON_INTERIOR_PALETTE.curtainBeige },
    ],
    awardsAndGaneshaShelves: [
      { id: 'shelf_cert_left', kind: 'certificate', position: { x: 6.9, y: 2.15, z: 4.58 }, width: 0.48 },
      { id: 'shelf_trophy_succulents', kind: 'trophy-succulents', position: { x: 6.84, y: 1.72, z: 4.12 }, width: 0.52 },
      { id: 'shelf_cert_center', kind: 'certificate', position: { x: 6.9, y: 2.22, z: 3.55 }, width: 0.48 },
      { id: 'shelf_ganesha', kind: 'ganesha', position: { x: 6.84, y: 2.08, z: 2.48 }, width: 0.5 },
    ],
    receptionDeskDetails: {
      horizontalGrooveY: 0.56,
      horizontalGrooveHeight: 0.065,
      innerWoodLinerColor: SALON_INTERIOR_PALETTE.warmHoneyOak,
      officeChairPosition: { x: -4.45, y: 0, z: 3.52 },
      copperKalashPosition: { x: -6.55, y: 0, z: 4.45 },
      entranceGlassDoorCenter: { x: -6.92, y: 1.2, z: 4.95 },
    },
    ceilingTrackAndFan: {
      trackCenter: { x: 2.8, y: 3.56, z: 3.8 },
      trackWidth: 3.4,
      trackDepth: 2.9,
      fanPosition: { x: 2.8, y: 3.48, z: 3.8 },
    },
  },
  stylingFloor: {
    mirrorPerimeterLed: {
      enabled: true,
      glowColor: SALON_INTERIOR_PALETTE.ledMirrorGlow,
      rimThickness: 0.032,
    },
    folkArtPlates: [
      { id: 'plate_elephant', motif: 'elephant', position: { x: -6.91, y: 2.02, z: -1.32 }, accentHex: '#E0C77C' },
      { id: 'plate_peacock', motif: 'peacock', position: { x: -6.91, y: 2.02, z: -0.2 }, accentHex: '#258B9D' },
      { id: 'plate_lotus', motif: 'lotus', position: { x: -6.91, y: 2.02, z: 0.9 }, accentHex: '#E9C646' },
    ],
    floatingPlantShelves: [
      { id: 'styling_shelf_1', position: { x: -6.83, y: 1.36, z: -0.2 }, switchboardY: 1.12 },
      { id: 'styling_shelf_2', position: { x: -6.83, y: 1.36, z: 0.9 }, switchboardY: 1.12 },
    ],
    floorPetalPlants: [
      { id: 'petal_plant_1', position: { x: -6.68, y: 0, z: -0.2 }, petalColor: SALON_INTERIOR_PALETTE.petalCrimson },
      { id: 'petal_plant_2', position: { x: -6.68, y: 0, z: 0.9 }, petalColor: SALON_INTERIOR_PALETTE.petalCrimson },
      { id: 'petal_plant_3', position: { x: -6.68, y: 0, z: 1.9 }, petalColor: SALON_INTERIOR_PALETTE.petalCrimson },
    ],
    rollingStylingTrolley: {
      position: { x: -5.85, y: 0, z: -0.18 },
      tools: ['blowdryer', 'flat-iron', 'spray-bottle', 'tint-bowl', 'comb-shears', 'folded-towels'],
    },
    ceilingCassetteAc: {
      position: { x: 1.8, y: 3.55, z: 0.45 },
      width: 0.88,
      depth: 0.88,
    },
    ceilingFans: [
      { x: -2.6, y: 3.48, z: 0.2 },
      { x: -2.6, y: 3.48, z: -2.2 },
    ],
  },
  backwashAndPedicure: {
    pedicureArmrestControls: {
      cubbyCount: 2,
      chromeLeverFinish: SALON_INTERIOR_PALETTE.chromeSteel,
    },
    pedicureWhirlpoolFixtures: {
      waterfallSpout: true,
      handheldSprayer: true,
      drainDial: true,
      foldedTowels: true,
    },
    backwashNeckCushion: {
      colorHex: '#4E5358',
      chromeMixerSprayer: true,
      stackedTowelsPosition: { x: -6.48, y: 0.65, z: -1.45 },
    },
    productTopLedgeItems: [
      { label: 'Scalp Advanced Kit', zOffset: -0.78, height: 0.22, colorHex: '#2C8C99' },
      { label: 'Selective Developer 30V', zOffset: 0.15, height: 0.34, colorHex: '#F3F3F0' },
      { label: 'INOA Color Cartons', zOffset: 0.48, height: 0.14, colorHex: '#E09F3E' },
      { label: 'Selective Developer 40V', zOffset: 0.82, height: 0.34, colorHex: '#F3F3F0' },
    ],
  },
  bridalSuite: {
    freestandingMirrorEdgeSwitch: {
      yOffset: 1.05,
      sideOffset: 0.44,
    },
    vanityProps: [
      { id: 'bridal_pouch', kind: 'makeup-pouch', position: { x: 6.46, y: 0.93, z: -1.68 } },
      { id: 'bridal_palette', kind: 'palette', position: { x: 6.44, y: 0.9, z: -1.32 } },
      { id: 'bridal_brush_cup', kind: 'brush-cup', position: { x: 6.5, y: 0.94, z: -1.05 } },
      { id: 'bridal_serums', kind: 'serum-bottles', position: { x: 6.48, y: 0.94, z: -2.02 } },
    ],
    culturalShadowBoxes: [
      { id: 'shadow_musicians_left', position: { x: 6.88, y: 2.15, z: -2.35 }, width: 0.85, contents: 'folk-musicians-trio' },
      { id: 'shadow_center_buddha_elephants', position: { x: 6.88, y: 1.75, z: -1.45 }, width: 1.05, contents: 'buddhas-and-elephants-shrine' },
      { id: 'shadow_musicians_right', position: { x: 6.88, y: 2.15, z: -0.55 }, width: 0.85, contents: 'folk-musicians-trio' },
    ],
    folkArtPlates: [
      { id: 'bridal_plate_1', position: { x: 6.91, y: 2.28, z: -1.82 }, accentHex: '#E09E36' },
      { id: 'bridal_plate_2', position: { x: 6.91, y: 2.12, z: -1.62 }, accentHex: '#B7382B' },
      { id: 'bridal_plate_3', position: { x: 6.91, y: 2.28, z: -1.28 }, accentHex: '#1F5E6D' },
      { id: 'bridal_plate_4', position: { x: 6.91, y: 2.12, z: -1.08 }, accentHex: '#E5CA4E' },
    ],
    sideWallSwitchAndDoor: {
      switchPos: { x: 5.95, y: 1.32, z: -5.42 },
      woodenDoorPos: { x: 6.52, y: 1.05, z: -3.72 },
    },
  },
  privateSkinCabin: {
    facialBeds: [
      {
        id: 'facial_bed_west',
        position: { x: -4.25, y: 0, z: -4.92 },
        rotationY: 0,
        baseHex: SALON_INTERIOR_PALETTE.warmHoneyOak,
        mattressHex: SALON_INTERIOR_PALETTE.flutedTeal,
      },
      {
        id: 'facial_bed_east',
        position: { x: -1.75, y: 0, z: -4.92 },
        rotationY: 0,
        baseHex: SALON_INTERIOR_PALETTE.warmHoneyOak,
        mattressHex: SALON_INTERIOR_PALETTE.flutedTeal,
      },
    ],
    rollingTechnicianStools: [
      { id: 'skin_stool_1', position: { x: -4.25, y: 0, z: -4.18 }, upholsteryHex: SALON_INTERIOR_PALETTE.flutedTeal, baseRingHex: SALON_INTERIOR_PALETTE.brandGold },
      { id: 'skin_stool_2', position: { x: -1.75, y: 0, z: -4.18 }, upholsteryHex: SALON_INTERIOR_PALETTE.flutedTeal, baseRingHex: SALON_INTERIOR_PALETTE.brandGold },
    ],
    hydraFacialMachine: {
      position: { x: -5.75, y: 0, z: -4.65 },
      rotationY: Math.PI * 0.5,
      bodyHex: SALON_INTERIOR_PALETTE.hydraDeviceWhite,
      hasProbesAndScreen: true,
    },
    aestheticThreeTierCart: {
      position: { x: -3.0, y: 0, z: -4.92 },
      colorHex: SALON_INTERIOR_PALETTE.hydraDeviceWhite,
    },
    sinkVanityAndMirror: {
      position: { x: -6.58, y: 0, z: -4.65 },
      rotationY: Math.PI * 0.5,
    },
    splitAcUnit: {
      position: { x: -3.0, y: 2.78, z: -5.36 },
      width: 0.96,
      height: 0.3,
      depth: 0.22,
      colorHex: SALON_INTERIOR_PALETTE.splitAcWhite,
    },
    jeannotCabinShelves: [
      { id: 'cabin_shelf_left', position: { x: -4.15, y: 2.28, z: -5.38 }, width: 0.95 },
      { id: 'cabin_shelf_center', position: { x: -3.0, y: 1.98, z: -5.38 }, width: 0.92, hasMiniGanesha: true },
      { id: 'cabin_shelf_right', position: { x: -1.85, y: 2.28, z: -5.38 }, width: 0.95 },
    ],
    cabinCurtains: {
      start: { x: 1.66, y: 0, z: -5.4 },
      end: { x: 1.66, y: 0, z: -3.72 },
      height: 3.48,
      colorHex: SALON_INTERIOR_PALETTE.curtainBeige,
    },
    cabinPlants: [
      { x: -6.45, y: 0, z: -3.85 },
      { x: 1.38, y: 0, z: -3.85 },
    ],
  },
  wallSwitchboards: [
    { id: 'sw_reception_entry', position: { x: -6.92, y: 1.35, z: 4.15 }, rotationY: Math.PI * 0.5, modules: 8 },
    { id: 'sw_lounge_left', position: { x: 6.92, y: 1.05, z: 4.65 }, rotationY: -Math.PI * 0.5, modules: 6 },
    { id: 'sw_lounge_right', position: { x: 6.92, y: 1.05, z: 3.95 }, rotationY: -Math.PI * 0.5, modules: 4 },
    { id: 'sw_styling_1', position: { x: -6.92, y: 1.12, z: -0.2 }, rotationY: Math.PI * 0.5, modules: 4 },
    { id: 'sw_styling_2', position: { x: -6.92, y: 1.12, z: 0.9 }, rotationY: Math.PI * 0.5, modules: 6 },
    { id: 'sw_backwash', position: { x: -6.92, y: 1.12, z: -1.95 }, rotationY: Math.PI * 0.5, modules: 4 },
    { id: 'sw_pedicure', position: { x: -6.92, y: 1.12, z: -3.05 }, rotationY: Math.PI * 0.5, modules: 4 },
    { id: 'sw_bridal_wall', position: { x: 6.92, y: 1.15, z: -1.45 }, rotationY: -Math.PI * 0.5, modules: 4 },
  ],
};

/**
 * Six navigable architectural zones matching Shree Beauty Studio's real Katargam sanctuary.
 */
export const SALON_ZONES: SalonZone[] = [
  {
    id: 'reception',
    label: 'Reception & Concierge',
    shortLabel: 'Reception',
    subtitle: 'Fluted Teal Welcome Desk & Illuminated Shree Emblem',
    description:
      'Step through the frosted glass entrance into our ladies-only Katargam sanctuary: curved fluted petrol-teal desk with crisp white waterfall rim, honey-oak inner console, backlit Shree eyelash emblem, smart TV display, emerald-veined marble rug, brass kalash, and pleated beige curtains.',
    cameraPos: { x: -0.6, y: 1.65, z: 4.85 },
    lookAt: { x: -4.2, y: 1.18, z: 3.45 },
    walkTarget: { x: -1.4, y: 0, z: 4.3 },
    galleryPhotos: [
      '/studio-photos/0U3A2557.webp',
      '/studio-photos/0U3A2570.webp',
      '/studio-photos/0U3A2553.webp',
    ],
    accentColor: '#05424A',
    highlights: [
      'Curved fluted teal desk with honey-oak inner console & backlit Shree eye emblem',
      '100% ladies-only frosted glass vestibule & smart menu wall TV',
      'Instant digital consultation, WhatsApp check-in & bridal scheduling',
    ],
  },
  {
    id: 'hair_styling',
    label: 'Hair & Styling Floor',
    shortLabel: 'Hair Styling',
    subtitle: '3 Perimeter-Lit Arched LED Mirrors & Hydraulic Teal Chairs',
    description:
      'Our sunlit main gallery lines three tall matte-black arched capsule mirrors with full-perimeter glowing white LED rims along marble-veined porcelain walls, paired with high-back and curved hydraulic teal chairs, walnut swivel stool, rolling salon styling trolley, petal-ringed floor plants, and hand-painted folk wall plates.',
    cameraPos: { x: -1.6, y: 1.68, z: 1.55 },
    lookAt: { x: -6.2, y: 1.32, z: -0.25 },
    walkTarget: { x: -2.8, y: 0, z: 0.25 },
    galleryPhotos: [
      '/studio-photos/0U3A2567.webp',
      '/studio-photos/0U3A2568.webp',
      '/studio-photos/0U3A2570.webp',
      '/salon-bg/styling-floor.jpg',
    ],
    accentColor: '#1F5E6D',
    highlights: [
      'Three perimeter-backlit capsule mirrors calibrated for true hair colour accuracy',
      'Rolling styling trolley stocked with blowdryer, straightener, tint bowl & towels',
      'Nanoplastia, Hair Botox, Keratin Smooth & L’Oréal INOA colour artistry',
    ],
  },
  {
    id: 'hair_wash_spa',
    label: 'Hair Spa & Backwash',
    shortLabel: 'Backwash Spa',
    subtitle: 'Quilted Reclining Loungers & Italian Ceramic Basins',
    description:
      'Sink into diamond-quilted petrol-teal reclining hair spa and pedicure thrones featuring recessed chrome armrest controls, glossy black ceramic shampoo bowl with padded neck rest, and Manmade whirlpool foot spa tub right beneath our sealed hair-therapy dispensary.',
    cameraPos: { x: -2.0, y: 1.62, z: -1.2 },
    lookAt: { x: -5.8, y: 1.08, z: -2.55 },
    walkTarget: { x: -3.4, y: 0, z: -2.3 },
    galleryPhotos: [
      '/studio-photos/0U3A2558.webp',
      '/studio-photos/0U3A2560.webp',
      '/studio-photos/0U3A2561.webp',
      '/salon-bg/backwash-station.jpg',
      '/salon-bg/backwash-wide.jpg',
    ],
    accentColor: '#2B6E7D',
    highlights: [
      'Ergonomic quilted teal recliners with cushioned neck support bowls',
      'Restorative Hair Spa, Oil Therapy & Absolut Repair Molecular rituals',
      'Adjacent Manmade whirlpool pedicure spa throne with chrome waterfall spout',
    ],
  },
  {
    id: 'retail_wall',
    label: 'Formulation Boutique',
    shortLabel: 'Product Wall',
    subtitle: 'L’Oréal Professionnel, Selective & Jeannot Dispensary',
    description:
      'Five matte-black floating wall boxes stock 100% authentic salon formulations—including L’Oréal Absolut Repair Molecular, Vitamino Color, Metal DX, Scalp Advanced, INOA, Selective Professional 30/40V developers, Marroca, and Freesia.',
    cameraPos: { x: -2.7, y: 1.75, z: -2.45 },
    lookAt: { x: -6.85, y: 2.22, z: -2.5 },
    walkTarget: { x: -3.7, y: 0, z: -2.5 },
    galleryPhotos: [
      '/studio-photos/0U3A2574.webp',
      '/studio-photos/0U3A2572.webp',
      '/salon-bg/product-wall.jpg',
    ],
    accentColor: '#EABA38',
    highlights: [
      '100% sealed, batch-verified L’Oréal Professionnel & Selective bottles',
      'Zero diluted chemicals—freshly mixed colour & molecular masks at station',
      'Jeannot Ceuticals Barcelona clinical skincare retail tower in reception lounge',
    ],
  },
  {
    id: 'bridal_skin_suite',
    label: 'Bridal & Skin Suite',
    shortLabel: 'Bridal & Skin',
    subtitle: '360° Capsule Mirror, Oak Vanity & Dual-Bed HydraFacial Cabin',
    description:
      'A dual-zone couture sanctuary: an open Bridal & HD Makeup Vanity with 360° freestanding black oval mirror, honey-oak drawers, cultural folk shadow-boxes, and mandala niche—plus our frosted-glass Private Skin Cabin housing twin honey-oak teal facial beds, HydraFacial machine, Split AC, and Jeannot shelves.',
    cameraPos: { x: 0.9, y: 1.68, z: -0.35 },
    lookAt: { x: 4.9, y: 1.32, z: -1.65 },
    walkTarget: { x: 2.3, y: 0, z: -1.45 },
    galleryPhotos: [
      '/studio-photos/0U3A2566.webp',
      '/salon-bg/bridal-suite.jpg',
      '/studio-photos/0U3A2568.webp',
    ],
    accentColor: '#C99A2E',
    highlights: [
      'Double-sided 360° bridal mirror with integrated edge dimmer & dual hydraulic chairs',
      'Warm oak trousseau vanity, folk figurine shadow-boxes & painted Indian wall plates',
      'Frosted-glass Skin Cabin with twin facial beds, HydraFacial unit & Jeannot dispensary',
    ],
  },
  {
    id: 'nail_waiting',
    label: 'Lounge, Nails & Awards',
    shortLabel: 'Lounge & Nails',
    subtitle: '3-Seater Teal Sofa, Velvet Poufs, 25+ Yr Diplomas & Jeannot Tower',
    description:
      'Relax on our plush three-seater petrol-teal sofa and terracotta, mustard, and teal velvet poufs over an emerald-veined marble rug beneath framed beauty diplomas, trophy, and Lord Ganesha shelf beside the illuminated Jeannot Ceuticals Barcelona tower.',
    cameraPos: { x: 2.1, y: 1.65, z: 4.55 },
    lookAt: { x: 6.0, y: 1.25, z: 3.15 },
    walkTarget: { x: 3.5, y: 0, z: 3.55 },
    galleryPhotos: [
      '/studio-photos/0U3A2553.webp',
      '/studio-photos/0U3A2568.webp',
      '/studio-photos/0U3A2560.webp',
    ],
    accentColor: '#05424A',
    highlights: [
      '3-seater teal sofa, 3 colorful velvet pouf ottomans & emerald marble rug',
      '25+ years of verified beauty diplomas, silhouette trophy & Lord Ganesha shelf',
      'Jeannot Ceuticals Barcelona 4-tier skincare tower & indoor waiting bench',
    ],
  },
];

/**
 * Interactive 3D hotspots positioned directly on real furniture stations & displays.
 * All matchedServiceIds correspond verbatim to DEFAULT_DATA.services in lib/store.ts.
 */
export const SALON_SERVICE_HOTSPOTS: SalonServiceHotspot[] = [
  {
    id: 'hs_reception_desk',
    zoneId: 'reception',
    title: 'Reception & Guest Concierge',
    subtitle: 'Curved Fluted Teal Desk · Shade & Skin Consultation',
    badge: 'Welcome Desk',
    position: { x: -3.5, y: 1.38, z: 3.55 },
    matchedServiceIds: ['mus9vywf9clean', 'mthj3pouyzh8b', 'mthj3pou0ktv4'],
    fallbackServices: [
      {
        id: 'mus9vywf9clean',
        name: 'Deep Pore Clean-Up',
        price: 600,
        duration: 30,
        category: 'Skin Care & Facials',
        pricingType: 'skin_type',
        description: 'Steam, blackhead extraction, scrubbing & soothing pack for instant refresh',
      },
      {
        id: 'mthj3pouyzh8b',
        name: 'Eyebrow',
        price: 50,
        duration: 10,
        category: 'Waxing & Threading',
        description: 'Precision threading shaping',
      },
      {
        id: 'mthj3pou0ktv4',
        name: 'Hair Cut & Style',
        price: 350,
        duration: 30,
        category: 'Hair Care & Styling',
        pricingType: 'hair_length',
      },
    ],
    featuredPhoto: '/studio-photos/0U3A2557.webp',
    bookingServiceQuery: 'Hair Cut & Style',
  },
  {
    id: 'hs_styling_chair_1',
    zoneId: 'hair_styling',
    title: 'Master Cut, Botox & Nanoplastia',
    subtitle: 'Station 1 · High-Back Hydraulic Chair & Arched LED Mirror',
    badge: 'Signature Hair',
    position: { x: -5.45, y: 1.48, z: -0.75 },
    matchedServiceIds: [
      'mthj3pou0ktv4',
      'mus85sofjbb5w',
      'mthj3poubotox',
      'mthj3pouc66cv',
      'mus89jykah58p',
    ],
    fallbackServices: [
      {
        id: 'mthj3pou0ktv4',
        name: 'Hair Cut & Style',
        price: 350,
        duration: 30,
        category: 'Hair Care & Styling',
        pricingType: 'hair_length',
      },
      {
        id: 'mthj3pouc66cv',
        name: 'Keratin Smooth Treatment',
        price: 3500,
        duration: 120,
        category: 'Hair Care & Styling',
        description: 'Frizz control & hair smoothing',
      },
      {
        id: 'mthj3poubotox',
        name: 'Hair Botox Treatment',
        price: 4500,
        duration: 150,
        category: 'Hair Care & Styling',
        pricingType: 'hair_length',
        description: 'Deep cellular strand repair, volume reduction, anti-aging amino acid therapy',
      },
      {
        id: 'mus85sofjbb5w',
        name: 'Nanoplastia Hair Treatment',
        price: 5000,
        duration: 240,
        category: 'Hair Care & Styling',
        pricingType: 'hair_length',
      },
      {
        id: 'mus89jykah58p',
        name: 'Protein Treatment',
        price: 4500,
        duration: 120,
        category: 'Hair Care & Styling',
        pricingType: 'hair_length',
      },
    ],
    featuredPhoto: '/studio-photos/0U3A2567.webp',
    bookingServiceQuery: 'Nanoplastia Hair Treatment',
  },
  {
    id: 'hs_styling_chair_2',
    zoneId: 'hair_styling',
    title: 'Global Colour, Root Touchup & Blowout',
    subtitle: 'Station 2 · Curved Teal Hydraulic Chair & Arched Mirror',
    badge: 'Colour & Blow Dry',
    position: { x: -5.45, y: 1.4, z: 0.35 },
    matchedServiceIds: ['mthj3pouniuzd', 'mthj3pouobl3b', 'mus8cxbfuu4hw'],
    fallbackServices: [
      {
        id: 'mthj3pouniuzd',
        name: 'Global Hair Coloring',
        price: 2000,
        duration: 90,
        category: 'Hair Care & Styling',
        pricingType: 'hair_length',
        description: 'Full length global hair color',
      },
      {
        id: 'mthj3pouobl3b',
        name: 'Root Touchup',
        price: 700,
        duration: 45,
        category: 'Hair Care & Styling',
        pricingType: 'hair_length',
        description: "L'Oreal professional root color",
      },
      {
        id: 'mus8cxbfuu4hw',
        name: 'Hair Wash & Blow Dry',
        price: 500,
        duration: 45,
        category: 'Hair Care & Styling',
        pricingType: 'hair_length',
      },
    ],
    featuredPhoto: '/studio-photos/0U3A2568.webp',
    bookingServiceQuery: 'Global Hair Coloring',
  },
  {
    id: 'hs_styling_chair_3',
    zoneId: 'hair_styling',
    title: 'Express Blowout & Precision Brow Bar',
    subtitle: 'Station 3 · Walnut Swivel Stool & Backlit Mirror #3',
    badge: 'Express Styling',
    position: { x: -5.65, y: 1.32, z: 1.45 },
    matchedServiceIds: ['mthj3pouyzh8b', 'mutwqt71nbumv', 'mus8cxbfuu4hw'],
    fallbackServices: [
      {
        id: 'mthj3pouyzh8b',
        name: 'Eyebrow',
        price: 50,
        duration: 10,
        category: 'Waxing & Threading',
        description: 'Precision threading shaping',
      },
      {
        id: 'mutwqt71nbumv',
        name: 'Face Wax',
        price: 500,
        duration: 15,
        category: 'Waxing & Threading',
        pricingType: 'fixed',
      },
      {
        id: 'mus8cxbfuu4hw',
        name: 'Hair Wash & Blow Dry',
        price: 500,
        duration: 45,
        category: 'Hair Care & Styling',
        pricingType: 'hair_length',
      },
    ],
    featuredPhoto: '/studio-photos/0U3A2570.webp',
    bookingServiceQuery: 'Eyebrow',
  },
  {
    id: 'hs_backwash_lounger',
    zoneId: 'hair_wash_spa',
    title: 'Ergonomic Hair Spa & Backwash',
    subtitle: 'Quilted Teal Lounger & Glossy Black Ceramic Shampoo Bowl',
    badge: 'Hair Spa',
    position: { x: -5.65, y: 1.25, z: -1.95 },
    matchedServiceIds: ['mthj3pougzpyx', 'mus880bohjd9s', 'mus8bm5qoifqa', 'mus8cxbfuu4hw'],
    fallbackServices: [
      {
        id: 'mthj3pougzpyx',
        name: 'Hair Spa Treatment',
        price: 700,
        duration: 45,
        category: 'Hair Care & Styling',
        description: 'Deep nourishing hair spa mask',
      },
      {
        id: 'mus880bohjd9s',
        name: 'Oil Therapy',
        price: 500,
        duration: 30,
        category: 'Hair Care & Styling',
        pricingType: 'hair_length',
      },
      {
        id: 'mus8bm5qoifqa',
        name: 'Hair Wash',
        price: 350,
        duration: 15,
        category: 'Hair Care & Styling',
        pricingType: 'hair_length',
      },
      {
        id: 'mus8cxbfuu4hw',
        name: 'Hair Wash & Blow Dry',
        price: 500,
        duration: 45,
        category: 'Hair Care & Styling',
        pricingType: 'hair_length',
      },
    ],
    featuredPhoto: '/studio-photos/0U3A2558.webp',
    bookingServiceQuery: 'Hair Spa Treatment',
  },
  {
    id: 'hs_pedicure_spa_throne',
    zoneId: 'hair_wash_spa',
    title: 'Deluxe Pedicure & Foot Spa Throne',
    subtitle: 'Quilted Recliner & Black Manmade Whirlpool Foot Tub',
    badge: 'Pedicure & Spa',
    position: { x: -5.65, y: 1.25, z: -3.05 },
    matchedServiceIds: ['mutwpvfpgizx2', 'mutwood9jrwkd', 'mthj3pouzgszl'],
    fallbackServices: [
      {
        id: 'mutwpvfpgizx2',
        name: 'Body Spa',
        price: 2000,
        duration: 60,
        category: 'Body Spa & Bleach',
        pricingType: 'starting',
      },
      {
        id: 'mutwood9jrwkd',
        name: 'Body Polishing',
        price: 700,
        duration: 30,
        category: 'Body Spa & Bleach',
        pricingType: 'starting',
      },
      {
        id: 'mthj3pouzgszl',
        name: 'Full Legs Honey Wax',
        price: 500,
        duration: 30,
        category: 'Waxing & Threading',
        pricingType: 'fixed',
        description: 'Smooth legs waxing',
      },
    ],
    featuredPhoto: '/studio-photos/0U3A2560.webp',
    bookingServiceQuery: 'Body Spa',
  },
  {
    id: 'hs_retail_dispensary',
    zoneId: 'retail_wall',
    title: 'L’Oréal & Selective Formulation Wall',
    subtitle: 'Absolut Repair Molecular · Vitamino Color · Metal DX · INOA',
    badge: 'Authentic Brands',
    position: { x: -6.35, y: 2.22, z: -2.5 },
    matchedServiceIds: [
      'mthj3pouc66cv',
      'mus85sofjbb5w',
      'mthj3poubotox',
      'mthj3pouniuzd',
      'mthj3pougzpyx',
    ],
    fallbackServices: [
      {
        id: 'mthj3pouc66cv',
        name: 'Keratin Smooth Treatment',
        price: 3500,
        duration: 120,
        category: 'Hair Care & Styling',
        description: 'Frizz control & hair smoothing',
      },
      {
        id: 'mus85sofjbb5w',
        name: 'Nanoplastia Hair Treatment',
        price: 5000,
        duration: 240,
        category: 'Hair Care & Styling',
        pricingType: 'hair_length',
      },
      {
        id: 'mthj3poubotox',
        name: 'Hair Botox Treatment',
        price: 4500,
        duration: 150,
        category: 'Hair Care & Styling',
        pricingType: 'hair_length',
        description: 'Deep cellular strand repair, volume reduction, anti-aging amino acid therapy',
      },
      {
        id: 'mthj3pouniuzd',
        name: 'Global Hair Coloring',
        price: 2000,
        duration: 90,
        category: 'Hair Care & Styling',
        pricingType: 'hair_length',
        description: 'Full length global hair color',
      },
      {
        id: 'mthj3pougzpyx',
        name: 'Hair Spa Treatment',
        price: 700,
        duration: 45,
        category: 'Hair Care & Styling',
        description: 'Deep nourishing hair spa mask',
      },
    ],
    featuredPhoto: '/studio-photos/0U3A2574.webp',
    bookingServiceQuery: 'Keratin Smooth Treatment',
  },
  {
    id: 'hs_bridal_vanity_mirror',
    zoneId: 'bridal_skin_suite',
    title: 'Couture Bridal & HD Makeup Vanity',
    subtitle: '360° Freestanding Oval Mirror & Honey-Oak Trousseau Counter',
    badge: 'Bridal Suite',
    position: { x: 4.25, y: 1.48, z: -1.45 },
    matchedServiceIds: [
      'mus8o58bejhyu',
      'mus8o58b4sach',
      'mus8o58bdpeve',
      'mus8o58bf9n9a',
    ],
    fallbackServices: [
      {
        id: 'mus8o58bejhyu',
        name: 'HD Party & Occasion Makeup',
        price: 2500,
        duration: 60,
        category: 'Makeup & Bridal',
        pricingType: 'starting',
        description: 'Glamorous HD party makeup with lashes, hair styling & dupatta draping (Starts from)',
      },
      {
        id: 'mus8o58b4sach',
        name: 'Engagement & Sangeet Makeup',
        price: 6500,
        duration: 90,
        category: 'Makeup & Bridal',
        pricingType: 'starting',
        description: 'Airbrush & HD fusion look with premium eyelashes, lenses & jewelry setting',
      },
      {
        id: 'mus8o58bdpeve',
        name: 'Saree & Lehenga Dupatta Draping',
        price: 500,
        duration: 25,
        category: 'Makeup & Bridal',
        pricingType: 'fixed',
        description: 'Flawless pleating, Gujarati/Can-Can style draping & jewelry placement',
      },
      {
        id: 'mus8o58bf9n9a',
        name: 'Bridal Designer Hairstyle & Flowers',
        price: 1800,
        duration: 45,
        category: 'Makeup & Bridal',
        pricingType: 'starting',
        description: 'Traditional Gujarati bridal bun, romantic messy curls, real flower setting & accessories pinning',
      },
    ],
    featuredPhoto: '/studio-photos/0U3A2566.webp',
    bookingServiceQuery: 'Engagement & Sangeet Makeup',
  },
  {
    id: 'hs_skin_facial_cabin',
    zoneId: 'bridal_skin_suite',
    title: 'Private Skin, Hydra-Facial & Waxing Cabin',
    subtitle: 'Twin Teal & Oak Facial Beds · HydraFacial Unit · Jeannot Shelves',
    badge: 'Private Skin Suite',
    position: { x: -3.0, y: 1.25, z: -4.65 },
    matchedServiceIds: [
      'mus9xrqmzbxp6',
      'muts2zulzdjns',
      'mutrz78m3et77',
      'muts1bvxu00za',
      'muts46518k5c8',
      'mutrtcvijss5e',
      'mus9vywf9detan',
      'mus9vywf9tprm',
      'mus9vywf9clean',
      'mthj3pougqclr',
      'mthj3pou3irar',
    ],
    fallbackServices: [
      {
        id: 'mus9xrqmzbxp6',
        name: 'Hydra Boost Facial',
        price: 1200,
        duration: 45,
        category: 'Skin Care & Facials',
        pricingType: 'skin_type',
      },
      {
        id: 'muts2zulzdjns',
        name: 'Instant Glow Facial',
        price: 3000,
        duration: 60,
        category: 'Skin Care & Facials',
        pricingType: 'skin_type',
      },
      {
        id: 'mutrz78m3et77',
        name: 'Brilliance Pigmentation Facial',
        price: 2000,
        duration: 60,
        category: 'Skin Care & Facials',
        pricingType: 'skin_type',
      },
      {
        id: 'muts1bvxu00za',
        name: 'City Shield Detox Facial',
        price: 2500,
        duration: 60,
        category: 'Skin Care & Facials',
        pricingType: 'skin_type',
      },
      {
        id: 'muts46518k5c8',
        name: 'Shine Control Acne Facial',
        price: 3000,
        duration: 60,
        category: 'Skin Care & Facials',
        pricingType: 'skin_type',
      },
      {
        id: 'mutrtcvijss5e',
        name: 'Infinite Youth Facial',
        price: 1500,
        duration: 45,
        category: 'Skin Care & Facials',
        pricingType: 'skin_type',
      },
      {
        id: 'mus9vywf9detan',
        name: 'Sara Tan-Clear Fruit Facial',
        price: 1500,
        duration: 45,
        category: 'Skin Care & Facials',
        pricingType: 'skin_type',
        description: 'Natural AHA fruit enzyme facial for instant de-tanning and hydration',
      },
      {
        id: 'mus9vywf9tprm',
        name: 'Face Wax & Deep Clean',
        price: 700,
        duration: 30,
        category: 'Skin Care & Facials',
        pricingType: 'skin_type',
        description: 'Face Wax Brazilian & Deep Clean',
      },
      {
        id: 'mus9vywf9clean',
        name: 'Deep Pore Clean-Up',
        price: 600,
        duration: 30,
        category: 'Skin Care & Facials',
        pricingType: 'skin_type',
      },
      {
        id: 'mthj3pougqclr',
        name: 'Full Arms + Underarms Rica Wax',
        price: 650,
        duration: 30,
        category: 'Waxing & Threading',
        description: 'Rica peel-off wax for sensitive skin',
      },
      {
        id: 'mthj3pou3irar',
        name: 'Full Body Waxing Package',
        price: 1500,
        duration: 45,
        category: 'Waxing & Threading',
        pricingType: 'fixed',
        description: 'Full body smooth waxing',
      },
    ],
    featuredPhoto: '/salon-bg/bridal-suite.jpg',
    bookingServiceQuery: 'Hydra Boost Facial',
  },
  {
    id: 'hs_awards_jeannot_tower',
    zoneId: 'nail_waiting',
    title: 'Jeannot Ceuticals & Consultation Lounge',
    subtitle: 'Barcelona Skincare Tower · 3-Seater Sofa & Velvet Poufs',
    badge: 'Jeannot Boutique',
    position: { x: 5.8, y: 1.55, z: 2.55 },
    matchedServiceIds: [
      'mus9xrqmzbxp6',
      'muts2zulzdjns',
      'mutrz78m3et77',
      'muts46518k5c8',
      'mutwl9smqk11v',
      'mutwkla6jhjv4',
      'mutwitdb3v1i6',
    ],
    fallbackServices: [
      {
        id: 'mus9xrqmzbxp6',
        name: 'Hydra Boost Facial',
        price: 1200,
        duration: 45,
        category: 'Skin Care & Facials',
        pricingType: 'skin_type',
      },
      {
        id: 'muts2zulzdjns',
        name: 'Instant Glow Facial',
        price: 3000,
        duration: 60,
        category: 'Skin Care & Facials',
        pricingType: 'skin_type',
      },
      {
        id: 'mutrz78m3et77',
        name: 'Brilliance Pigmentation Facial',
        price: 2000,
        duration: 60,
        category: 'Skin Care & Facials',
        pricingType: 'skin_type',
      },
      {
        id: 'muts46518k5c8',
        name: 'Shine Control Acne Facial',
        price: 3000,
        duration: 60,
        category: 'Skin Care & Facials',
        pricingType: 'skin_type',
      },
      {
        id: 'mutwl9smqk11v',
        name: 'Underarms Wax',
        price: 100,
        duration: 15,
        category: 'Waxing & Threading',
        pricingType: 'fixed',
      },
      {
        id: 'mutwkla6jhjv4',
        name: 'Full Arms  Wax',
        price: 250,
        duration: 15,
        category: 'Waxing & Threading',
        pricingType: 'fixed',
      },
      {
        id: 'mutwitdb3v1i6',
        name: 'Half Legs Honey Wax',
        price: 250,
        duration: 15,
        category: 'Waxing & Threading',
        pricingType: 'fixed',
      },
    ],
    featuredPhoto: '/studio-photos/0U3A2553.webp',
    bookingServiceQuery: 'Instant Glow Facial',
  },
];

/**
 * 3D staff avatars stationed at their real work areas, all wearing the signature
 * Black Collared Polo T-Shirt with the Shree Beauty Studio logo on left chest and upper back.
 */
export const SALON_EMPLOYEES_3D: SalonEmployee3D[] = [
  {
    id: 'emp_reception_host',
    name: 'Kajal',
    role: 'Studio Concierge & Receptionist',
    stationId: 'hs_reception_desk',
    zoneId: 'reception',
    position: { x: -4.65, y: 0, z: 3.55 },
    rotationY: Math.PI / 2,
    pose: 'reception',
    uniform: 'black-polo-logo',
    hairStyle: 'sleek-bun',
    skinTone: '#D49E7A',
    hairColor: '#191412',
    greetingLine:
      'Welcome to Shree Beauty Studio! Let us match you with the ideal skin, hair, or bridal specialist today.',
    specialties: ['Check-in & Consultation', 'WhatsApp Booking', 'Jeannot Homecare'],
  },
  {
    id: 'emp_bhavna_styling',
    staffId: 'staff_bhavna',
    name: 'Bhavna',
    role: 'Senior Beautician & Hair Stylist',
    stationId: 'hs_styling_chair_1',
    zoneId: 'hair_styling',
    position: { x: -4.45, y: 0, z: -0.95 },
    rotationY: -Math.PI / 2,
    pose: 'styling',
    uniform: 'black-polo-logo',
    hairStyle: 'high-ponytail',
    skinTone: '#CA936E',
    hairColor: '#16110F',
    greetingLine:
      'Hello! Whether you want frizz-free Nanoplastia, Hair Botox, or a precision cut under our true-colour LED mirrors, I am ready.',
    specialties: ['Hair Care & Styling', 'Waxing & Threading', 'Hands, Feet & Nails'],
  },
  {
    id: 'emp_backwash_specialist',
    name: 'Roshni',
    role: 'Hair Spa & Keratin Therapist',
    stationId: 'hs_backwash_lounger',
    zoneId: 'hair_wash_spa',
    position: { x: -4.85, y: 0, z: -2.45 },
    rotationY: -Math.PI * 0.65,
    pose: 'backwash',
    uniform: 'black-polo-logo',
    hairStyle: 'low-bun',
    skinTone: '#D9A582',
    hairColor: '#1C1613',
    greetingLine:
      'Sit back in our quilted backwash recliner for a relaxing acupressure scalp massage and L’Oréal Absolut Repair therapy.',
    specialties: ['Hair Spa Treatment', 'Oil Therapy', 'Absolut Repair Molecular'],
  },
  {
    id: 'emp_amita_bridal',
    staffId: 'staff_amita',
    name: 'Amita',
    role: 'Owner & Master Bridal Artist',
    stationId: 'hs_bridal_vanity_mirror',
    zoneId: 'bridal_skin_suite',
    position: { x: 5.55, y: 0, z: -0.55 },
    rotationY: -Math.PI * 0.72,
    pose: 'bridal',
    uniform: 'black-polo-logo',
    hairStyle: 'shoulder-waves',
    skinTone: '#CF9974',
    hairColor: '#181311',
    greetingLine:
      'Namaste! With 25+ years of artistry in Surat, I craft sweat-proof HD & Airbrush bridal looks in our private couture suite.',
    specialties: ['Bridal & HD Makeup', 'Skin Care & Facials', 'Gujarati Saree Draping'],
  },
  {
    id: 'emp_boutique_advisor',
    name: 'Meera',
    role: 'Skin & Formulation Consultant',
    stationId: 'hs_awards_jeannot_tower',
    zoneId: 'nail_waiting',
    position: { x: 4.95, y: 0, z: 2.65 },
    rotationY: -Math.PI * 0.45,
    pose: 'consulting',
    uniform: 'black-polo-logo',
    hairStyle: 'side-part-lob',
    skinTone: '#D6A17E',
    hairColor: '#1B1513',
    greetingLine:
      'Explore our sealed Jeannot Ceuticals Barcelona skincare and L’Oréal Professionnel dispensary—zero diluted formulas, ever.',
    specialties: ['Skin Diagnostics', 'Jeannot Ceuticals', 'L’Oréal Formulation Advice'],
  },
];

/**
 * Framed wall gallery panels inside the 3D scene displaying authentic studio photos.
 */
export const SALON_PHOTO_GALLERY_PANELS: SalonPhotoGalleryPanel[] = [
  {
    id: 'gallery_reception_showcase',
    title: 'Welcome Lounge & Jeannot Tower',
    photoPath: '/studio-photos/0U3A2553.webp',
    position: { x: -2.2, y: 1.85, z: 5.4 },
    rotationY: Math.PI,
    width: 1.25,
    height: 0.84,
    zoneId: 'reception',
  },
  {
    id: 'gallery_styling_showcase',
    title: 'Hair & Styling Sanctuary',
    photoPath: '/studio-photos/0U3A2567.webp',
    position: { x: -6.89, y: 2.68, z: -0.2 },
    rotationY: Math.PI / 2,
    width: 1.15,
    height: 0.78,
    zoneId: 'hair_styling',
  },
  {
    id: 'gallery_backwash_showcase',
    title: 'Backwash & Pedicure Spa',
    photoPath: '/studio-photos/0U3A2560.webp',
    position: { x: -6.89, y: 2.68, z: -4.2 },
    rotationY: Math.PI / 2,
    width: 1.15,
    height: 0.78,
    zoneId: 'hair_wash_spa',
  },
  {
    id: 'gallery_bridal_showcase',
    title: 'Couture Bridal Suite',
    photoPath: '/studio-photos/0U3A2566.webp',
    position: { x: 6.89, y: 2.55, z: -3.95 },
    rotationY: -Math.PI / 2,
    width: 1.25,
    height: 0.84,
    zoneId: 'bridal_skin_suite',
  },
  {
    id: 'gallery_products_showcase',
    title: '100% Authentic Formulations',
    photoPath: '/studio-photos/0U3A2574.webp',
    position: { x: 2.5, y: 1.95, z: -5.4 },
    rotationY: 0,
    width: 1.25,
    height: 0.84,
    zoneId: 'retail_wall',
  },
];

export function getZoneById(zoneId: SalonZoneId): SalonZone {
  return SALON_ZONES.find((z) => z.id === zoneId) ?? SALON_ZONES[0];
}

export function getHotspotsForZone(zoneId: SalonZoneId): SalonServiceHotspot[] {
  return SALON_SERVICE_HOTSPOTS.filter((h) => h.zoneId === zoneId);
}

export function getHotspotById(hotspotId: string): SalonServiceHotspot | undefined {
  return SALON_SERVICE_HOTSPOTS.find((h) => h.id === hotspotId);
}

export function getEmployeesForZone(zoneId: SalonZoneId): SalonEmployee3D[] {
  return SALON_EMPLOYEES_3D.filter((e) => e.zoneId === zoneId);
}
