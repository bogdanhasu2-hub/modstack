import { useId } from "react";
import type { PackArt as PackArtKind } from "../data";

export function PackArt({ variant }: { variant: PackArtKind }) {
  const rawId = useId();
  const uid = rawId.replace(/:/g, "");

  if (variant === "void") {
    return (
      <svg className="pack-art" viewBox="0 0 720 520" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs>
          <radialGradient id={`void-bg-${uid}`} cx="55%" cy="44%" r="72%">
            <stop offset="0%" stopColor="#273314" />
            <stop offset="48%" stopColor="#11160b" />
            <stop offset="100%" stopColor="#060705" />
          </radialGradient>
          <radialGradient id={`void-glow-${uid}`}>
            <stop offset="0%" stopColor="#d7ff66" stopOpacity="0.95" />
            <stop offset="32%" stopColor="#9dcc2d" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#c9ff45" stopOpacity="0" />
          </radialGradient>
          <linearGradient id={`void-edge-${uid}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#e8ffad" />
            <stop offset="100%" stopColor="#6d9320" />
          </linearGradient>
          <pattern id={`void-grid-${uid}`} width="34" height="34" patternUnits="userSpaceOnUse">
            <path d="M34 0H0V34" fill="none" stroke="#c9ff45" strokeOpacity="0.08" />
          </pattern>
          <filter id={`void-blur-${uid}`} x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="18" />
          </filter>
        </defs>
        <rect width="720" height="520" fill={`url(#void-bg-${uid})`} />
        <rect width="720" height="520" fill={`url(#void-grid-${uid})`} />
        <ellipse cx="420" cy="244" rx="220" ry="210" fill={`url(#void-glow-${uid})`} opacity="0.82" filter={`url(#void-blur-${uid})`} />
        <g fill="none" stroke="#c9ff45" strokeOpacity="0.34">
          <ellipse cx="420" cy="244" rx="268" ry="116" transform="rotate(-24 420 244)" />
          <ellipse cx="420" cy="244" rx="218" ry="83" transform="rotate(32 420 244)" strokeOpacity="0.24" />
          <ellipse cx="420" cy="244" rx="330" ry="154" transform="rotate(8 420 244)" strokeOpacity="0.12" strokeDasharray="2 8" />
        </g>
        <circle cx="420" cy="244" r="92" fill="#080a06" stroke={`url(#void-edge-${uid})`} strokeWidth="2" />
        <circle cx="420" cy="244" r="81" fill="none" stroke="#c9ff45" strokeOpacity="0.2" />
        <path d="M395 198c22-15 55-8 67 17 14 29-5 57-32 65-12 4-21 15-18 32" fill="none" stroke="#c9ff45" strokeWidth="2.5" strokeLinecap="round" opacity="0.8" />
        <circle cx="395" cy="198" r="5" fill="#e8ffad" />
        <g>
          <path d="M538 116l46 23v49l-46 24-46-24v-49z" fill="#11180b" stroke="#c9ff45" strokeOpacity="0.4" />
          <path d="M492 139l46 24 46-24M538 163v49" fill="none" stroke="#c9ff45" strokeOpacity="0.28" />
          <path d="M218 324l37 19v39l-37 20-37-20v-39z" fill="#0e130a" stroke="#c9ff45" strokeOpacity="0.34" />
          <path d="M181 343l37 19 37-19M218 362v40" fill="none" stroke="#c9ff45" strokeOpacity="0.25" />
        </g>
        <g fill="#dfff8e">
          <circle cx="160" cy="125" r="2.2" />
          <circle cx="258" cy="74" r="1.6" opacity="0.7" />
          <circle cx="612" cy="212" r="1.7" opacity="0.6" />
          <circle cx="566" cy="342" r="2.4" />
          <circle cx="102" cy="280" r="1.4" opacity="0.5" />
          <circle cx="648" cy="78" r="1.3" opacity="0.5" />
        </g>
        <g stroke="#c9ff45" strokeOpacity="0.22">
          <path d="M82 424h110M82 414v20M192 414v20" />
          <path d="M538 438h126M538 430v16M664 430v16" />
        </g>
        <text x="604" y="470" fill="#c9ff45" fillOpacity="0.42" fontFamily="monospace" fontSize="12">VOID / 0.1</text>
      </svg>
    );
  }

  if (variant === "north") {
    return (
      <svg className="pack-art" viewBox="0 0 720 520" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs>
          <linearGradient id={`north-sky-${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#1d3343" />
            <stop offset="52%" stopColor="#9b6d70" />
            <stop offset="100%" stopColor="#f2b37c" />
          </linearGradient>
          <linearGradient id={`north-back-${uid}`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#8a8d94" />
            <stop offset="100%" stopColor="#dbae8d" />
          </linearGradient>
          <linearGradient id={`north-front-${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#343d45" />
            <stop offset="100%" stopColor="#171d21" />
          </linearGradient>
          <radialGradient id={`north-sun-${uid}`}>
            <stop offset="0%" stopColor="#fff5ce" />
            <stop offset="100%" stopColor="#ffcf8f" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="720" height="520" fill={`url(#north-sky-${uid})`} />
        <circle cx="516" cy="158" r="130" fill={`url(#north-sun-${uid})`} opacity="0.85" />
        <circle cx="516" cy="158" r="52" fill="#ffe8b3" opacity="0.92" />
        <path d="M0 298L112 206l87 55 116-126 93 102 93-75 130 113 89-55v140H0z" fill={`url(#north-back-${uid})`} opacity="0.55" />
        <path d="M0 355L139 235l91 83 111-127 104 126 111-92 164 118v101H0z" fill="#44505a" />
        <path d="M251 193l89 98-43-8-29 16-18-36z" fill="#e8e1d6" opacity="0.75" />
        <path d="M445 317l100 99-54-11-34 20-20-44z" fill="#d8c8b8" opacity="0.6" />
        <path d="M0 520V372l131-42 109 63 88-25 82 43 110-54 200 43v120z" fill={`url(#north-front-${uid})`} />
        <g fill="#0c1518">
          <path d="M92 442l20-75 20 75h-12l12 35H92l12-35z" />
          <path d="M594 414l19-69 19 69h-11l11 32h-38l11-32z" />
          <path d="M646 446l14-51 14 51h-8l8 24h-28l8-24z" />
          <path d="M45 465l13-46 13 46h-8l8 22H45l8-22z" />
        </g>
        <g fill="#f5d9b8" opacity="0.7">
          <circle cx="134" cy="118" r="1.7" />
          <circle cx="226" cy="76" r="1.2" />
          <circle cx="644" cy="105" r="1.5" />
          <circle cx="340" cy="58" r="1.1" />
        </g>
        <g stroke="#f8d8ae" strokeOpacity="0.27">
          <path d="M30 92h80M30 84v16M110 84v16" />
          <path d="M570 476h108M570 468v16M678 468v16" />
        </g>
        <text x="38" y="476" fill="#f8d8ae" fillOpacity="0.55" fontFamily="monospace" fontSize="12">62° N / −24 C</text>
      </svg>
    );
  }

  if (variant === "pvp") {
    return (
      <svg className="pack-art" viewBox="0 0 720 520" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs>
          <linearGradient id={`pvp-bg-${uid}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#1b0916" />
            <stop offset="100%" stopColor="#08070b" />
          </linearGradient>
          <linearGradient id={`pvp-hot-${uid}`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#ff4f9a" />
            <stop offset="100%" stopColor="#ff8b3d" />
          </linearGradient>
          <pattern id={`pvp-dots-${uid}`} width="18" height="18" patternUnits="userSpaceOnUse">
            <circle cx="2" cy="2" r="1.4" fill="#ff70ae" fillOpacity="0.26" />
          </pattern>
        </defs>
        <rect width="720" height="520" fill={`url(#pvp-bg-${uid})`} />
        <g transform="rotate(-18 360 260)">
          <rect x="-120" y="124" width="960" height="56" fill="#ff4f9a" fillOpacity="0.2" />
          <rect x="-120" y="205" width="960" height="16" fill="#ff4f9a" fillOpacity="0.4" />
          <rect x="-120" y="330" width="960" height="28" fill="#ffcf3d" fillOpacity="0.16" />
          <rect x="-120" y="386" width="960" height="7" fill="#ffcf3d" fillOpacity="0.48" />
        </g>
        <rect x="360" y="0" width="360" height="520" fill={`url(#pvp-dots-${uid})`} />
        <g transform="translate(360 256)">
          <path d="M-82-82l164 164M82-82L-82 82" stroke={`url(#pvp-hot-${uid})`} strokeWidth="18" strokeLinecap="square" />
          <path d="M-82-82l164 164M82-82L-82 82" stroke="#0a070c" strokeWidth="4" strokeLinecap="square" />
          <circle r="32" fill="#0a070c" stroke="#ffcf3d" strokeWidth="2" />
          <circle r="7" fill="#ffcf3d" />
          <path d="M-118 0h28M90 0h28M0-118v28M0 90v28" stroke="#ffcf3d" strokeOpacity="0.7" />
        </g>
        <g fill="none" stroke="#ffcf3d" strokeWidth="1.5">
          <path d="M92 92h74v74M554 92h74v74M92 354h74v74M554 354h74v74" opacity="0.45" />
        </g>
        <g fill="#ff4f9a" opacity="0.7">
          <rect x="566" y="58" width="10" height="10" />
          <rect x="124" y="430" width="6" height="6" />
          <rect x="285" y="78" width="4" height="4" />
        </g>
        <text x="40" y="60" fill="#ff8bbb" fontFamily="monospace" fontSize="12" opacity="0.8">RANKED / SEASON 07</text>
        <text x="574" y="486" fill="#ffcf3d" fontFamily="monospace" fontSize="12" opacity="0.7">240 FPS</text>
      </svg>
    );
  }

  return (
    <svg className="pack-art" viewBox="0 0 720 520" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id={`grove-bg-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#132a1f" />
          <stop offset="55%" stopColor="#244d36" />
          <stop offset="100%" stopColor="#0d1a13" />
        </linearGradient>
        <radialGradient id={`grove-light-${uid}`} cx="50%" cy="35%" r="50%">
          <stop offset="0%" stopColor="#e5ffb0" stopOpacity="0.92" />
          <stop offset="38%" stopColor="#b5e879" stopOpacity="0.3" />
          <stop offset="100%" stopColor="#9fe8b5" stopOpacity="0" />
        </radialGradient>
        <filter id={`grove-blur-${uid}`}>
          <feGaussianBlur stdDeviation="16" />
        </filter>
      </defs>
      <rect width="720" height="520" fill={`url(#grove-bg-${uid})`} />
      <ellipse cx="360" cy="194" rx="290" ry="188" fill={`url(#grove-light-${uid})`} filter={`url(#grove-blur-${uid})`} />
      <g stroke="#d4ffa7" strokeOpacity="0.3" strokeWidth="2">
        <path d="M348 0l-18 206M402 0l8 193M306 0l-44 174M458 0l40 168" />
      </g>
      <g fill="#09140e">
        <path d="M20 520V130c0-42 12-77 45-101v491z" />
        <path d="M115 520V198c0-36 10-64 31-86v408z" />
        <path d="M548 520V183c0-34 13-57 38-78v415z" />
        <path d="M642 520V250c0-31 11-52 28-69v339z" />
        <path d="M681 520V291c0-27 12-47 39-66v295z" />
      </g>
      <g fill="#162d1f">
        <circle cx="72" cy="48" r="132" />
        <circle cx="206" cy="18" r="105" />
        <circle cx="587" cy="41" r="141" />
        <circle cx="675" cy="88" r="118" />
        <circle cx="318" cy="-18" r="88" />
      </g>
      <g fill="#8fca72" opacity="0.5">
        <circle cx="166" cy="128" r="3" />
        <circle cx="232" cy="202" r="2" />
        <circle cx="486" cy="118" r="2.5" />
        <circle cx="544" cy="220" r="1.8" />
        <circle cx="390" cy="72" r="2" />
      </g>
      <path d="M0 520V442c116-37 215-32 298 8 74 36 155 31 222 2 74-32 141-16 200 17v51z" fill="#07110b" />
      <g fill="#f0ffcc" opacity="0.62">
        <circle cx="285" cy="260" r="1.8" />
        <circle cx="446" cy="304" r="1.4" />
        <circle cx="360" cy="359" r="1.7" />
        <circle cx="198" cy="325" r="1.3" />
      </g>
      <text x="40" y="486" fill="#c9ffd9" fillOpacity="0.5" fontFamily="monospace" fontSize="12">GROVE / AFTER RAIN</text>
    </svg>
  );
}
