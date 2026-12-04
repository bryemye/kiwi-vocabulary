import React, { useState, useEffect, useMemo } from 'react';
import {
  ArrowLeft,
  Check,
  AlertTriangle,
  RotateCcw,
  Repeat,
  Wind,
  Copy,
  EyeOff,
  SlidersHorizontal,
  Trash2,
  Compass,
} from 'lucide-react';
import AlphabetMouthStage from './AlphabetMouthStage';
import { PROTOTYPE_ALPHABET_LIST } from '../data/alphabetMouthAnimations';

const QA_STORAGE_KEY = 'kiwi_alphabet_mouth_qa_v1';

function loadSavedQA() {
  try {
    const raw = localStorage.getItem(QA_STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch (e) {
    return {};
  }
}

export default function AlphabetMouthPrototypeGallery({ onBack, onOpenRootsGallery }) {
  const [playNonce, setPlayNonce] = useState(1);
  const [speed, setSpeed] = useState(1);
  const [loop, setLoop] = useState(false);
  const [showGuide, setShowGuide] = useState(true);
  const [showAirflow, setShowAirflow] = useState(true);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [filterStatus, setFilterStatus] = useState('ALL'); // 'ALL' | 'UNCHECKED' | 'APPROVED' | 'TWEAK'
  const [qaMap, setQaMap] = useState(loadSavedQA);
  const [copiedSummary, setCopiedSummary] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(QA_STORAGE_KEY, JSON.stringify(qaMap));
    } catch (e) {
      // Ignore storage quota errors
    }
  }, [qaMap]);

  const setStatus = (letter, status) => {
    setQaMap((prev) => ({
      ...prev,
      [letter]: {
        ...(prev[letter] || {}),
        status: prev[letter]?.status === status ? undefined : status,
      },
    }));
  };

  const setNote = (letter, note) => {
    setQaMap((prev) => ({
      ...prev,
      [letter]: {
        ...(prev[letter] || {}),
        note,
      },
    }));
  };

  const resetAllQa = () => {
    setQaMap({});
  };

  const counts = useMemo(() => {
    let approved = 0;
    let tweak = 0;
    PROTOTYPE_ALPHABET_LIST.forEach((item) => {
      const s = qaMap[item.letter]?.status;
      if (s === 'APPROVED') approved += 1;
      else if (s === 'TWEAK') tweak += 1;
    });
    return {
      total: PROTOTYPE_ALPHABET_LIST.length,
      approved,
      tweak,
      unchecked: PROTOTYPE_ALPHABET_LIST.length - approved - tweak,
    };
  }, [qaMap]);

  const filteredLetters = useMemo(() => {
    return PROTOTYPE_ALPHABET_LIST.filter((item) => {
      const s = qaMap[item.letter]?.status;
      if (filterStatus === 'APPROVED') return s === 'APPROVED';
      if (filterStatus === 'TWEAK') return s === 'TWEAK';
      if (filterStatus === 'UNCHECKED') return !s;
      return true;
    });
  }, [filterStatus, qaMap]);

  const handleCopySummary = async () => {
    const lines = [
      `# Alphabet Mouth Animation Review (${counts.approved}/${counts.total} approved, ${counts.tweak} need tweaks)`,
      '',
    ];
    PROTOTYPE_ALPHABET_LIST.forEach((item) => {
      const entry = qaMap[item.letter] || {};
      const badge =
        entry.status === 'APPROVED'
          ? '[PASS]'
          : entry.status === 'TWEAK'
            ? '[TWEAK]'
            : '[PENDING]';
      const notePart = entry.note?.trim() ? ` — ${entry.note.trim()}` : '';
      lines.push(`- ${badge} ${item.letter} (${item.phoneticLabel})${notePart}`);
    });
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopiedSummary(true);
      setTimeout(() => setCopiedSummary(false), 2000);
    } catch (e) {
      // Clipboard fallback ignored
    }
  };

  return (
    <div className="min-h-screen bg-[#FAFBF8] bg-grid-kiwi text-[#111410] font-sans pb-16">
      {/* Top Bar */}
      <div className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b-2 border-[#111410]">
        <div className="max-w-7xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-stone-50 border border-stone-300 text-xs font-bold shadow-soft-xs transition"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Kiwi</span>
            </button>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-base sm:text-lg font-extrabold tracking-tight">
                  Latin Alphabet Mouth Diagram Prototype
                </h1>
                <span className="text-[10px] font-mono font-bold uppercase px-2 py-0.5 rounded-full bg-[#EDF5E5] text-[#2F441E] border border-[#7BB33B]/40">
                  Complete A–Z · {counts.total} Letters
                </span>
              </div>
              <p className="text-xs text-[#62685E]">
                Sagittal vocal-tract cross-section: <strong>Left = Throat</strong> · <strong>Center = Tongue/Palate</strong> · <strong>Right = Lips &amp; Airflow</strong>.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {onOpenRootsGallery && (
              <button
                type="button"
                onClick={onOpenRootsGallery}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-stone-50 text-[#111410] border border-stone-300 text-xs font-bold transition"
              >
                                                                                                                                                                                                                <span>Root Animations (226)</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleCopySummary}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#EDF5E5] hover:bg-[#DCEDD0] text-[#2F441E] border border-[#7BB33B]/40 text-xs font-bold transition"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>{copiedSummary ? 'Copied Review!' : 'Copy Review Notes'}</span>
            </button>
            {(counts.approved > 0 || counts.tweak > 0) && (
              <button
                type="button"
                onClick={resetAllQa}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white hover:bg-rose-50 text-stone-500 hover:text-rose-700 border border-stone-200 text-xs font-semibold transition"
                title="Clear all saved review marks"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 pt-6 space-y-6">
        {/* Controls & QA Filter Toolbar */}
        <div className="bg-white border-2 border-[#111410] shadow-[4px_4px_0px_0px_#111410] rounded-2xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setPlayNonce((n) => n + 1)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#7BB33B] hover:bg-[#6FA334] text-white text-xs font-bold shadow-soft-xs transition"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Replay All</span>
            </button>

            <div className="inline-flex items-center rounded-xl border border-stone-200 bg-[#FAFBF8] p-0.5">
              <span className="px-2 text-[10px] font-mono font-bold uppercase text-[#62685E] flex items-center gap-1">
                <SlidersHorizontal className="w-3 h-3" />
                Speed
              </span>
              {[0.5, 1, 1.5].map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => {
                    setSpeed(s);
                    setPlayNonce((n) => n + 1);
                  }}
                  className={`px-2.5 py-1 rounded-lg text-xs font-mono font-bold transition ${
                    speed === s
                      ? 'bg-[#111410] text-white'
                      : 'text-stone-600 hover:bg-white'
                  }`}
                >
                  {s}x
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setLoop((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-bold transition ${
                loop
                  ? 'bg-[#EDF5E5] text-[#2F441E] border-[#7BB33B]'
                  : 'bg-white text-stone-700 border-stone-200 hover:bg-stone-50'
              }`}
            >
              <Repeat className="w-3.5 h-3.5" />
              <span>Loop: {loop ? 'ON' : 'OFF'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowGuide((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-bold transition ${
                showGuide
                  ? 'bg-[#EFE8DF] text-[#42281D] border-[#C29B78]'
                  : 'bg-white text-stone-600 border-stone-200 hover:bg-stone-50'
              }`}
              title="Toggle sagittal Throat / Palate / Lips guide diagram"
            >
              <Compass className="w-3.5 h-3.5" />
              <span>Mouth Guide: {showGuide ? 'ON' : 'OFF'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowAirflow((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-bold transition ${
                showAirflow
                  ? 'bg-sky-50 text-sky-900 border-sky-300'
                  : 'bg-white text-stone-600 border-stone-200 hover:bg-stone-50'
              }`}
            >
              <Wind className="w-3.5 h-3.5" />
              <span>Airflow: {showAirflow ? 'ON' : 'OFF'}</span>
            </button>

            <button
              type="button"
              onClick={() => setReducedMotion((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-bold transition ${
                reducedMotion
                  ? 'bg-amber-50 text-amber-900 border-amber-300'
                  : 'bg-white text-stone-600 border-stone-200 hover:bg-stone-50'
              }`}
            >
              <EyeOff className="w-3.5 h-3.5" />
              <span>Reduced Motion: {reducedMotion ? 'ON' : 'OFF'}</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: 'ALL', label: `All (${counts.total})` },
              { id: 'UNCHECKED', label: `Unchecked (${counts.unchecked})` },
              { id: 'APPROVED', label: `Approved (${counts.approved})` },
              { id: 'TWEAK', label: `Needs Tweak (${counts.tweak})` },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterStatus(tab.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-mono font-bold border transition ${
                  filterStatus === tab.id
                    ? 'bg-[#111410] text-white border-[#111410]'
                    : 'bg-white text-stone-600 border-stone-200 hover:bg-stone-50'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Cards Grid */}
        {filteredLetters.length === 0 ? (
          <div className="bg-white border border-stone-200 rounded-2xl p-10 text-center text-sm text-stone-500">
            No letters match the selected review filter.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5">
            {filteredLetters.map((item) => {
              const qa = qaMap[item.letter] || {};
              const statusBorder =
                qa.status === 'APPROVED'
                  ? 'border-[#7BB33B] ring-2 ring-[#7BB33B]/20'
                  : qa.status === 'TWEAK'
                    ? 'border-amber-400 ring-2 ring-amber-300/30'
                    : 'border-stone-200/90';

              return (
                <div
                  key={item.letter}
                  className={`bg-white border rounded-2xl shadow-soft-xs p-5 flex flex-col justify-between gap-4 transition ${statusBorder}`}
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="font-mono text-lg font-black text-[#111410]">
                          {item.letter}
                        </span>
                        <div className="flex flex-wrap items-center gap-1.5 mt-1">
                          <span className="text-[10px] font-sans font-semibold px-2 py-0.5 rounded-full bg-[#EDF5E5] text-[#2F441E] border border-[#7BB33B]/30">
                            {item.category}
                          </span>
                        </div>
                      </div>
                      <span className="text-[10px] font-mono text-stone-500 text-right">
                        {item.phoneticLabel}
                      </span>
                    </div>

                    <AlphabetMouthStage
                      letter={item.letter}
                      trigger="auto"
                      loop={loop}
                      speed={speed}
                      showGuide={showGuide}
                      showAirflow={showAirflow}
                      reducedMotionOverride={reducedMotion}
                      externalPlayNonce={playNonce}
                      className="w-full"
                    />

                    {/* Throat -> Tongue -> Lips Breakdown */}
                    <div className="text-[11px] bg-stone-50 border border-stone-200/80 rounded-xl p-2.5 space-y-1 text-stone-700">
                      <div>
                        <span className="font-mono font-bold uppercase text-[9px] text-[#42281D] mr-1">
                          Throat:
                        </span>
                        {item.throatCue}
                      </div>
                      <div>
                        <span className="font-mono font-bold uppercase text-[9px] text-[#2F441E] mr-1">
                          Tongue:
                        </span>
                        {item.tongueCue}
                      </div>
                      <div>
                        <span className="font-mono font-bold uppercase text-[9px] text-sky-800 mr-1">
                          Lips/Air:
                        </span>
                        {item.lipsCue}
                      </div>
                    </div>
                  </div>

                  {/* Self-Check QA Controls */}
                  <div className="pt-3 border-t border-stone-100 space-y-2">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setStatus(item.letter, 'APPROVED')}
                        className={`flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 rounded-xl text-xs font-bold border transition ${
                          qa.status === 'APPROVED'
                            ? 'bg-[#7BB33B] text-white border-[#7BB33B]'
                            : 'bg-white text-stone-700 border-stone-200 hover:bg-[#EDF5E5]'
                        }`}
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Works Well</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setStatus(item.letter, 'TWEAK')}
                        className={`flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 rounded-xl text-xs font-bold border transition ${
                          qa.status === 'TWEAK'
                            ? 'bg-amber-500 text-white border-amber-500'
                            : 'bg-white text-stone-700 border-stone-200 hover:bg-amber-50'
                        }`}
                      >
                        <AlertTriangle className="w-3.5 h-3.5" />
                        <span>Needs Tweak</span>
                      </button>
                    </div>
                    <input
                      type="text"
                      value={qa.note || ''}
                      onChange={(e) => setNote(item.letter, e.target.value)}
                      placeholder="Optional check note..."
                      className="w-full px-3 py-1.5 text-xs bg-[#FAFBF8] border border-stone-200 rounded-xl focus:outline-none focus:border-[#7BB33B] placeholder:text-stone-400"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
