import { HairStyle } from '../types/game';

export interface MicroHairPlacement {
  x: number;
  y: number;
  z: number;
  rx: number;
  ry: number;
  rz: number;
  sx: number;
  sy: number;
  sz: number;
  flexScale: number;
  phaseOffset: number;
  radialAngleY: number;
  tint: number;
}

export interface ScalpSampleOptions {
  outwardOffset?: number;
  upOffset?: number;
}

export const VALID_HAIR_STYLES: readonly HairStyle[] = [
  'buzz_fade',
  'burst_fade',
  'two_block_mullet',
  'two_block_comma',
  'wolf_cut',
  'curly_two_block',
  'spiky_crop',
  'bald',
] as const;

const LEGACY_HAIR_MAP: Record<string, HairStyle> = {
  buzz_fade: 'buzz_fade',
  burst_fade: 'burst_fade',
  two_block_mullet: 'two_block_mullet',
  two_block_comma: 'two_block_comma',
  wolf_cut: 'wolf_cut',
  curly_two_block: 'curly_two_block',
  spiky_crop: 'spiky_crop',
  bald: 'bald',
  // Legacy styles remapped onto the 7 photo cuts + bald
  buzz: 'buzz_fade',
  flattop: 'buzz_fade',
  fade: 'burst_fade',
  faux_hawk: 'burst_fade',
  mohawk: 'burst_fade',
  mullet: 'two_block_mullet',
  side_part: 'two_block_comma',
  slick: 'two_block_comma',
  undercut: 'two_block_comma',
  pompadour: 'two_block_comma',
  man_bun: 'two_block_comma',
  shaggy: 'wolf_cut',
  long_wavy: 'wolf_cut',
  curly_top: 'curly_two_block',
  afro: 'curly_two_block',
  high_top: 'curly_two_block',
  dreadlocks: 'curly_two_block',
  spiky: 'spiky_crop',
  cornrows: 'spiky_crop',
};

/**
 * Normalizes any persisted or external HairStyle identifier onto one of the 7 photo hairstyles or bald.
 */
export function normalizeHairStyle(raw: unknown): HairStyle {
  if (typeof raw === 'string' && raw in LEGACY_HAIR_MAP) {
    return LEGACY_HAIR_MAP[raw];
  }
  return 'two_block_comma';
}

/**
 * Deterministic PRNG in [0, 1) seeded by integer index + style salt so every character's
 * micro-hair strand placement is identical across reloads, replays, and thumbnails.
 */
function seededHash(index: number, salt: number): number {
  let n = Math.imul(index + 1, 374761393) ^ Math.imul(salt + 17, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

/**
 * Evaluates a point in `hairPivot` unscaled local coordinates that matches
 * `buildSculptedHairCapGeometry`'s exact skull contour (including occipital curve).
 */
export function sampleScalpPoint(
  angle: number,
  vNorm: number,
  opts: ScalpSampleOptions = {},
): { x: number; y: number; z: number } {
  const { outwardOffset = 0.005, upOffset = 0.004 } = opts;
  const v = clamp(vNorm, 0.14, 0.995);
  const t = Math.sin(v * Math.PI);
  const sinA = Math.sin(angle);
  const cosA = Math.cos(angle);

  const rx = 0.084 * Math.pow(Math.max(0, t), 0.5);
  const rz = 0.102 * Math.pow(Math.max(0, t), 0.5);

  let hx = sinA * rx;
  let hz = cosA * rz;
  let hy = v * 0.238;

  if (cosA <= 0) {
    hz -= Math.pow(-cosA, 1.5) * t * 0.013;
  }

  const radialThick = outwardOffset * (0.48 + 0.52 * t);
  hx += sinA * radialThick;
  hz += cosA * radialThick;

  const upBlend = Math.pow(Math.max(0, (v - 0.46) / 0.54), 0.72);
  hy += upOffset * upBlend;

  return {
    x: hx,
    y: hy - 0.164,
    z: hz + 0.004,
  };
}

/**
 * Computes minimum horizontal skull radius check used in tests/placement validation
 * to ensure no strand root sits deep inside the cranium.
 */
export function computeCraniumRadiusAt(angle: number, vNorm: number): number {
  const v = clamp(vNorm, 0.1, 0.999);
  const t = Math.sin(v * Math.PI);
  const sinA = Math.sin(angle);
  const cosA = Math.cos(angle);
  const rx = 0.084 * Math.pow(Math.max(0, t), 0.5);
  const rz = 0.102 * Math.pow(Math.max(0, t), 0.5);
  const hx = sinA * rx;
  let hz = cosA * rz;
  if (cosA <= 0) {
    hz -= Math.pow(-cosA, 1.5) * t * 0.013;
  }
  return Math.hypot(hx, hz + 0.004);
}

const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

export function isCurlyMicroHairStyle(hairStyle: HairStyle): boolean {
  return normalizeHairStyle(hairStyle) === 'curly_two_block';
}

/**
 * Generates ~1,000–1,800 ultra-tiny, individually oriented 3D micro-hair strand placements
 * matched to each of the 7 photo hairstyles plus bald.
 */
export function generateMicroHairPlacements(rawStyle: HairStyle): MicroHairPlacement[] {
  const hairStyle = normalizeHairStyle(rawStyle);
  if (hairStyle === 'bald') {
    return [];
  }

  const out: MicroHairPlacement[] = [];

  const pushStrand = (
    angle: number,
    vNorm: number,
    outwardOffset: number,
    upOffset: number,
    rx: number,
    ry: number,
    rz: number,
    sx: number,
    sy: number,
    sz: number,
    flexScale: number,
    idx: number,
    salt: number,
  ) => {
    const p = sampleScalpPoint(angle, vNorm, { outwardOffset, upOffset });
    const h1 = seededHash(idx, salt + 101);
    const h2 = seededHash(idx, salt + 307);
    out.push({
      x: p.x,
      y: p.y,
      z: p.z,
      rx,
      ry,
      rz,
      sx,
      sy,
      sz,
      flexScale,
      phaseOffset: h1 * Math.PI * 2,
      radialAngleY: ry,
      tint: 0.78 + h2 * 0.22,
    });
  };

  const fillZone = (
    count: number,
    salt: number,
    fn: (i: number, u: number, angle: number, hA: number, hB: number, hC: number) => void,
  ) => {
    for (let i = 0; i < count; i++) {
      const u = (i + 0.5) / count;
      const hA = seededHash(i, salt + 11);
      const hB = seededHash(i, salt + 29);
      const hC = seededHash(i, salt + 53);
      const rawAngle = (i * GOLDEN_ANGLE + hA * 0.35) % (Math.PI * 2);
      const angle = rawAngle > Math.PI ? rawAngle - Math.PI * 2 : rawAngle;
      fn(i, u, angle, hA, hB, hC);
    }
  };

  switch (hairStyle) {
    case 'buzz_fade': {
      // High crisp skin-fade sides/nape + dense ultra-short cropped crown bristles (IMG_db1b5d13)
      fillZone(320, 3, (i, u, angle, hA, hB) => {
        const cosA = Math.cos(angle);
        if (cosA > 0.72) return;
        const vMin = cosA >= 0 ? lerp(0.685, 0.59, 1 - cosA) : lerp(0.59, 0.42, -cosA);
        const vMax = cosA >= 0 ? lerp(0.715, 0.67, 1 - cosA) : lerp(0.67, 0.56, -cosA);
        const vNorm = lerp(vMin, vMax, u);
        pushStrand(
          angle,
          vNorm,
          0.0032,
          0.0022,
          -1.05 - hA * 0.3,
          angle + (hB - 0.5) * 0.2,
          0,
          0.56 + hA * 0.16,
          0.17 + hB * 0.06,
          0.6,
          0.14,
          i,
          3,
        );
      });

      fillZone(980, 7, (i, u, angle, hA, hB, hC) => {
        const cosA = Math.cos(angle);
        const vMin = cosA >= 0 ? lerp(0.69, 0.645, 1 - cosA) : lerp(0.645, 0.5, -cosA);
        const vNorm = lerp(vMin, 0.996, Math.pow(u, 0.76));
        const isFront = cosA > 0.4 && vNorm < 0.76;
        const pitch = isFront ? lerp(-0.55, -0.95, hC) : lerp(-1.22, -1.56, hC);
        pushStrand(
          angle,
          vNorm,
          0.0044,
          0.0036,
          pitch,
          angle * 0.45 + (hA - 0.5) * 0.24,
          (hB - 0.5) * 0.18,
          0.58 + hA * 0.18,
          0.22 + hB * 0.08,
          0.62,
          0.22,
          i,
          7,
        );
      });
      break;
    }

    case 'burst_fade': {
      // Semicircular burst skin-fade around both ears + tousled textured crown + V-tapered longer nape (IMG_07719dfd)
      fillZone(240, 13, (i, u, angle, hA, hB) => {
        const cosA = Math.cos(angle);
        const absSin = Math.abs(Math.sin(angle));
        if (cosA > 0.65) return;
        const vMin = cosA >= 0 ? lerp(0.68, 0.64, 1 - cosA) : lerp(0.64, 0.36, -cosA);
        const vMax = cosA >= 0 ? lerp(0.71, 0.69, 1 - cosA) : lerp(0.69, 0.55, -cosA);
        const vNorm = lerp(vMin, vMax, u);
        // Carve clean semicircular bald burst arc centered over ear (absSin ~ 0.96, cosA ~ -0.1, v ~ 0.56)
        const earArcDist = Math.hypot((absSin - 0.92) * 1.15, (vNorm - 0.55) * 3.1);
        if (earArcDist < 0.52) return;
        pushStrand(
          angle,
          vNorm,
          0.0036,
          0.0024,
          -0.88 - hA * 0.32,
          angle + (hB - 0.5) * 0.2,
          0,
          0.6 + hA * 0.18,
          0.24 + hB * 0.1,
          0.66,
          0.25,
          i,
          13,
        );
      });

      // Tousled textured spiky-crown top + V-tapered longer back
      fillZone(980, 17, (i, u, angle, hA, hB, hC) => {
        const cosA = Math.cos(angle);
        const absSin = Math.abs(Math.sin(angle));
        const backCenter = cosA < -0.45 ? Math.max(0, 1 - absSin * 1.45) : 0;
        const vMin =
          cosA >= 0
            ? lerp(0.68, 0.675, 1 - cosA)
            : lerp(0.675, lerp(0.56, 0.25, backCenter), -cosA);
        const vNorm = lerp(vMin, 0.998, Math.pow(u, 0.72));
        const isFront = cosA > 0.35 && vNorm < 0.78;
        const isBackTail = cosA < -0.45 && vNorm < 0.64;
        const pitch = isFront
          ? lerp(-0.18, -0.46, hC)
          : isBackTail
            ? lerp(-0.14, -0.32, hC)
            : lerp(-0.68, -1.24, hC);
        const ry = isBackTail
          ? angle + (hA - 0.5) * 0.24
          : angle * 0.68 + (hA - 0.5) * 0.44;
        pushStrand(
          angle,
          vNorm,
          0.0072,
          0.0068,
          pitch,
          ry,
          (hB - 0.5) * 0.28,
          0.64 + hA * 0.22,
          (isBackTail ? 0.86 : 0.68) + hB * 0.28,
          0.8,
          isBackTail ? 1.15 : 0.96,
          i,
          17,
        );
      });
      break;
    }

    case 'two_block_mullet': {
      // Shaved/tapered sideburns above ears + soft layered front bangs + feathered neck-length mullet nape (IMG_adcc15a0)
      fillZone(180, 23, (i, u, angle, hA, hB) => {
        const cosA = Math.cos(angle);
        const absSin = Math.abs(Math.sin(angle));
        // Short clean undercut strip strictly over ears/temples
        if (absSin < 0.66 || cosA < -0.42) return;
        const vNorm = lerp(0.54, 0.635, u);
        pushStrand(
          angle,
          vNorm,
          0.0032,
          0.002,
          -1.02 - hA * 0.28,
          angle,
          0,
          0.58 + hA * 0.16,
          0.18 + hB * 0.06,
          0.62,
          0.16,
          i,
          23,
        );
      });

      // Textured crown & soft layered front fringe
      fillZone(660, 29, (i, u, angle, hA, hB, hC) => {
        const cosA = Math.cos(angle);
        const vMin = cosA >= 0 ? lerp(0.66, 0.655, 1 - cosA) : lerp(0.655, 0.5, -cosA);
        const vNorm = lerp(vMin, 0.998, Math.pow(u, 0.72));
        const isFront = cosA > 0.28 && vNorm < 0.78;
        const pitch = isFront
          ? lerp(-0.1, -0.28, hB)
          : vNorm > 0.88
            ? lerp(-0.92, -1.34, hB)
            : lerp(-0.42, -1.04, hB);
        const ry = isFront ? angle * 0.78 + (hA - 0.5) * 0.28 : Math.PI + Math.sin(angle) * 0.45;
        pushStrand(
          angle,
          vNorm,
          0.008,
          0.0074,
          pitch,
          ry,
          (hC - 0.5) * 0.3,
          0.64 + hA * 0.24,
          (isFront ? 0.9 : 0.84) + hB * 0.32,
          0.84,
          1.12,
          i,
          29,
        );
      });

      // Feathered longer back & neck-length mullet nape layers
      for (let i = 0; i < 640; i++) {
        const hA = seededHash(i, 31);
        const hB = seededHash(i, 37);
        const hC = seededHash(i, 41);
        const tier = i % 3;
        const off = lerp(-1.38, 1.38, (i + hA * 0.85) / 640);
        const angle = Math.PI + off;
        const vNorm =
          tier === 0 ? lerp(0.46, 0.66, hB) : tier === 1 ? lerp(0.29, 0.48, hB) : lerp(0.18, 0.31, hB);
        pushStrand(
          angle,
          vNorm,
          tier === 2 ? 0.0102 : 0.0088,
          0.0044,
          tier === 0 ? lerp(-0.15, -0.32, hC) : lerp(-0.08, -0.24, hC),
          angle + (hA - 0.5) * 0.2,
          (hC - 0.5) * 0.24,
          0.64 + hA * 0.22,
          1.34 + tier * 0.22 + hB * 0.34,
          0.86,
          1.45 + tier * 0.14,
          i,
          31,
        );
      }
      break;
    }

    case 'two_block_comma': {
      // Tapered sides & neat tapered nape + parted comma curtain bangs (IMG_638ae7b5 / IMG_171cbcb9 / IMG_59497663)
      fillZone(300, 47, (i, u, angle, hA, hB) => {
        const cosA = Math.cos(angle);
        if (cosA > 0.62) return;
        const vMin = cosA >= 0 ? lerp(0.67, 0.56, 1 - cosA) : lerp(0.56, 0.33, -cosA);
        const vMax = cosA >= 0 ? lerp(0.71, 0.65, 1 - cosA) : lerp(0.65, 0.5, -cosA);
        const vNorm = lerp(vMin, vMax, u);
        pushStrand(
          angle,
          vNorm,
          0.004,
          0.0024,
          -0.9 - hA * 0.32,
          angle + (hB - 0.5) * 0.2,
          0,
          0.6 + hA * 0.18,
          0.26 + hB * 0.1,
          0.68,
          0.25,
          i,
          47,
        );
      });

      // Voluminous crown & smooth back occipital sweep
      fillZone(720, 53, (i, u, angle, hA, hB, hC) => {
        const cosA = Math.cos(angle);
        const vMin = cosA >= 0 ? lerp(0.665, 0.63, 1 - cosA) : lerp(0.63, 0.44, -cosA);
        const vNorm = lerp(vMin, 0.998, Math.pow(u, 0.72));
        const sinA = Math.sin(angle);
        const ry =
          cosA > 0.18
            ? sinA * 0.65 + (sinA >= 0 ? 0.28 : -0.28)
            : Math.PI + sinA * 0.4 + (hA - 0.5) * 0.24;
        const pitch =
          cosA > 0.2
            ? lerp(-0.22, -0.58, hB)
            : vNorm > 0.86
              ? lerp(-0.98, -1.4, hB)
              : lerp(-0.46, -1.1, hB);
        pushStrand(
          angle,
          vNorm,
          0.0082,
          0.008,
          pitch,
          ry,
          (hC - 0.5) * 0.24,
          0.65 + hA * 0.22,
          0.92 + hB * 0.34,
          0.84,
          1.12,
          i,
          53,
        );
      });

      // Signature comma/curtain forehead sweep framing eyes smoothly
      for (let i = 0; i < 320; i++) {
        const hA = seededHash(i, 61);
        const hB = seededHash(i, 67);
        const hC = seededHash(i, 71);
        const sideSign = i % 2 === 0 ? -1 : 1;
        const angle = sideSign * lerp(0.06, 0.88, hA);
        const vNorm = lerp(0.645, 0.77, hB);
        // Comma bangs curve gracefully back inward near eyebrow tip
        const commaCurve = sideSign * lerp(-0.18, 0.28, hC);
        pushStrand(
          angle,
          vNorm,
          0.0084,
          0.0052,
          lerp(-0.08, -0.24, hB),
          angle * 0.85 + commaCurve,
          sideSign * 0.2,
          0.62 + hA * 0.2,
          1.02 + hC * 0.34,
          0.84,
          1.26,
          i,
          61,
        );
      }
      break;
    }

    case 'wolf_cut': {
      // Airy layered crown + wispy brow-skimming side curtains + long feathered nape layers (IMG_8c14c456)
      fillZone(640, 73, (i, u, angle, hA, hB, hC) => {
        const vNorm = lerp(0.66, 0.999, Math.pow(u, 0.72));
        const cosA = Math.cos(angle);
        const ry =
          cosA > 0.32
            ? angle * 0.84 + (hA - 0.5) * 0.34
            : Math.PI + Math.sin(angle) * 0.52 + (hA - 0.5) * 0.32;
        const pitch =
          cosA > 0.32
            ? lerp(-0.16, -0.56, hB)
            : vNorm > 0.88
              ? lerp(-0.92, -1.35, hB)
              : lerp(-0.42, -1.14, hB);
        pushStrand(
          angle,
          vNorm,
          0.0086,
          0.008,
          pitch,
          ry,
          (hC - 0.5) * 0.34,
          0.66 + hA * 0.24,
          0.98 + hB * 0.4,
          0.86,
          1.14,
          i,
          73,
        );
      });

      for (let i = 0; i < 380; i++) {
        const hA = seededHash(i, 79);
        const hB = seededHash(i, 83);
        const hC = seededHash(i, 89);
        const sideSign = i % 2 === 0 ? -1 : 1;
        const isTemple = i >= 240;
        const angle = isTemple ? sideSign * lerp(0.74, 1.36, hA) : sideSign * lerp(0.02, 0.78, hA);
        const vNorm = isTemple ? lerp(0.53, 0.67, hB) : lerp(0.64, 0.75, hB);
        pushStrand(
          angle,
          vNorm,
          0.0082,
          0.0046,
          lerp(-0.06, -0.22, hB),
          angle * 0.88 + (hA - 0.5) * 0.18,
          sideSign * lerp(0.12, 0.34, hC),
          0.62 + hA * 0.22,
          (isTemple ? 1.26 : 1.04) + hC * 0.38,
          0.84,
          1.32,
          i,
          79,
        );
      }

      for (let i = 0; i < 760; i++) {
        const hA = seededHash(i, 97);
        const hB = seededHash(i, 101);
        const hC = seededHash(i, 103);
        const tier = i % 3;
        const off = lerp(-1.56, 1.56, (i + hA * 0.85) / 760);
        const angle = Math.PI + off;
        const vNorm =
          tier === 0 ? lerp(0.46, 0.66, hB) : tier === 1 ? lerp(0.28, 0.48, hB) : lerp(0.17, 0.31, hB);
        pushStrand(
          angle,
          vNorm,
          tier === 2 ? 0.0108 : 0.0092,
          0.0048,
          tier === 0 ? lerp(-0.14, -0.3, hC) : lerp(-0.08, -0.24, hC),
          angle + (hA - 0.5) * 0.2,
          (hC - 0.5) * 0.24,
          0.64 + hA * 0.24,
          1.55 + tier * 0.24 + hB * 0.4,
          0.88,
          1.5 + tier * 0.15,
          i,
          97,
        );
      }
      break;
    }

    case 'curly_two_block': {
      // Tapered undercut temple/nape fade + lush coiled/wavy curls across crown & forehead fringe (IMG_940f4610)
      fillZone(300, 107, (i, u, angle, hA, hB) => {
        const cosA = Math.cos(angle);
        if (cosA > 0.62) return;
        const vMin = cosA >= 0 ? lerp(0.67, 0.56, 1 - cosA) : lerp(0.56, 0.34, -cosA);
        const vMax = cosA >= 0 ? lerp(0.7, 0.635, 1 - cosA) : lerp(0.635, 0.47, -cosA);
        const vNorm = lerp(vMin, vMax, u);
        pushStrand(
          angle,
          vNorm,
          0.0036,
          0.0024,
          -0.92 - hA * 0.32,
          angle + (hB - 0.5) * 0.22,
          (hA - 0.5) * 0.18,
          0.6 + hA * 0.18,
          0.22 + hB * 0.08,
          0.68,
          0.22,
          i,
          107,
        );
      });

      fillZone(1420, 113, (i, u, angle, hA, hB, hC) => {
        const cosA = Math.cos(angle);
        const vMin = cosA >= 0 ? lerp(0.655, 0.625, 1 - cosA) : lerp(0.625, 0.44, -cosA);
        const vNorm = lerp(vMin, 0.999, Math.pow(u, 0.72));
        const isFringe = cosA > 0.32 && vNorm < 0.78;
        const isApex = vNorm > 0.87;
        const isBack = cosA < -0.22 && vNorm < 0.68;
        const pitch = isFringe
          ? lerp(-0.08, -0.3, hB)
          : isBack
            ? lerp(-0.14, -0.38, hB)
            : isApex
              ? lerp(-0.92, -1.36, hB)
              : lerp(-0.48, -1.06, hB);
        const clusterAngle = Math.round(angle * 7) / 7;
        const ry = isApex
          ? angle + 1.15 + (hA - 0.5) * 0.95
          : lerp(angle, clusterAngle, 0.48) + (hA - 0.5) * 0.8;
        pushStrand(
          angle,
          vNorm,
          isApex ? 0.0094 : 0.0084,
          isApex ? 0.0088 : 0.0078,
          pitch,
          ry,
          (hC - 0.5) * 0.85,
          0.66 + hA * 0.26,
          (isFringe || isBack ? 0.84 : isApex ? 0.92 : 0.78) + hB * 0.34,
          0.88 + hC * 0.22,
          1.22,
          i,
          113,
        );
      });
      break;
    }

    case 'spiky_crop': {
      // Crisp skin-fade sides/back + short choppy upward/forward crown spikes & micro-fringe (IMG_cbf8da0e)
      fillZone(320, 127, (i, u, angle, hA, hB) => {
        const cosA = Math.cos(angle);
        if (cosA > 0.72) return;
        const vMin = cosA >= 0 ? lerp(0.675, 0.565, 1 - cosA) : lerp(0.565, 0.35, -cosA);
        const vMax = lerp(vMin, 0.715, 0.66);
        const vNorm = lerp(vMin, vMax, u);
        pushStrand(
          angle,
          vNorm,
          0.0034,
          0.0024,
          -0.96 - hA * 0.34,
          angle,
          0,
          0.58 + hA * 0.18,
          0.2 + hB * 0.08,
          0.64,
          0.2,
          i,
          127,
        );
      });

      const spikeCount = 1200;
      const numLocks = 18;
      for (let i = 0; i < spikeCount; i++) {
        const hA = seededHash(i, 131);
        const hB = seededHash(i, 137);
        const hC = seededHash(i, 139);
        const isBaseLayer = i < spikeCount * 0.42;
        const lockIdx = i % numLocks;

        let angle: number;
        let vNorm: number;
        let pitch: number;
        let ry: number;

        if (isBaseLayer) {
          angle = ((i * GOLDEN_ANGLE) % (Math.PI * 2)) - Math.PI;
          vNorm = lerp(0.66, 0.999, Math.pow(hB, 0.68));
          const isFront = Math.cos(angle) > 0.38 && vNorm < 0.78;
          pitch = isFront ? lerp(-0.16, -0.46, hC) : lerp(-0.78, -1.3, hC);
          ry = angle * 0.72 + (hA - 0.5) * 0.4;
        } else {
          const lockBaseAngle = ((lockIdx * GOLDEN_ANGLE) % (Math.PI * 2)) - Math.PI;
          const lockBaseV = lerp(0.675, 0.985, (lockIdx % 5) / 4);
          angle = lockBaseAngle + (hA - 0.5) * 0.2;
          vNorm = clamp(lockBaseV + (hB - 0.5) * 0.09, 0.56, 0.998);
          ry = lockBaseAngle * 0.74 + (hC - 0.5) * 0.2;
          const isFrontLock = Math.cos(angle) > 0.4 && vNorm < 0.79;
          pitch = isFrontLock ? lerp(-0.22, -0.62, hC) : lerp(-0.74, -1.32, hC);
        }

        pushStrand(
          angle,
          vNorm,
          0.0074,
          0.0076,
          pitch,
          ry,
          (hA - 0.5) * 0.2,
          0.66 + hA * 0.24,
          (isBaseLayer ? 0.72 : 0.76) + hB * 0.26,
          0.86,
          1.0,
          i,
          131,
        );
      }
      break;
    }
  }

  return out;
}
