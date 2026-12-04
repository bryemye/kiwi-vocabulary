import React, { useEffect, useState, useCallback } from 'react';
import { RotateCcw, Play } from 'lucide-react';
import { getRootAnimationConfig } from '../data/rootAnimations';

const SIZE_CLASSES = {
  sm: {
    box: 'min-h-[56px] px-3 py-2',
    text: 'text-lg sm:text-xl tracking-[0.12em]',
    longText: 'text-base sm:text-lg tracking-[0.08em]',
    extraLongText: 'text-sm sm:text-base tracking-[0.04em]',
    svg: 'w-28 h-12',
  },
  md: {
    box: 'min-h-[84px] px-5 py-3',
    text: 'text-3xl sm:text-4xl tracking-[0.16em]',
    longText: 'text-2xl sm:text-3xl tracking-[0.1em]',
    extraLongText: 'text-xl sm:text-2xl tracking-[0.05em]',
    svg: 'w-40 h-16',
  },
  lg: {
    box: 'min-h-[112px] px-6 py-4',
    text: 'text-4xl sm:text-5xl tracking-[0.18em]',
    longText: 'text-2xl sm:text-3xl tracking-[0.1em]',
    extraLongText: 'text-xl sm:text-2xl tracking-[0.05em]',
    svg: 'w-48 h-20',
  },
  hero: {
    box: 'min-h-[124px] px-8 py-5',
    text: 'text-4xl sm:text-5xl tracking-[0.2em]',
    longText: 'text-3xl sm:text-4xl tracking-[0.12em]',
    extraLongText: 'text-2xl sm:text-3xl tracking-[0.06em]',
    svg: 'w-56 h-24',
  },
};

function renderGeometricAccent(accent) {
  switch (accent) {
    case 'chomp-sparks':
      return (
        <g className="rk-accent-pop" stroke="#7BB33B" strokeWidth="2.2" strokeLinecap="round" fill="none">
          <line x1="80" y1="8" x2="80" y2="16" />
          <line x1="72" y1="11" x2="75" y2="18" />
          <line x1="88" y1="11" x2="85" y2="18" />
          <line x1="80" y1="64" x2="80" y2="72" />
        </g>
      );
    case 'parting-line':
      return (
        <g className="rk-accent-pop" stroke="#C29B78" strokeWidth="2" strokeLinecap="round" fill="none">
          <line x1="64" y1="14" x2="64" y2="66" strokeDasharray="4 4" />
          <path d="M52 40 L44 40 M48 36 L44 40 L48 44" stroke="#42281D" />
          <path d="M76 40 L86 40 M82 36 L86 40 L82 44" stroke="#62685E" />
        </g>
      );
    case 'crack-bolt':
      return (
        <g className="rk-accent-pop" stroke="#DC2626" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" fill="none">
          <polyline points="82,10 76,28 85,38 75,54 81,70" />
        </g>
      );
    case 'spiral-arc':
      return (
        <g className="rk-accent-pop" stroke="#7BB33B" strokeWidth="2" strokeLinecap="round" fill="none">
          <path d="M58 18 C72 8, 92 10, 102 22" />
          <polyline points="96,22 102,22 102,16" />
          <path d="M102 62 C88 72, 68 70, 58 58" stroke="#42281D" />
        </g>
      );
    case 'speed-lines':
      return (
        <g className="rk-accent-slide-right" stroke="#7BB33B" strokeWidth="2.2" strokeLinecap="round" fill="none">
          <line x1="22" y1="28" x2="46" y2="28" />
          <line x1="16" y1="40" x2="50" y2="40" />
          <line x1="24" y1="52" x2="44" y2="52" />
        </g>
      );
    case 'tension-arrow':
      return (
        <g className="rk-accent-pop" stroke="#7BB33B" strokeWidth="2" strokeLinecap="round" fill="none">
          <line x1="34" y1="64" x2="128" y2="64" strokeDasharray="4 4" />
          <polyline points="122,59 129,64 122,69" />
        </g>
      );
    case 'flow-wave':
      return (
        <g className="rk-accent-pop" stroke="#0284C7" strokeWidth="2.2" strokeLinecap="round" fill="none" opacity="0.8">
          <path d="M26 60 Q 48 48, 70 60 T 114 60 T 136 60" />
        </g>
      );
    case 'pendulum-string':
      return (
        <g className="rk-accent-pop" stroke="#42281D" strokeWidth="1.8" fill="none">
          <circle cx="80" cy="7" r="3" fill="#7BB33B" stroke="#111410" />
          <line x1="80" y1="10" x2="80" y2="22" strokeDasharray="2 2" />
        </g>
      );
    case 'step-rise':
      return (
        <g className="rk-accent-pop" stroke="#7BB33B" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none" opacity="0.75">
          <polyline points="24,66 50,66 50,56 76,56 76,46 102,46 102,36 132,36" />
        </g>
      );
    case 'ground-bar':
      return (
        <g className="rk-accent-pop" stroke="#111410" strokeWidth="3" strokeLinecap="round" fill="none">
          <line x1="34" y1="62" x2="126" y2="62" />
        </g>
      );
    case 'focus-reticle':
      return (
        <g className="rk-accent-pulse-ring" stroke="#7BB33B" strokeWidth="2" fill="none">
          <circle cx="92" cy="40" r="18" strokeDasharray="5 3" />
          <line x1="92" y1="17" x2="92" y2="23" />
          <line x1="92" y1="57" x2="92" y2="63" />
        </g>
      );
    case 'sound-arcs':
      return (
        <g className="rk-accent-pulse-ring" stroke="#7BB33B" strokeWidth="2.2" strokeLinecap="round" fill="none">
          <path d="M112 28 C120 35, 120 45, 112 52" />
          <path d="M120 22 C131 32, 131 48, 120 58" opacity="0.75" />
          <path d="M48 28 C40 35, 40 45, 48 52" />
        </g>
      );
    case 'clash-burst':
      return (
        <g className="rk-accent-pop" stroke="#DC2626" strokeWidth="2.2" strokeLinecap="round" fill="none">
          <line x1="80" y1="12" x2="80" y2="20" />
          <line x1="72" y1="16" x2="76" y2="22" />
          <line x1="88" y1="16" x2="84" y2="22" />
          <line x1="80" y1="60" x2="80" y2="68" />
        </g>
      );
    case 'crescent-fade':
      return (
        <g className="rk-accent-pop" stroke="#C29B78" strokeWidth="2" fill="none">
          <path d="M126 14 A 10 10 0 1 0 135 28 A 8 8 0 1 1 126 14 Z" fill="#EFE8DF" />
        </g>
      );
    case 'sleep-zzz':
      return (
        <g className="rk-accent-zzz" fill="#62685E" fontFamily="monospace" fontWeight="bold" fontSize="13">
          <text x="118" y="24">z</text>
          <text x="128" y="16" fontSize="10" opacity="0.75">z</text>
        </g>
      );
    case 'carry-tray':
      return (
        <g className="rk-accent-pop" stroke="#7BB33B" strokeWidth="2.2" strokeLinecap="round" fill="none">
          <path d="M44 58 L116 58" />
          <polyline points="110,54 117,58 110,62" />
        </g>
      );
    case 'parabolic-arc':
      return (
        <g className="rk-accent-pop" stroke="#7BB33B" strokeWidth="2" strokeLinecap="round" fill="none">
          <path d="M36 58 Q 84 6, 134 42" strokeDasharray="4 4" />
          <polyline points="129,36 135,43 127,44" />
        </g>
      );
    case 'slice-line':
      return (
        <g className="rk-accent-pop" stroke="#DC2626" strokeWidth="2.3" strokeLinecap="round" fill="none">
          <line x1="94" y1="10" x2="66" y2="70" />
        </g>
      );
    case 'send-arrow':
      return (
        <g className="rk-accent-slide-right" stroke="#7BB33B" strokeWidth="2.2" strokeLinecap="round" fill="none">
          <line x1="88" y1="40" x2="144" y2="40" />
          <polyline points="136,34 145,40 136,46" />
        </g>
      );
    case 'arrive-target':
      return (
        <g className="rk-accent-pulse-ring" stroke="#7BB33B" strokeWidth="1.8" fill="none">
          <circle cx="80" cy="40" r="24" strokeDasharray="4 4" />
        </g>
      );
    case 'u-turn':
      return (
        <g className="rk-accent-pop" stroke="#7BB33B" strokeWidth="2" strokeLinecap="round" fill="none">
          <path d="M52 16 C 72 6, 94 6, 110 16" />
          <polyline points="104,16 111,16 109,10" />
          <path d="M110 64 C 94 74, 72 74, 52 64" stroke="#42281D" />
          <polyline points="58,64 51,64 53,70" stroke="#42281D" />
        </g>
      );
    case 'sound-ear':
      return (
        <g className="rk-accent-pulse-ring" stroke="#0284C7" strokeWidth="2.1" strokeLinecap="round" fill="none">
          <path d="M36 28 C 28 35, 28 45, 36 52" />
          <path d="M27 22 C 17 32, 17 48, 27 58" opacity="0.7" />
        </g>
      );
    case 'ripple-feel':
      return (
        <g className="rk-accent-pulse-ring" stroke="#7BB33B" strokeWidth="1.8" fill="none">
          <ellipse cx="80" cy="40" rx="34" ry="20" opacity="0.7" />
          <ellipse cx="80" cy="40" rx="48" ry="28" strokeDasharray="4 4" opacity="0.5" />
        </g>
      );
    case 'spark-idea':
      return (
        <g className="rk-accent-pop" stroke="#F59E0B" strokeWidth="2.2" strokeLinecap="round" fill="none">
          <line x1="68" y1="6" x2="68" y2="14" />
          <line x1="59" y1="10" x2="63" y2="16" />
          <line x1="77" y1="10" x2="73" y2="16" />
        </g>
      );
    case 'beacon-ray':
      return (
        <g className="rk-accent-pop" stroke="#F59E0B" strokeWidth="2.1" strokeLinecap="round" fill="none">
          <line x1="103" y1="6" x2="103" y2="14" />
          <line x1="94" y1="10" x2="98" y2="16" />
          <line x1="112" y1="10" x2="108" y2="16" />
        </g>
      );
    case 'speech-arcs':
      return (
        <g className="rk-accent-pop" stroke="#7BB33B" strokeWidth="2" strokeLinecap="round" fill="none">
          <path d="M52 14 Q 80 4, 108 14" strokeDasharray="3 3" />
        </g>
      );
    case 'trust-check':
      return (
        <g className="rk-accent-pop" stroke="#7BB33B" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" fill="none">
          <polyline points="70,12 77,19 92,6" />
        </g>
      );
    case 'bond-link':
      return (
        <g className="rk-accent-pop" stroke="#7BB33B" strokeWidth="2.4" strokeLinecap="round" fill="none">
          <path d="M46 62 Q 80 70, 114 62" />
          <circle cx="46" cy="62" r="2.5" fill="#42281D" />
          <circle cx="114" cy="62" r="2.5" fill="#42281D" />
        </g>
      );
    case 'gather-bracket':
      return (
        <g className="rk-accent-pop" stroke="#7BB33B" strokeWidth="2" strokeLinecap="round" fill="none">
          <path d="M36 22 L30 22 L30 58 L36 58" />
          <path d="M124 22 L130 22 L130 58 L124 58" />
        </g>
      );
    case 'write-nib':
      return (
        <g className="rk-accent-slide-right" stroke="#42281D" strokeWidth="2" strokeLinecap="round" fill="none">
          <line x1="28" y1="62" x2="132" y2="62" stroke="#7BB33B" />
        </g>
      );
    case 'bene-glow':
      return (
        <g className="rk-accent-pop" stroke="#7BB33B" strokeWidth="2" strokeLinecap="round" fill="none">
          <path d="M80 6 L80 15 M75.5 10.5 L84.5 10.5" />
          <path d="M52 12 L52 18 M49 15 L55 15" opacity="0.7" />
          <path d="M108 12 L108 18 M105 15 L111 15" opacity="0.7" />
        </g>
      );
    case 'mal-tilt':
      return (
        <g className="rk-accent-pop" stroke="#DC2626" strokeWidth="2.2" strokeLinecap="round" fill="none">
          <line x1="40" y1="54" x2="120" y2="26" opacity="0.55" />
        </g>
      );
    case 'power-burst':
      return (
        <g className="rk-accent-pulse-ring" stroke="#F59E0B" strokeWidth="2" fill="none">
          <circle cx="80" cy="40" r="28" strokeDasharray="6 4" />
        </g>
      );
    case 'balance-beam':
      return (
        <g className="rk-accent-pop" stroke="#42281D" strokeWidth="2" strokeLinecap="round" fill="none">
          <line x1="34" y1="64" x2="126" y2="64" />
          <polygon points="80,64 75,73 85,73" fill="#7BB33B" stroke="#111410" strokeWidth="1.5" />
        </g>
      );
    case 'exchange-arcs':
      return (
        <g className="rk-accent-pop" stroke="#7BB33B" strokeWidth="2" strokeLinecap="round" fill="none">
          <path d="M48 16 Q 80 4, 112 16" />
          <polyline points="107,11 113,16 106,18" />
          <path d="M112 64 Q 80 76, 48 64" stroke="#42281D" />
          <polyline points="53,69 47,64 54,62" stroke="#42281D" />
        </g>
      );
    case 'morph-frame':
      return (
        <g className="rk-accent-pulse-ring" stroke="#0284C7" strokeWidth="1.8" strokeDasharray="4 4" fill="none">
          <rect x="24" y="14" width="112" height="52" rx="10" />
        </g>
      );
    case 'sprout-stem':
      return (
        <g className="rk-accent-pop" stroke="#7BB33B" strokeWidth="2.1" strokeLinecap="round" fill="none">
          <path d="M46 62 Q 66 56, 86 24" strokeDasharray="3 3" />
          <path d="M86 24 Q 96 14, 112 18" />
        </g>
      );
    case 'heartbeat-line':
      return (
        <g className="rk-accent-pop" stroke="#DC2626" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none" opacity="0.8">
          <polyline points="22,64 58,64 68,52 76,72 86,46 94,64 138,64" />
        </g>
      );
    case 'clock-ticks':
      return (
        <g className="rk-accent-pop" stroke="#7BB33B" strokeWidth="2" strokeLinecap="round" fill="none">
          <circle cx="94" cy="40" r="22" strokeDasharray="3 5" />
          <line x1="94" y1="40" x2="94" y2="27" />
          <line x1="94" y1="40" x2="104" y2="45" stroke="#42281D" />
        </g>
      );
    case 'metronome-arc':
      return (
        <g className="rk-accent-pop" stroke="#C29B78" strokeWidth="2" strokeLinecap="round" fill="none">
          <path d="M46 18 Q 80 6, 114 18" strokeDasharray="3 4" />
          <circle cx="80" cy="64" r="3" fill="#7BB33B" stroke="#111410" strokeWidth="1.5" />
        </g>
      );
    case 'expand-arrows':
      return (
        <g className="rk-accent-pop" stroke="#7BB33B" strokeWidth="2.1" strokeLinecap="round" fill="none">
          <path d="M26 20 L18 14 M18 14 L25 14 M18 14 L18 21" />
          <path d="M134 20 L142 14 M142 14 L135 14 M142 14 L142 21" />
          <path d="M26 60 L18 66 M18 66 L25 66 M18 66 L18 59" />
          <path d="M134 60 L142 66 M142 66 L135 66 M142 66 L142 59" />
        </g>
      );
    case 'ceiling-over':
      return (
        <g className="rk-accent-pop" stroke="#42281D" strokeWidth="2" strokeLinecap="round" fill="none">
          <line x1="24" y1="48" x2="136" y2="48" strokeDasharray="4 4" />
          <polyline points="74,14 80,8 86,14" stroke="#7BB33B" />
        </g>
      );
    case 'ceiling-under':
      return (
        <g className="rk-accent-pop" stroke="#0284C7" strokeWidth="2" strokeLinecap="round" fill="none">
          <line x1="24" y1="20" x2="136" y2="20" />
          <polyline points="74,64 80,70 86,64" />
        </g>
      );
    case 'self-loop':
      return (
        <g className="rk-accent-pop" stroke="#7BB33B" strokeWidth="2" strokeLinecap="round" fill="none">
          <path d="M40 20 C 58 6, 102 6, 120 20" />
          <path d="M120 60 C 102 74, 58 74, 40 60" stroke="#42281D" />
          <polyline points="45,14 39,20 46,23" />
          <polyline points="115,66 121,60 114,57" stroke="#42281D" />
        </g>
      );
    case 'barrier-push':
      return (
        <g className="rk-accent-pop" stroke="#DC2626" strokeWidth="2.4" strokeLinecap="round" fill="none">
          <line x1="80" y1="14" x2="80" y2="66" />
        </g>
      );
    case 'unite-rings':
      return (
        <g className="rk-accent-pulse-ring" stroke="#7BB33B" strokeWidth="2" fill="none">
          <circle cx="68" cy="40" r="18" opacity="0.7" />
          <circle cx="92" cy="40" r="18" opacity="0.7" />
        </g>
      );
    case 'equals-rail':
      return (
        <g className="rk-accent-pop" stroke="#7BB33B" strokeWidth="2" strokeLinecap="round" fill="none">
          <line x1="26" y1="60" x2="134" y2="60" />
          <line x1="26" y1="66" x2="134" y2="66" opacity="0.6" />
        </g>
      );
    case 'clamp-jaws':
      return (
        <g className="rk-accent-pop" stroke="#42281D" strokeWidth="2.2" strokeLinecap="round" fill="none">
          <path d="M36 22 L46 40 L36 58" />
          <path d="M124 22 L114 40 L124 58" />
        </g>
      );
    case 'lead-arrow':
      return (
        <g className="rk-accent-slide-right" stroke="#7BB33B" strokeWidth="2.2" strokeLinecap="round" fill="none">
          <line x1="30" y1="64" x2="132" y2="64" />
          <polyline points="124,59 133,64 124,69" />
        </g>
      );
    case 'hold-brackets':
      return (
        <g className="rk-accent-pop" stroke="#42281D" strokeWidth="2.2" strokeLinecap="round" fill="none">
          <path d="M34 18 L26 18 L26 62 L34 62" />
          <path d="M126 18 L134 18 L134 62 L126 62" />
        </g>
      );
    case 'craft-sparks':
      return (
        <g className="rk-accent-pop" stroke="#F59E0B" strokeWidth="2.2" strokeLinecap="round" fill="none">
          <line x1="72" y1="10" x2="72" y2="18" />
          <line x1="62" y1="14" x2="66" y2="20" />
          <line x1="82" y1="14" x2="78" y2="20" />
        </g>
      );
    case 'multi-dots':
      return (
        <g className="rk-accent-pop" fill="#7BB33B">
          <circle cx="32" cy="18" r="3" />
          <circle cx="80" cy="10" r="3" fill="#0284C7" />
          <circle cx="128" cy="18" r="3" />
          <circle cx="38" cy="64" r="2.5" fill="#42281D" />
          <circle cx="122" cy="64" r="2.5" fill="#42281D" />
        </g>
      );
    case 'puddle-wave':
      return (
        <g className="rk-accent-pop" stroke="#0284C7" strokeWidth="2.2" strokeLinecap="round" fill="none">
          <path d="M22 64 Q 52 56, 80 64 T 138 64" />
        </g>
      );
    case 'slope-ramp':
      return (
        <g className="rk-accent-pop" stroke="#C29B78" strokeWidth="2.2" strokeLinecap="round" fill="none">
          <line x1="24" y1="36" x2="136" y2="66" />
        </g>
      );
    case 'wander-loop':
      return (
        <g className="rk-accent-pop" stroke="#C29B78" strokeWidth="1.9" strokeDasharray="4 4" fill="none">
          <path d="M26 58 C 44 12, 82 68, 102 20 S 134 54, 140 34" />
        </g>
      );
    case 'cinch-band':
      return (
        <g className="rk-accent-pop" stroke="#42281D" strokeWidth="2" strokeLinecap="round" fill="none">
          <path d="M36 16 L44 40 L36 64" />
          <path d="M124 16 L116 40 L124 64" />
          <line x1="22" y1="40" x2="44" y2="40" stroke="#7BB33B" />
          <line x1="116" y1="40" x2="138" y2="40" stroke="#7BB33B" />
        </g>
      );
    case 'breath-plume':
      return (
        <g className="rk-accent-pop" stroke="#0284C7" strokeWidth="2" strokeLinecap="round" fill="none" opacity="0.75">
          <path d="M56 18 Q 80 6, 104 18" strokeDasharray="3 3" />
        </g>
      );
    case 'echo-arc':
      return (
        <g className="rk-accent-pulse-ring" stroke="#7BB33B" strokeWidth="2" strokeLinecap="round" fill="none">
          <path d="M64 16 Q 92 6, 118 20" strokeDasharray="4 3" />
          <polyline points="111,19 119,20 116,13" />
        </g>
      );
    case 'touch-ring':
      return (
        <g className="rk-accent-pulse-ring" stroke="#7BB33B" strokeWidth="2" fill="none">
          <circle cx="80" cy="40" r="16" strokeDasharray="4 3" />
        </g>
      );
    case 'sun-rays':
      return (
        <g className="rk-accent-pop" stroke="#F59E0B" strokeWidth="2.1" strokeLinecap="round" fill="none">
          <line x1="80" y1="6" x2="80" y2="14" />
          <line x1="56" y1="12" x2="62" y2="18" />
          <line x1="104" y1="12" x2="98" y2="18" />
          <line x1="42" y1="26" x2="50" y2="30" />
          <line x1="118" y1="26" x2="110" y2="30" />
        </g>
      );
    case 'candle-flame':
      return (
        <g className="rk-accent-pop" fill="#F59E0B" stroke="#D97706" strokeWidth="1.5">
          <path d="M80 6 C 85 12, 85 18, 80 20 C 75 18, 75 12, 80 6 Z" />
        </g>
      );
    case 'heart-outline':
      return (
        <g className="rk-accent-pulse-ring" stroke="#DC2626" strokeWidth="1.9" fill="none" opacity="0.75">
          <path d="M80 64 C 54 48, 44 26, 60 18 C 70 13, 78 20, 80 26 C 82 20, 90 13, 100 18 C 116 26, 106 48, 80 64 Z" />
        </g>
      );
    case 'halo-crown':
      return (
        <g className="rk-accent-pop" stroke="#F59E0B" strokeWidth="2" fill="none">
          <ellipse cx="80" cy="14" rx="22" ry="5" />
        </g>
      );
    case 'name-tag':
      return (
        <g className="rk-accent-pop" stroke="#42281D" strokeWidth="1.8" fill="none">
          <rect x="28" y="14" width="104" height="52" rx="8" strokeDasharray="5 3" />
        </g>
      );
    case 'alert-ping':
      return (
        <g className="rk-accent-pop" stroke="#D97706" strokeWidth="2.4" strokeLinecap="round" fill="none">
          <line x1="80" y1="6" x2="80" y2="15" />
          <circle cx="80" cy="20" r="1.5" fill="#D97706" />
        </g>
      );
    case 'calm-horizon':
      return (
        <g className="rk-accent-pop" stroke="#0284C7" strokeWidth="2" strokeLinecap="round" fill="none" opacity="0.8">
          <line x1="24" y1="62" x2="136" y2="62" />
        </g>
      );
    case 'fold-crease':
      return (
        <g className="rk-accent-pop" stroke="#C29B78" strokeWidth="2" strokeDasharray="3 3" fill="none">
          <line x1="80" y1="12" x2="80" y2="68" />
        </g>
      );
    case 'uplift-arrows':
      return (
        <g className="rk-accent-pop" stroke="#7BB33B" strokeWidth="2" strokeLinecap="round" fill="none">
          <path d="M46 24 L46 10 M41 15 L46 10 L51 15" />
          <path d="M114 24 L114 10 M109 15 L114 10 L119 15" />
        </g>
      );
    case 'dashed-void':
      return (
        <g className="rk-accent-pulse-ring" stroke="#62685E" strokeWidth="1.9" strokeDasharray="4 4" fill="none">
          <circle cx="80" cy="40" r="18" />
        </g>
      );
    case 'pan-horizon':
      return (
        <g className="rk-accent-pop" stroke="#0284C7" strokeWidth="2" strokeLinecap="round" fill="none">
          <path d="M18 58 Q 80 72, 142 58" />
          <polyline points="24,54 17,58 22,63" />
          <polyline points="136,54 143,58 138,63" />
        </g>
      );
    case 'crown-top':
      return (
        <g className="rk-accent-pop" stroke="#D97706" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="#FEF3C7">
          <polygon points="62,16 66,7 74,13 80,5 86,13 94,7 98,16" />
        </g>
      );
    case 'anvil-hit':
      return (
        <g className="rk-accent-pop" stroke="#42281D" strokeWidth="2.1" strokeLinecap="round" fill="none">
          <line x1="80" y1="6" x2="80" y2="18" />
          <polyline points="75,14 80,19 85,14" />
          <line x1="34" y1="62" x2="126" y2="62" stroke="#111410" strokeWidth="2.8" />
        </g>
      );
    case 'flatline-ecg':
      return (
        <g className="rk-accent-pop" stroke="#62685E" strokeWidth="2" strokeLinecap="round" fill="none" opacity="0.8">
          <line x1="22" y1="62" x2="138" y2="62" />
        </g>
      );
    case 'veil-hide':
      return (
        <g className="rk-accent-pop" stroke="#62685E" strokeWidth="2" strokeDasharray="4 3" fill="#EFE8DF" opacity="0.6">
          <rect x="24" y="20" width="112" height="44" rx="8" />
        </g>
      );
    case 'sting-spikes':
      return (
        <g className="rk-accent-pop" stroke="#DC2626" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none">
          <polyline points="50,18 55,9 60,18" />
          <polyline points="75,16 80,6 85,16" />
          <polyline points="100,18 105,9 110,18" />
        </g>
      );
    case 'question-mark':
      return (
        <g className="rk-accent-pop" stroke="#0284C7" strokeWidth="2.1" strokeLinecap="round" fill="none">
          <path d="M74 11 C 74 5, 86 5, 86 11 C 86 15, 80 15, 80 19" />
          <circle cx="80" cy="23" r="1.2" fill="#0284C7" />
        </g>
      );
    case 'hush-line':
      return (
        <g className="rk-accent-pop" stroke="#62685E" strokeWidth="2.4" strokeLinecap="round" fill="none">
          <line x1="80" y1="14" x2="80" y2="66" opacity="0.7" />
        </g>
      );
    case 'orbit-year':
      return (
        <g className="rk-accent-pulse-ring" stroke="#7BB33B" strokeWidth="1.9" strokeDasharray="5 4" fill="none">
          <ellipse cx="80" cy="40" rx="46" ry="24" />
        </g>
      );
    case 'blame-arrow':
      return (
        <g className="rk-accent-slide-right" stroke="#DC2626" strokeWidth="2.2" strokeLinecap="round" fill="none">
          <line x1="42" y1="14" x2="108" y2="14" />
          <polyline points="102,9 109,14 102,19" />
        </g>
      );
    case 'aim-target':
      return (
        <g className="rk-accent-pulse-ring" stroke="#7BB33B" strokeWidth="1.9" fill="none">
          <circle cx="136" cy="40" r="11" />
          <circle cx="136" cy="40" r="5" />
          <circle cx="136" cy="40" r="1.8" fill="#7BB33B" />
        </g>
      );
    case 'leap-arc':
      return (
        <g className="rk-accent-pop" stroke="#7BB33B" strokeWidth="2" strokeDasharray="4 3" fill="none">
          <path d="M26 56 Q 80 8, 134 52" />
          <polyline points="128,47 135,53 127,54" />
        </g>
      );
    case 'peri-ring':
      return (
        <g className="rk-accent-pulse-ring" stroke="#0284C7" strokeWidth="1.9" strokeDasharray="5 3" fill="none">
          <rect x="22" y="12" width="116" height="56" rx="28" />
        </g>
      );
    case 'down-arrow':
      return (
        <g className="rk-accent-pop" stroke="#42281D" strokeWidth="2.1" strokeLinecap="round" fill="none">
          <line x1="80" y1="14" x2="80" y2="66" />
          <polyline points="73,59 80,67 87,59" />
        </g>
      );
    case 'speed-lines-left':
      return (
        <g className="rk-accent-slide-left" stroke="#0284C7" strokeWidth="2.2" strokeLinecap="round" fill="none">
          <line x1="114" y1="28" x2="138" y2="28" />
          <line x1="110" y1="40" x2="144" y2="40" />
          <line x1="116" y1="52" x2="136" y2="52" />
        </g>
      );
    case 'aroma-swirl':
      return (
        <g className="rk-accent-pop" stroke="#7BB33B" strokeWidth="2" strokeLinecap="round" fill="none">
          <path d="M58 22 C 53 14, 65 12, 60 5" />
          <path d="M80 20 C 75 12, 87 10, 82 4" stroke="#D97706" />
          <path d="M102 22 C 97 14, 109 12, 104 5" />
        </g>
      );
    case 'shadow-canopy':
      return (
        <g className="rk-accent-pop" stroke="#62685E" strokeWidth="2" fill="#E7E5E4" opacity="0.65">
          <path d="M24 22 Q 80 6, 136 22 L 136 32 Q 80 18, 24 32 Z" />
        </g>
      );
    case 'pierce-point':
      return (
        <g className="rk-accent-slide-right" stroke="#DC2626" strokeWidth="2.2" strokeLinecap="round" fill="none">
          <line x1="26" y1="40" x2="128" y2="40" />
          <polyline points="120,34 129,40 120,46" />
        </g>
      );
    default:
      return null;
  }
}

export default function RootKineticStage({
  morpheme,
  size = 'md',
  trigger = 'auto', // 'auto' | 'hover' | 'manual'
  loop = false,
  speed = 1,
  showAccents = true,
  showCaption = false,
  showReplay = true,
  fullWidth = false,
  reducedMotionOverride = false,
  externalPlayNonce = 0,
  className = '',
}) {
  const config = getRootAnimationConfig(morpheme);
  const [cycleKey, setCycleKey] = useState(1);
  const [isPlaying, setIsPlaying] = useState(trigger === 'auto' || loop);

  const replay = useCallback(() => {
    setIsPlaying(true);
    setCycleKey((k) => k + 1);
  }, []);

  useEffect(() => {
    const shouldPlay = trigger === 'auto' || loop;
    setIsPlaying(shouldPlay);
    if (shouldPlay) {
      setCycleKey((k) => k + 1);
    }
  }, [morpheme, trigger, loop]);

  useEffect(() => {
    if (externalPlayNonce > 0) {
      replay();
    }
  }, [externalPlayNonce, replay]);

  useEffect(() => {
    if (loop) {
      setIsPlaying(true);
    }
  }, [loop]);

  if (!config) {
    return null;
  }

  const sizeSpec = SIZE_CLASSES[size] || SIZE_CLASSES.md;
  const effectiveDuration = Math.max(400, Math.round(config.durationMs / (speed || 1)));
  const isPendulum = config.preset === 'pendulum';
  const isHeartUnison = config.preset === 'heart-unison';
  const isExtraLongToken = config.letters.length >= 9;
  const isLongToken = config.letters.length >= 7;
  const letterScaleClass = isExtraLongToken
    ? sizeSpec.extraLongText
    : isLongToken
      ? sizeSpec.longText
      : sizeSpec.text;

  return (
    <div className={`${fullWidth ? 'flex flex-col items-stretch w-full' : 'inline-flex flex-col items-start'} gap-1.5 ${className}`}>
      <div
        role="button"
        tabIndex={0}
        onClick={(e) => {
          e.stopPropagation();
          replay();
        }}
        onMouseEnter={() => {
          if (trigger === 'hover') {
            replay();
          }
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            replay();
          }
        }}
        title="Click to replay root animation"
        className={`group relative select-none cursor-pointer rounded-2xl bg-[#FAFBF8] border border-stone-200/90 hover:border-[#7BB33B]/60 shadow-soft-xs hover:shadow-soft-sm flex items-center justify-center overflow-hidden transition-colors ${sizeSpec.box}`}
      >
        <div
          key={cycleKey}
          className="root-stage relative flex items-center justify-center w-full"
          data-playing={isPlaying ? 'true' : 'false'}
          data-loop={loop ? 'true' : 'false'}
          data-reduced-motion={reducedMotionOverride ? 'true' : 'false'}
          style={{
            '--root-dur': `${effectiveDuration}ms`,
          }}
        >
          {/* Optional geometric SVG accent layer */}
          {showAccents && config.accent && (
            <svg
              viewBox="0 0 160 80"
              aria-hidden="true"
              className="root-stage-accent absolute inset-0 w-full h-full overflow-visible"
              preserveAspectRatio="xMidYMid meet"
            >
              {renderGeometricAccent(config.accent)}
            </svg>
          )}

          {/* Animated Letter Actors */}
          <div
            className={`relative z-10 inline-flex items-baseline justify-center font-mono font-extrabold text-[#111410] ${letterScaleClass} ${
              isPendulum ? 'rk-preset-pendulum-letters' : ''
            } ${isHeartUnison ? 'rk-preset-heart-unison' : ''}`}
            aria-label={config.token}
          >
            {config.letters.map((letterObj, idx) => (
              <span
                key={`${letterObj.char}-${idx}`}
                className={`root-stage-letter rk-role-${letterObj.role}`}
              >
                {letterObj.char}
              </span>
            ))}
          </div>
        </div>

        {/* Subtle Replay Corner Pill */}
        {showReplay && (
          <span
            aria-hidden="true"
            className="absolute top-1.5 right-1.5 inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-white/90 border border-stone-200 text-[9px] font-mono font-bold uppercase text-stone-500 group-hover:text-[#2F441E] group-hover:border-[#7BB33B]/40 transition-colors"
          >
            {trigger === 'hover' && !isPlaying ? (
              <Play className="w-2.5 h-2.5" />
            ) : (
              <RotateCcw className="w-2.5 h-2.5" />
            )}
          </span>
        )}
      </div>

      {showCaption && config.caption && (
        <p className="text-[11px] font-sans text-stone-600 leading-snug">
          <span className="font-mono font-bold uppercase text-[#2F441E] mr-1.5">
            [{config.token}]
          </span>
          {config.caption}
        </p>
      )}
    </div>
  );
}
