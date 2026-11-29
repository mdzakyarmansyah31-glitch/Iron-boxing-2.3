import React, { useId } from 'react';
import { BeardStyle, FaceShapeId, HairStyle } from '../types/game';

interface FighterPortraitProps {
  skinColor: string;
  hairStyle: HairStyle;
  hairColor: string;
  beardStyle: BeardStyle;
  trunksColor?: string;
  faceShape?: FaceShapeId;
  eyeColor?: string;
  accentHex?: string;
  className?: string;
}

function parseHexRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return [180, 130, 100];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function toHex(r: number, g: number, b: number): string {
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((v) => v.toString(16).padStart(2, '0'))
      .join('')
  );
}

function adjustHex(hex: string, deltaR: number, deltaG = deltaR, deltaB = deltaR): string {
  const [r, g, b] = parseHexRgb(hex);
  return toHex(r + deltaR, g + deltaG, b + deltaB);
}

function mixHex(hexA: string, hexB: string, t: number): string {
  const [r1, g1, b1] = parseHexRgb(hexA);
  const [r2, g2, b2] = parseHexRgb(hexB);
  return toHex(r1 + (r2 - r1) * t, g1 + (g2 - g1) * t, b1 + (b2 - b1) * t);
}

function getJawPath(faceShape?: FaceShapeId): string {
  switch (faceShape) {
    case 'square_jaw':
    case 'broad_power':
      return 'M 27.5 41 C 27.5 23, 72.5 23, 72.5 41 L 71 57 C 70 66, 61 71.5, 50 71.5 C 39 71.5, 30 66, 29 57 Z';
    case 'oval_lean':
    case 'angular_hawk':
      return 'M 29 41 C 29 24, 71 24, 71 41 L 69 55 C 67 65, 57 71, 50 71 C 43 71, 33 65, 31 55 Z';
    case 'athletic_round':
      return 'M 28 42 C 28 24, 72 24, 72 42 C 72 58, 63 70, 50 70 C 37 70, 28 58, 28 42 Z';
    default:
      return 'M 28 42 C 28 23.5, 72 23.5, 72 42 L 70 55.5 C 68.5 65.5, 58.5 70.5, 50 70.5 C 41.5 70.5, 31.5 65.5, 30 55.5 Z';
  }
}

function renderHairPath(
  style: HairStyle,
  fillRef: string,
  highlightColor: string,
  shadowColor: string,
) {
  switch (style) {
    case 'bald':
      return null;
    case 'buzz':
      return (
        <g>
          <path
            d="M 27 37.5 C 27 20.5, 73 20.5, 73 37.5 C 70 30, 30 30, 27 37.5 Z"
            fill={fillRef}
            opacity="0.93"
          />
          <path
            d="M 32 28 C 43 22, 57 22, 67 27"
            stroke={highlightColor}
            strokeOpacity="0.28"
            strokeWidth="2.5"
            fill="none"
            strokeLinecap="round"
          />
        </g>
      );
    case 'fade':
      return (
        <g>
          <path
            d="M 26 39 C 26 17.5, 74 17.5, 74 39 L 70.5 32 C 60 27.5, 40 27.5, 29.5 32 Z"
            fill={fillRef}
          />
          {/* Textured cropped crown & fringe */}
          <path
            d="M 30 31 L 34 25 L 40 29 L 47 22 L 54 28 L 62 23 L 69 30"
            stroke={highlightColor}
            strokeOpacity="0.32"
            strokeWidth="1.6"
            fill="none"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      );
    case 'slick':
      return (
        <g>
          <path
            d="M 26 40 C 24 14.5, 76 14.5, 74 40 L 70 31 C 58 24, 42 24, 30 31 Z"
            fill={fillRef}
          />
          <path d="M 33 25 C 44 19, 57 19, 67 25" stroke={highlightColor} strokeOpacity="0.4" strokeWidth="2.2" fill="none" strokeLinecap="round" />
          <path d="M 38 28 C 46 23, 55 23, 63 27" stroke={shadowColor} strokeOpacity="0.45" strokeWidth="1.2" fill="none" />
        </g>
      );
    case 'mohawk':
      return (
        <g>
          <path d="M 42.5 31 L 40.5 11 L 50 6.5 L 59.5 11 L 57.5 31 Z" fill={fillRef} />
          <path d="M 46 28 L 47 10 M 51 28 L 52 9 M 55 29 L 56 12" stroke={highlightColor} strokeOpacity="0.34" strokeWidth="1.3" strokeLinecap="round" />
        </g>
      );
    case 'high_top':
      return (
        <g>
          <path d="M 30.5 35 L 29.5 9.5 L 70.5 9.5 L 69.5 35 C 60 30, 40 30, 30.5 35 Z" fill={fillRef} />
          <path d="M 32 12 L 68 12" stroke={highlightColor} strokeOpacity="0.34" strokeWidth="2" strokeLinecap="round" />
        </g>
      );
    case 'dreadlocks':
      return (
        <g fill={fillRef}>
          <path d="M 24 38 C 24 16.5, 76 16.5, 76 38 L 72 32 C 58 26, 42 26, 28 32 Z" />
          <rect x="20" y="34" width="6" height="36" rx="3" />
          <rect x="26" y="32" width="5" height="34" rx="2.5" />
          <rect x="69" y="32" width="5" height="34" rx="2.5" />
          <rect x="74" y="34" width="6" height="36" rx="3" />
          <path d="M 22.5 36 L 22.5 66 M 28.5 34 L 28.5 62 M 71.5 34 L 71.5 62 M 77 36 L 77 66" stroke={highlightColor} strokeOpacity="0.28" strokeWidth="1" strokeLinecap="round" />
        </g>
      );
    case 'cornrows':
      return (
        <g fill={fillRef}>
          <path d="M 27 37 C 27 19, 73 19, 73 37 L 69 32 C 58 28, 42 28, 31 32 Z" />
          <line x1="36" y1="22" x2="34" y2="33" stroke={shadowColor} strokeOpacity="0.7" strokeWidth="2" />
          <line x1="45" y1="20" x2="45" y2="31" stroke={shadowColor} strokeOpacity="0.7" strokeWidth="2" />
          <line x1="55" y1="20" x2="55" y2="31" stroke={shadowColor} strokeOpacity="0.7" strokeWidth="2" />
          <line x1="64" y1="22" x2="66" y2="33" stroke={shadowColor} strokeOpacity="0.7" strokeWidth="2" />
        </g>
      );
    case 'afro':
      return (
        <g>
          <circle cx="50" cy="31" r="29" fill={fillRef} />
          <path d="M 28 20 C 37 7, 63 7, 72 20" stroke={highlightColor} strokeOpacity="0.25" strokeWidth="3" fill="none" strokeLinecap="round" />
        </g>
      );
    case 'pompadour':
      return (
        <g>
          <path
            d="M 27 39 C 24 18, 42 7.5, 63 13.5 C 75 18, 76 30, 72 38 C 61 29, 39 29, 27 39 Z"
            fill={fillRef}
          />
          <path d="M 33 26 C 39 14, 54 12, 65 18" stroke={highlightColor} strokeOpacity="0.38" strokeWidth="2.2" fill="none" strokeLinecap="round" />
        </g>
      );
    case 'curly_top':
      return (
        <g fill={fillRef}>
          <circle cx="35" cy="24" r="9" />
          <circle cx="46" cy="20" r="10" />
          <circle cx="57" cy="21" r="10" />
          <circle cx="66" cy="26" r="8" />
          <circle cx="31" cy="32" r="6" />
          <circle cx="69" cy="32" r="6" />
          <path d="M 34 19 Q 46 12 61 17" stroke={highlightColor} strokeOpacity="0.32" strokeWidth="2" fill="none" strokeLinecap="round" />
        </g>
      );
    case 'spiky':
      return (
        <g>
          <path
            d="M 27 38 L 26 23 L 36 27 L 40 12 L 49 23 L 54 9 L 61 23 L 71 14 L 70 28 L 75 24 L 73 38 C 60 31, 40 31, 27 38 Z"
            fill={fillRef}
          />
          <path d="M 41 15 L 44 26 M 54 12 L 55 25 M 69 17 L 64 28" stroke={highlightColor} strokeOpacity="0.34" strokeWidth="1.4" strokeLinecap="round" />
        </g>
      );
    case 'side_part':
      return (
        <g>
          <path
            d="M 26 40 C 26 16.5, 74 15.5, 74 39 L 70 33 C 62 29, 46 31, 34 36 Z"
            fill={fillRef}
          />
          <path d="M 36 23 L 45 28" stroke={shadowColor} strokeOpacity="0.65" strokeWidth="1.5" strokeLinecap="round" />
          <path d="M 41 21 C 52 18, 63 20, 70 28" stroke={highlightColor} strokeOpacity="0.38" strokeWidth="2" fill="none" strokeLinecap="round" />
        </g>
      );
    case 'undercut':
      return (
        <g>
          <path
            d="M 31 35 C 29 14, 71 14, 69 35 C 59 27, 41 27, 31 35 Z"
            fill={fillRef}
          />
          <path d="M 36 23 C 45 18, 56 18, 64 23" stroke={highlightColor} strokeOpacity="0.34" strokeWidth="2" fill="none" strokeLinecap="round" />
        </g>
      );
    case 'mullet':
      return (
        <g fill={fillRef}>
          <path d="M 23 36 L 20 68 L 33 66 L 33 38 Z" />
          <path d="M 67 38 L 67 66 L 80 68 L 77 36 Z" />
          <path d="M 26 39 C 26 18, 74 18, 74 39 L 70 31 C 59 26, 41 26, 30 31 Z" />
        </g>
      );
    case 'man_bun':
      return (
        <g fill={fillRef}>
          <circle cx="50" cy="14" r="9" />
          <path d="M 26 40 C 27 19, 73 19, 74 40 L 70 32 C 58 26, 42 26, 30 32 Z" />
          <path d="M 44 12 Q 50 9 56 12" stroke={highlightColor} strokeOpacity="0.32" strokeWidth="1.6" fill="none" strokeLinecap="round" />
        </g>
      );
    case 'long_wavy':
      return (
        <g fill={fillRef}>
          <path d="M 23 32 C 18 48, 19 66, 25 74 L 34 72 L 32 36 Z" />
          <path d="M 77 32 C 82 48, 81 66, 75 74 L 66 72 L 68 36 Z" />
          <path d="M 24 38 C 24 16, 76 16, 76 38 L 70 31 C 58 26, 42 26, 30 31 Z" />
        </g>
      );
    case 'faux_hawk':
      return (
        <g>
          <path
            d="M 28 38 C 28 24, 38 22, 42 22 L 45 12 L 50 10 L 55 12 L 58 22 C 62 22, 72 24, 72 38 C 60 31, 40 31, 28 38 Z"
            fill={fillRef}
          />
          <path d="M 48 13 L 50 26 L 53 14" stroke={highlightColor} strokeOpacity="0.36" strokeWidth="1.4" fill="none" />
        </g>
      );
    case 'flattop':
      return (
        <g>
          <path d="M 28 36 L 28 14 L 72 14 L 72 36 C 60 30, 40 30, 28 36 Z" fill={fillRef} />
          <path d="M 30 16 L 70 16" stroke={highlightColor} strokeOpacity="0.32" strokeWidth="1.8" strokeLinecap="round" />
        </g>
      );
    case 'shaggy':
      return (
        <path
          d="M 22 46 C 21 16, 79 16, 78 46 L 73 38 L 67 41 L 60 32 L 51 39 L 44 31 L 34 40 L 28 37 Z"
          fill={fillRef}
        />
      );
    case 'wolf_cut':
      return (
        <g fill={fillRef}>
          <path d="M 23 44 C 21 15, 79 14, 77 44 L 72 35 L 66 43 L 57 31 L 50 38 L 43 31 L 34 43 L 28 35 Z" />
          <path d="M 32 22 L 42 12 L 50 18 L 61 11 L 68 23 Z" />
          <path
            d="M 36 22 L 42 32 M 58 21 L 54 32 M 66 24 L 64 36"
            stroke={highlightColor}
            strokeOpacity="0.35"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
        </g>
      );
  }
}

export const FighterPortrait: React.FC<FighterPortraitProps> = ({
  skinColor,
  hairStyle,
  hairColor,
  beardStyle,
  trunksColor = '#1e293b',
  faceShape = 'classic_sculpted',
  eyeColor = '#2d2118',
  accentHex = '#e11d48',
  className = '',
}) => {
  const uid = useId().replace(/:/g, '_');
  const bgId = `${uid}_bg`;
  const rimGlowId = `${uid}_rim`;
  const skinFaceId = `${uid}_skin_face`;
  const skinBodyId = `${uid}_skin_body`;
  const hairId = `${uid}_hair`;
  const beardId = `${uid}_beard`;
  const trunksId = `${uid}_trunks`;

  const skinHighlight = adjustHex(skinColor, 26, 20, 16);
  const skinMid = skinColor;
  const skinShadow = adjustHex(skinColor, -34, -38, -36);
  const skinDeep = adjustHex(skinColor, -58, -60, -55);

  const hairHighlight = mixHex(hairColor, '#cbd5e1', 0.28);
  const hairShadow = adjustHex(hairColor, -28, -28, -28);
  const browColor = hairStyle === 'bald' ? adjustHex(skinShadow, -35, -35, -35) : hairShadow;
  const trunksDark = adjustHex(trunksColor, -30, -30, -30);
  const jawPath = getJawPath(faceShape);

  return (
    <svg
      viewBox="0 0 100 100"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={bgId} x1="0" y1="0" x2="0.2" y2="1">
          <stop offset="0%" stopColor="#1c2537" />
          <stop offset="55%" stopColor="#0e131e" />
          <stop offset="100%" stopColor="#06080e" />
        </linearGradient>

        <radialGradient id={rimGlowId} cx="0.78" cy="0.24" r="0.65">
          <stop offset="0%" stopColor={accentHex} stopOpacity="0.24" />
          <stop offset="100%" stopColor={accentHex} stopOpacity="0" />
        </radialGradient>

        <radialGradient id={skinFaceId} cx="0.42" cy="0.34" r="0.68">
          <stop offset="0%" stopColor={skinHighlight} />
          <stop offset="52%" stopColor={skinMid} />
          <stop offset="100%" stopColor={skinShadow} />
        </radialGradient>

        <linearGradient id={skinBodyId} x1="0.18" y1="0" x2="0.85" y2="1">
          <stop offset="0%" stopColor={skinHighlight} />
          <stop offset="48%" stopColor={skinMid} />
          <stop offset="100%" stopColor={skinShadow} />
        </linearGradient>

        <linearGradient id={hairId} x1="0.2" y1="0" x2="0.8" y2="1">
          <stop offset="0%" stopColor={hairHighlight} />
          <stop offset="42%" stopColor={hairColor} />
          <stop offset="100%" stopColor={hairShadow} />
        </linearGradient>

        <linearGradient id={beardId} x1="0.3" y1="0" x2="0.7" y2="1">
          <stop offset="0%" stopColor={hairColor} />
          <stop offset="100%" stopColor={hairShadow} />
        </linearGradient>

        <linearGradient id={trunksId} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor={trunksDark} />
          <stop offset="50%" stopColor={trunksColor} />
          <stop offset="100%" stopColor={trunksDark} />
        </linearGradient>
      </defs>

      <rect width="100" height="100" fill={`url(#${bgId})`} />
      <rect width="100" height="100" fill={`url(#${rimGlowId})`} />

      {/* Back Hair Layer for Afro / Long Wavy / Mullet / Dreadlocks / Wolf Cut */}
      {hairStyle === 'wolf_cut' && (
        <g fill={`url(#${hairId})`}>
          <path d="M 25 36 C 19 48, 17 63, 21 72 L 33 66 L 33 39 Z" />
          <path d="M 75 36 C 81 48, 83 63, 79 72 L 67 66 L 67 39 Z" />
        </g>
      )}
      {(hairStyle === 'afro' ||
        hairStyle === 'long_wavy' ||
        hairStyle === 'mullet' ||
        hairStyle === 'dreadlocks') &&
        renderHairPath(hairStyle, `url(#${hairId})`, hairHighlight, hairShadow)}

      {/* Shoulders, Traps & Sculpted Upper Pecs */}
      <path
        d="M 10 100 C 12 78, 28 73, 40 70.5 L 60 70.5 C 72 73, 88 78, 90 100 Z"
        fill={`url(#${skinBodyId})`}
      />
      {/* Shoulder Fresnel Key Edge */}
      <path
        d="M 14 97 C 16 80, 29 75, 40 72"
        stroke={skinHighlight}
        strokeOpacity="0.45"
        strokeWidth="1.6"
        fill="none"
        strokeLinecap="round"
      />
      {/* Clavicle & Upper Pectoral Separation */}
      <path
        d="M 27 81 Q 39 83 47 80 M 53 80 Q 61 83 73 81"
        stroke={skinShadow}
        strokeOpacity="0.45"
        strokeWidth="1.4"
        fill="none"
        strokeLinecap="round"
      />
      <path
        d="M 28 92 Q 39 95 49 91 Q 61 95 72 92"
        stroke={skinDeep}
        strokeOpacity="0.32"
        strokeWidth="1.5"
        fill="none"
        strokeLinecap="round"
      />
      {/* Subtle Collar / Trunks Accent */}
      <path d="M 32 95 L 68 95 L 72 100 L 28 100 Z" fill={`url(#${trunksId})`} opacity="0.72" />

      {/* Neck with Sternocleidomastoid & Chin Cast Shadow */}
      <rect x="40.5" y="59" width="19" height="16" rx="4" fill={`url(#${skinBodyId})`} />
      <path d="M 41 63 Q 50 70 59 63 L 59 67 Q 50 73 41 67 Z" fill={skinDeep} opacity="0.42" />
      <path d="M 43 66 L 46 74 M 57 66 L 54 74" stroke={skinShadow} strokeOpacity="0.45" strokeWidth="1.2" strokeLinecap="round" />

      {/* Ears with Concha Depth */}
      <ellipse cx="27.5" cy="48" rx="4.1" ry="7.2" fill={skinShadow} />
      <ellipse cx="27.2" cy="48" rx="2.6" ry="5.2" fill={skinMid} />
      <ellipse cx="72.5" cy="48" rx="4.1" ry="7.2" fill={skinShadow} />
      <ellipse cx="72.8" cy="48" rx="2.6" ry="5.2" fill={skinMid} />

      {/* Cranium & Jaw */}
      <path d={jawPath} fill={`url(#${skinFaceId})`} />

      {/* Cheekbone & Temple Volumetric Contours */}
      <ellipse cx="37.5" cy="52" rx="4.5" ry="2.2" fill={skinHighlight} opacity="0.28" />
      <ellipse cx="62.5" cy="52" rx="4.5" ry="2.2" fill={skinHighlight} opacity="0.28" />
      <path
        d="M 31 55 C 33 61, 38 64, 42 66 M 69 55 C 67 61, 62 64, 58 66"
        stroke={skinShadow}
        strokeOpacity="0.35"
        strokeWidth="1.4"
        fill="none"
        strokeLinecap="round"
      />

      {/* Orbital Socket Shading */}
      <ellipse cx="40" cy="46.2" rx="6" ry="3.2" fill={skinShadow} opacity="0.28" />
      <ellipse cx="60" cy="46.2" rx="6" ry="3.2" fill={skinShadow} opacity="0.28" />

      {/* Beard / Facial Hair */}
      {beardStyle === 'stubble' && (
        <path
          d="M 30.5 52.5 C 32 65.5, 42 70.5, 50 70.5 C 58 70.5, 68 65.5, 69.5 52.5 L 64 55.5 C 58 63, 42 63, 36 55.5 Z"
          fill={`url(#${beardId})`}
          opacity="0.34"
        />
      )}
      {beardStyle === 'goatee' && (
        <g>
          <path
            d="M 43 56.5 Q 50 55 57 56.5 L 55 58.2 Q 50 57 45 58.2 Z"
            fill={`url(#${beardId})`}
            opacity="0.82"
          />
          <path
            d="M 42 58 L 58 58 L 56 68.5 C 52 70.8, 48 70.8, 44 68.5 Z"
            fill={`url(#${beardId})`}
            opacity="0.9"
          />
        </g>
      )}
      {beardStyle === 'full' && (
        <g>
          <path
            d="M 28.8 49.5 C 29.5 66.5, 40.5 72.5, 50 72.5 C 59.5 72.5, 70.5 66.5, 71.2 49.5 L 66 52.5 C 60 60.5, 40 60.5, 34 52.5 Z"
            fill={`url(#${beardId})`}
            opacity="0.94"
          />
          {/* Mustache & Cheek Beard Highlight */}
          <path
            d="M 41 56.5 Q 50 54.2 59 56.5 L 57.5 59 Q 50 57.5 42.5 59 Z"
            fill={hairHighlight}
            opacity="0.32"
          />
          <path
            d="M 33 56 C 37 64, 44 68, 50 68 C 56 68, 63 64, 67 56"
            stroke={hairHighlight}
            strokeOpacity="0.22"
            strokeWidth="1.4"
            fill="none"
            strokeLinecap="round"
          />
        </g>
      )}

      {/* Focused Brows & Dimensional Eyes */}
      <path d="M 34.5 41.6 L 45.2 43.7" stroke={browColor} strokeWidth="2.5" strokeLinecap="round" />
      <path d="M 54.8 43.7 L 65.5 41.6" stroke={browColor} strokeWidth="2.5" strokeLinecap="round" />

      <ellipse cx="40" cy="46.4" rx="3.4" ry="1.85" fill="#f1f5f9" />
      <ellipse cx="60" cy="46.4" rx="3.4" ry="1.85" fill="#f1f5f9" />
      <circle cx="40.1" cy="46.4" r="1.55" fill={eyeColor} />
      <circle cx="59.9" cy="46.4" r="1.55" fill={eyeColor} />
      <circle cx="40.1" cy="46.4" r="0.8" fill="#090d14" />
      <circle cx="59.9" cy="46.4" r="0.8" fill="#090d14" />
      {/* Studio Specular Catchlight */}
      <circle cx="39.4" cy="45.8" r="0.52" fill="#ffffff" />
      <circle cx="59.2" cy="45.8" r="0.52" fill="#ffffff" />
      {/* Upper Eyelid Shadow */}
      <path d="M 36.4 45.2 Q 40 44.1 43.6 45.4" stroke={skinDeep} strokeOpacity="0.72" strokeWidth="1.05" fill="none" strokeLinecap="round" />
      <path d="M 56.4 45.4 Q 60 44.1 63.6 45.2" stroke={skinDeep} strokeOpacity="0.72" strokeWidth="1.05" fill="none" strokeLinecap="round" />

      {/* Nose Bridge Highlight & Wing Shadow */}
      <path d="M 49.8 45.2 L 49.4 53" stroke={skinHighlight} strokeOpacity="0.45" strokeWidth="1.4" strokeLinecap="round" />
      <path d="M 47.4 53.8 Q 50 55.6 52.6 53.8" stroke={skinDeep} strokeOpacity="0.42" strokeWidth="1.4" fill="none" strokeLinecap="round" />

      {/* Focused Mouth / Lip Shadow */}
      <path d="M 44 60 Q 50 61.3 56 60" stroke={skinDeep} strokeOpacity="0.55" strokeWidth="1.7" fill="none" strokeLinecap="round" />
      <path d="M 46.5 62 Q 50 62.9 53.5 62" stroke={skinHighlight} strokeOpacity="0.28" strokeWidth="1" fill="none" strokeLinecap="round" />

      {/* Front Hair Layer */}
      {hairStyle !== 'afro' &&
        hairStyle !== 'long_wavy' &&
        hairStyle !== 'mullet' &&
        hairStyle !== 'dreadlocks' &&
        renderHairPath(hairStyle, `url(#${hairId})`, hairHighlight, hairShadow)}
    </svg>
  );
};

