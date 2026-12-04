import React, { useState, useEffect, useCallback } from 'react';
import { RotateCcw, Play } from 'lucide-react';
import { getAlphabetMouthConfig } from '../data/alphabetMouthAnimations';

function SagittalMouthGuide() {
  return (
    <g aria-hidden="true" opacity="0.55">
      {/* Subtle sagittal palate & jaw contour */}
      <path
        d="M 38 22 Q 86 6, 134 22"
        fill="none"
        stroke="#C29B78"
        strokeWidth="1.5"
        strokeDasharray="3 3"
      />
      <path
        d="M 38 98 Q 86 112, 134 98"
        fill="none"
        stroke="#C29B78"
        strokeWidth="1.5"
        strokeDasharray="3 3"
      />
      {/* Left Throat Zone */}
      <line x1="34" y1="24" x2="34" y2="96" stroke="#C29B78" strokeWidth="1.2" strokeDasharray="2 3" />
      <text
        x="8"
        y="62"
        fill="#62685E"
        fontSize="7.5"
        fontFamily="monospace"
        fontWeight="700"
        letterSpacing="0.06em"
      >
        THROAT
      </text>
      <path d="M 36 60 L 42 60 M 39.5 57.5 L 42 60 L 39.5 62.5" stroke="#C29B78" strokeWidth="1.3" fill="none" />

      {/* Right Lips Zone */}
      <line x1="138" y1="24" x2="138" y2="96" stroke="#C29B78" strokeWidth="1.2" strokeDasharray="2 3" />
      <text
        x="145"
        y="62"
        fill="#62685E"
        fontSize="7.5"
        fontFamily="monospace"
        fontWeight="700"
        letterSpacing="0.06em"
      >
        LIPS
      </text>
    </g>
  );
}

function renderLetterAndAirflow(letter, showAirflow) {
  const strokeCommon = {
    fill: 'none',
    stroke: '#111410',
    strokeWidth: '9.5',
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
  };

  switch (letter) {
    case 'A':
      return (
        <>
          <path d="M 60 95 L 88 23" {...strokeCommon} className="mouth-part am-a-throat-leg" />
          <path d="M 88 23 L 116 95" {...strokeCommon} className="mouth-part am-a-front-leg" />
          <path d="M 71 69 L 105 69" {...strokeCommon} className="mouth-part am-a-tongue-bar" />
          {showAirflow && (
            <g fill="none" stroke="#7BB33B" strokeWidth="2.4" strokeLinecap="round">
              <path d="M 64 54 Q 96 50, 146 52" className="am-airflow-stream" />
              <path d="M 62 80 Q 98 84, 150 78" className="am-airflow-stream" />
              <polyline points="142,48 148,52 142,56" className="am-expulsion-arc" />
              <polyline points="145,74 151,78 145,82" className="am-expulsion-arc" />
            </g>
          )}
        </>
      );

    case 'B':
      return (
        <>
          <path d="M 64 23 L 64 95" {...strokeCommon} className="mouth-part am-throat-push" />
          <path
            d="M 64 23 L 91 23 C 109 23, 109 57, 91 57 L 64 57"
            {...strokeCommon}
            className="mouth-part am-b-lip-upper"
          />
          <path
            d="M 64 57 L 91 57 C 113 57, 113 95, 91 95 L 64 95"
            {...strokeCommon}
            className="mouth-part am-b-lip-lower"
          />
          {showAirflow && (
            <g fill="none" stroke="#7BB33B" strokeWidth="2.5" strokeLinecap="round">
              <path d="M 118 45 C 129 51, 129 63, 118 69" className="am-expulsion-arc" />
              <line x1="124" y1="57" x2="150" y2="57" className="am-airflow-stream" />
              <line x1="122" y1="47" x2="144" y2="41" className="am-airflow-stream" />
              <line x1="122" y1="67" x2="144" y2="73" className="am-airflow-stream" />
            </g>
          )}
        </>
      );

    case 'C':
      return (
        <>
          <path
            d="M 114 34 C 105 23, 93 21, 82 22 C 62 24, 56 42, 56 59 C 56 76, 62 94, 82 96 C 93 97, 105 95, 114 84"
            {...strokeCommon}
            className="mouth-part am-c-mouth"
          />
          {showAirflow && (
            <g fill="none" stroke="#0284C7" strokeWidth="2.4" strokeLinecap="round">
              <path d="M 68 46 Q 102 42, 146 46" className="am-airflow-stream" />
              <path d="M 64 59 Q 104 59, 152 59" className="am-airflow-stream" />
              <path d="M 68 72 Q 102 76, 146 72" className="am-airflow-stream" />
            </g>
          )}
        </>
      );

    case 'D':
      return (
        <>
          <path d="M 64 23 L 64 95" {...strokeCommon} className="mouth-part am-throat-push" />
          <path
            d="M 64 23 L 83 23 C 113 23, 117 45, 117 59 C 117 73, 113 95, 83 95 L 64 95"
            {...strokeCommon}
            className="mouth-part am-d-expel-curve"
          />
          {showAirflow && (
            <g fill="none" stroke="#7BB33B" strokeWidth="2.5" strokeLinecap="round">
              <path d="M 124 38 C 136 48, 136 70, 124 80" className="am-expulsion-arc" />
              <path d="M 132 32 C 147 45, 147 73, 132 86" className="am-expulsion-arc" opacity="0.7" />
              <line x1="126" y1="59" x2="152" y2="59" className="am-airflow-stream" />
            </g>
          )}
        </>
      );

    case 'E':
      return (
        <>
          <path d="M 64 23 L 64 95" {...strokeCommon} className="mouth-part am-e-throat-stem" />
          <path d="M 64 24 L 111 24" {...strokeCommon} className="mouth-part am-e-palate-roof" />
          <path d="M 64 58 L 103 58" {...strokeCommon} className="mouth-part am-e-tongue-mid" />
          <path d="M 64 94 L 113 94" {...strokeCommon} className="mouth-part am-e-jaw-base" />
          {showAirflow && (
            <g fill="none" stroke="#7BB33B" strokeWidth="2.4" strokeLinecap="round">
              <path d="M 74 37 L 148 35" className="am-airflow-stream" />
              <path d="M 74 77 L 142 77" className="am-airflow-stream" opacity="0.65" />
              <polyline points="142,31 149,35 142,39" className="am-expulsion-arc" />
              <polyline points="137,73 143,77 137,81" className="am-expulsion-arc" opacity="0.65" />
            </g>
          )}
        </>
      );

    case 'F':
      return (
        <>
          <path d="M 64 23 L 64 95" {...strokeCommon} className="mouth-part am-throat-brace" />
          <path d="M 64 24 L 111 24" {...strokeCommon} className="mouth-part am-f-upper-teeth" />
          <path d="M 64 58 L 101 58" {...strokeCommon} className="mouth-part am-f-lower-lip" />
          {showAirflow && (
            <g fill="none" stroke="#0284C7" strokeWidth="2.4" strokeLinecap="round">
              <line x1="94" y1="41" x2="152" y2="41" className="am-airflow-stream" />
              <line x1="106" y1="35" x2="146" y2="33" className="am-airflow-stream" opacity="0.7" />
              <line x1="106" y1="47" x2="146" y2="49" className="am-airflow-stream" opacity="0.7" />
            </g>
          )}
        </>
      );

    case 'G':
      return (
        <>
          <path
            d="M 111 33 C 102 22, 91 21, 80 22 C 62 24, 56 42, 56 59 C 56 76, 62 94, 82 96 C 95 97, 108 92, 113 82 L 113 62"
            {...strokeCommon}
            className="mouth-part am-g-curve"
          />
          <path d="M 90 62 L 113 62" {...strokeCommon} className="mouth-part am-g-velar-latch" />
          {showAirflow && (
            <g fill="none" stroke="#7BB33B" strokeWidth="2.5" strokeLinecap="round">
              <path d="M 121 48 C 131 55, 131 69, 121 76" className="am-expulsion-arc" />
              <line x1="124" y1="62" x2="152" y2="62" className="am-airflow-stream" />
            </g>
          )}
        </>
      );

    case 'H':
      return (
        <>
          <path d="M 62 23 L 62 95" {...strokeCommon} className="mouth-part am-throat-push" />
          <path d="M 62 59 L 114 59" {...strokeCommon} className="mouth-part am-h-bridge" />
          <path d="M 114 23 L 114 95" {...strokeCommon} className="mouth-part am-h-front-wall" />
          {showAirflow && (
            <g fill="none" stroke="#0284C7" strokeWidth="2.4" strokeLinecap="round">
              <path d="M 70 43 L 150 43" className="am-airflow-stream" />
              <path d="M 70 75 L 150 75" className="am-airflow-stream" />
            </g>
          )}
        </>
      );

    case 'I':
      return (
        <>
          <path d="M 74 24 L 102 24" {...strokeCommon} className="mouth-part am-e-palate-roof" />
          <path d="M 88 24 L 88 94" {...strokeCommon} className="mouth-part am-i-column" />
          <path d="M 74 94 L 102 94" {...strokeCommon} className="mouth-part am-e-jaw-base" />
          {showAirflow && (
            <g fill="none" stroke="#7BB33B" strokeWidth="2.3" strokeLinecap="round">
              <path d="M 96 42 L 148 40" className="am-airflow-stream" />
              <polyline points="142,36 149,40 142,44" className="am-expulsion-arc" />
            </g>
          )}
        </>
      );

    case 'J':
      return (
        <>
          <path d="M 72 24 L 108 24" {...strokeCommon} className="mouth-part am-throat-brace" />
          <path
            d="M 96 24 L 96 74 C 96 93, 72 98, 62 84"
            {...strokeCommon}
            className="mouth-part am-j-scoop"
          />
          {showAirflow && (
            <g fill="none" stroke="#7BB33B" strokeWidth="2.4" strokeLinecap="round">
              <path d="M 102 68 Q 124 68, 148 52" className="am-airflow-stream" />
              <polyline points="142,50 149,51 146,58" className="am-expulsion-arc" />
            </g>
          )}
        </>
      );

    case 'K':
      return (
        <>
          <path d="M 62 23 L 62 95" {...strokeCommon} className="mouth-part am-throat-brace" />
          <path d="M 66 59 L 112 24" {...strokeCommon} className="mouth-part am-k-arm-up" />
          <path d="M 66 59 L 112 94" {...strokeCommon} className="mouth-part am-k-arm-down" />
          {showAirflow && (
            <g fill="none" stroke="#0284C7" strokeWidth="2.5" strokeLinecap="round">
              <path d="M 116 44 C 127 52, 127 66, 116 74" className="am-expulsion-arc" />
              <line x1="122" y1="59" x2="152" y2="59" className="am-airflow-stream" />
              <line x1="118" y1="49" x2="144" y2="41" className="am-airflow-stream" />
              <line x1="118" y1="69" x2="144" y2="77" className="am-airflow-stream" />
            </g>
          )}
        </>
      );

    case 'L':
      return (
        <>
          <path d="M 66 23 L 66 95" {...strokeCommon} className="mouth-part am-throat-push" />
          <path d="M 66 94 L 114 94" {...strokeCommon} className="mouth-part am-l-tongue-tip" />
          {showAirflow && (
            <g fill="none" stroke="#7BB33B" strokeWidth="2.4" strokeLinecap="round">
              <path d="M 76 52 Q 112 46, 148 52" className="am-airflow-stream" />
              <path d="M 76 74 Q 112 80, 148 72" className="am-airflow-stream" />
            </g>
          )}
        </>
      );

    case 'M':
      return (
        <>
          <path d="M 56 95 L 56 23" {...strokeCommon} className="mouth-part am-throat-hum" />
          <path d="M 56 23 L 88 70 L 120 23" {...strokeCommon} className="mouth-part am-m-center-v" />
          <path d="M 120 23 L 120 95" {...strokeCommon} className="mouth-part am-m-lip-seal-right" />
          {showAirflow && (
            <g fill="none" stroke="#7BB33B" strokeWidth="2.4" strokeLinecap="round">
              <path d="M 76 19 C 76 10, 84 8, 84 2" className="am-nasal-up" />
              <path d="M 98 19 C 98 10, 106 8, 106 2" className="am-nasal-up" />
              <polyline points="80,6 84,1 88,6" className="am-nasal-up" />
              <polyline points="102,6 106,1 110,6" className="am-nasal-up" />
            </g>
          )}
        </>
      );

    case 'N':
      return (
        <>
          <path d="M 58 95 L 58 23" {...strokeCommon} className="mouth-part am-throat-hum" />
          <path d="M 58 23 L 114 95" {...strokeCommon} className="mouth-part am-n-seal" />
          <path d="M 114 95 L 114 23" {...strokeCommon} className="mouth-part am-n-front-wall" />
          {showAirflow && (
            <g fill="none" stroke="#7BB33B" strokeWidth="2.4" strokeLinecap="round">
              <path d="M 78 19 C 78 10, 86 8, 86 2" className="am-nasal-up" />
              <path d="M 98 19 C 98 10, 106 8, 106 2" className="am-nasal-up" />
              <polyline points="82,6 86,1 90,6" className="am-nasal-up" />
              <polyline points="102,6 106,1 110,6" className="am-nasal-up" />
            </g>
          )}
        </>
      );

    case 'O':
      return (
        <>
          <path
            d="M 88 22 C 110 22, 118 40, 118 59 C 118 78, 110 96, 88 96 C 66 96, 58 78, 58 59 C 58 40, 66 22, 88 22 Z"
            {...strokeCommon}
            className="mouth-part am-o-ring"
          />
          {showAirflow && (
            <g fill="none" stroke="#7BB33B" strokeWidth="2.4" strokeLinecap="round">
              <line x1="74" y1="59" x2="152" y2="59" className="am-airflow-stream" />
              <path d="M 122 44 C 132 52, 132 66, 122 74" className="am-expulsion-arc" />
            </g>
          )}
        </>
      );

    case 'P':
      return (
        <>
          <path d="M 66 23 L 66 60" {...strokeCommon} className="mouth-part am-throat-brace" />
          <path d="M 66 60 L 66 95" {...strokeCommon} className="mouth-part am-p-jaw-drop" />
          <path
            d="M 66 23 L 94 23 C 115 23, 115 60, 94 60 L 66 60"
            {...strokeCommon}
            className="mouth-part am-p-top-bowl"
          />
          {showAirflow && (
            <g fill="none" stroke="#0284C7" strokeWidth="2.5" strokeLinecap="round">
              <path d="M 119 29 C 129 36, 129 47, 119 54" className="am-expulsion-arc" />
              <line x1="126" y1="41" x2="152" y2="41" className="am-airflow-stream" />
              <line x1="124" y1="33" x2="144" y2="27" className="am-airflow-stream" />
              <line x1="124" y1="49" x2="144" y2="55" className="am-airflow-stream" />
            </g>
          )}
        </>
      );

    case 'Q':
      return (
        <>
          <path
            d="M 86 22 C 107 22, 115 39, 115 57 C 115 75, 107 92, 86 92 C 65 92, 57 75, 57 57 C 57 39, 65 22, 86 22 Z"
            {...strokeCommon}
            className="mouth-part am-q-ring"
          />
          <path d="M 94 74 L 120 98" {...strokeCommon} className="mouth-part am-q-tail" />
          {showAirflow && (
            <g fill="none" stroke="#7BB33B" strokeWidth="2.4" strokeLinecap="round">
              <line x1="112" y1="84" x2="150" y2="96" className="am-airflow-stream" />
              <polyline points="143,89 151,96 141,98" className="am-expulsion-arc" />
            </g>
          )}
        </>
      );

    case 'R':
      return (
        <>
          <path d="M 64 23 L 64 95" {...strokeCommon} className="mouth-part am-throat-push" />
          <path
            d="M 64 23 L 91 23 C 111 23, 111 58, 91 58 L 64 58"
            {...strokeCommon}
            className="mouth-part am-r-curl"
          />
          <path d="M 88 58 L 114 95" {...strokeCommon} className="mouth-part am-r-leg" />
          {showAirflow && (
            <g fill="none" stroke="#7BB33B" strokeWidth="2.4" strokeLinecap="round">
              <path d="M 114 66 Q 132 58, 150 68" className="am-airflow-stream" />
              <polyline points="145,63 151,68 144,71" className="am-expulsion-arc" />
            </g>
          )}
        </>
      );

    case 'S':
      return (
        <>
          <path
            d="M 109 31 C 101 21, 74 20, 68 35 C 62 50, 113 54, 111 76 C 109 94, 76 97, 64 85"
            {...strokeCommon}
            className="mouth-part am-s-blade"
          />
          {showAirflow && (
            <g fill="none" stroke="#0284C7" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
              <polyline
                points="113,44 123,39 131,48 140,40 149,47 156,42"
                className="am-airflow-stream"
              />
              <polyline
                points="114,68 124,63 132,72 142,64 152,70"
                className="am-airflow-stream"
              />
            </g>
          )}
        </>
      );

    case 'T':
      return (
        <>
          <path d="M 58 24 L 118 24" {...strokeCommon} className="mouth-part am-t-roof" />
          <path d="M 88 24 L 88 95" {...strokeCommon} className="mouth-part am-t-release" />
          {showAirflow && (
            <g fill="none" stroke="#0284C7" strokeWidth="2.5" strokeLinecap="round">
              <path d="M 120 38 C 131 46, 131 60, 120 68" className="am-expulsion-arc" />
              <line x1="124" y1="53" x2="152" y2="53" className="am-airflow-stream" />
            </g>
          )}
        </>
      );

    case 'U':
      return (
        <>
          <path
            d="M 60 23 L 60 66 C 60 88, 72 96, 88 96"
            {...strokeCommon}
            className="mouth-part am-u-trough"
          />
          <path
            d="M 88 96 C 104 96, 116 88, 116 66 L 116 23"
            {...strokeCommon}
            className="mouth-part am-u-lip-exit"
          />
          {showAirflow && (
            <g fill="none" stroke="#7BB33B" strokeWidth="2.4" strokeLinecap="round">
              <path d="M 74 52 Q 110 56, 148 42" className="am-airflow-stream" />
              <polyline points="142,40 149,42 145,48" className="am-expulsion-arc" />
            </g>
          )}
        </>
      );

    case 'V':
      return (
        <>
          <path d="M 58 24 L 88 95" {...strokeCommon} className="mouth-part am-v-left" />
          <path d="M 118 24 L 88 95" {...strokeCommon} className="mouth-part am-v-right" />
          {showAirflow && (
            <g fill="none" stroke="#7BB33B" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
              <polyline
                points="106,52 118,48 126,55 136,48 148,53"
                className="am-airflow-stream"
              />
            </g>
          )}
        </>
      );

    case 'W':
      return (
        <>
          <path
            d="M 50 24 L 68 94 L 88 46 L 108 94 L 126 24"
            {...strokeCommon}
            className="mouth-part am-w-lips"
          />
          {showAirflow && (
            <g fill="none" stroke="#7BB33B" strokeWidth="2.4" strokeLinecap="round">
              <path d="M 118 44 Q 134 42, 152 44" className="am-airflow-stream" />
              <path d="M 118 62 Q 136 62, 154 62" className="am-airflow-stream" />
            </g>
          )}
        </>
      );

    case 'X':
      return (
        <>
          <path d="M 62 24 L 114 95" {...strokeCommon} className="mouth-part am-x-arm-1" />
          <path d="M 114 24 L 62 95" {...strokeCommon} className="mouth-part am-x-arm-2" />
          {showAirflow && (
            <g fill="none" stroke="#0284C7" strokeWidth="2.5" strokeLinecap="round">
              <line x1="118" y1="50" x2="148" y2="42" className="am-airflow-stream" />
              <line x1="118" y1="68" x2="148" y2="76" className="am-airflow-stream" />
              <path d="M 118 44 C 128 52, 128 66, 118 74" className="am-expulsion-arc" />
            </g>
          )}
        </>
      );

    case 'Y':
      return (
        <>
          <path d="M 58 24 L 88 58 L 118 24" {...strokeCommon} className="mouth-part am-y-fork" />
          <path d="M 88 58 L 88 95" {...strokeCommon} className="mouth-part am-y-stem" />
          {showAirflow && (
            <g fill="none" stroke="#7BB33B" strokeWidth="2.4" strokeLinecap="round">
              <path d="M 96 48 Q 124 44, 150 32" className="am-airflow-stream" />
              <polyline points="143,31 151,32 147,39" className="am-expulsion-arc" />
            </g>
          )}
        </>
      );

    case 'Z':
      return (
        <>
          <path d="M 60 24 L 114 24" {...strokeCommon} className="mouth-part am-z-frame" />
          <path d="M 114 24 L 60 94" {...strokeCommon} className="mouth-part am-z-blade" />
          <path d="M 60 94 L 114 94" {...strokeCommon} className="mouth-part am-z-frame" />
          {showAirflow && (
            <g fill="none" stroke="#7BB33B" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
              <polyline
                points="114,50 124,45 132,54 141,46 150,53 157,48"
                className="am-airflow-stream"
              />
              <polyline
                points="114,72 124,67 132,76 141,68 150,75"
                className="am-airflow-stream"
              />
            </g>
          )}
        </>
      );

    default:
      return null;
  }
}

const MOUTH_SIZE_CLASSES = {
  sm: {
    box: 'px-2 py-1.5 rounded-xl',
    svg: 'w-full max-w-[128px] h-20',
  },
  md: {
    box: 'px-3 py-2 rounded-2xl',
    svg: 'w-full max-w-[180px] h-24',
  },
  lg: {
    box: 'px-3 py-2 rounded-2xl',
    svg: 'w-full max-w-[240px] h-32',
  },
};

export default function AlphabetMouthStage({
  letter,
  size = 'lg', // 'sm' | 'md' | 'lg'
  trigger = 'auto', // 'auto' | 'hover' | 'manual'
  loop = false,
  speed = 1,
  showGuide = true,
  showAirflow = true,
  showReplay = true,
  reducedMotionOverride = false,
  externalPlayNonce = 0,
  className = '',
}) {
  const config = getAlphabetMouthConfig(letter);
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
  }, [letter, trigger, loop]);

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

  if (!config) return null;

  const sizeSpec = MOUTH_SIZE_CLASSES[size] || MOUTH_SIZE_CLASSES.lg;
  const effectiveDuration = Math.max(450, Math.round(config.durationMs / (speed || 1)));

  return (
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
      title={`Click to replay letter ${config.letter} mouth diagram`}
      className={`group relative select-none cursor-pointer bg-[#FAFBF8] border border-stone-200/90 hover:border-[#7BB33B]/60 shadow-soft-xs hover:shadow-soft-sm flex items-center justify-center overflow-hidden transition-colors ${sizeSpec.box} ${className}`}
    >
      <div
        key={cycleKey}
        className="mouth-stage w-full flex items-center justify-center"
        data-playing={isPlaying ? 'true' : 'false'}
        data-loop={loop ? 'true' : 'false'}
        data-reduced-motion={reducedMotionOverride ? 'true' : 'false'}
        style={{ '--mouth-dur': `${effectiveDuration}ms` }}
      >
        <svg
          viewBox="0 0 180 120"
          className={`${sizeSpec.svg} overflow-visible`}
          role="img"
          aria-label={`Capital letter ${config.letter} mouth articulation diagram`}
        >
          {showGuide && <SagittalMouthGuide />}
          {renderLetterAndAirflow(config.letter, showAirflow)}
        </svg>
      </div>

      {showReplay && (
        <span
          aria-hidden="true"
          className="absolute top-2 right-2 inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-white/90 border border-stone-200 text-[9px] font-mono font-bold uppercase text-stone-500 group-hover:text-[#2F441E] group-hover:border-[#7BB33B]/40 transition-colors"
        >
          {trigger === 'hover' && !isPlaying ? (
            <Play className="w-2.5 h-2.5" />
          ) : (
            <RotateCcw className="w-2.5 h-2.5" />
          )}
        </span>
      )}
    </div>
  );
}
