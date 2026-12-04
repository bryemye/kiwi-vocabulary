import React, { useState, useEffect, useMemo } from 'react';
import {
  ArrowLeft,
  Check,
  AlertTriangle,
  RotateCcw,
  Repeat,
  Sparkles,
  Copy,
  EyeOff,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import RootKineticStage from './RootKineticStage';
import { PROTOTYPE_ROOT_LIST, ROOT_ANIMATION_BATCHES } from '../data/rootAnimations';

const QA_STORAGE_KEY = 'kiwi_root_animation_qa_v1';

function loadSavedQA() {
  try {
    const raw = localStorage.getItem(QA_STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch (e) {
    return {};
  }
}

export default function RootAnimationPrototypeGallery({ onBack, onOpenAlphabetGallery }) {
  const [playNonce, setPlayNonce] = useState(1);
  const [speed, setSpeed] = useState(1);
  const [loop, setLoop] = useState(false);
  const [showAccents, setShowAccents] = useState(true);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [batchFilter, setBatchFilter] = useState('ALL');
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

  const setStatus = (rootId, status) => {
    setQaMap((prev) => ({
      ...prev,
      [rootId]: {
        ...(prev[rootId] || {}),
        status: prev[rootId]?.status === status ? undefined : status,
      },
    }));
  };

  const setNote = (rootId, note) => {
    setQaMap((prev) => ({
      ...prev,
      [rootId]: {
        ...(prev[rootId] || {}),
        note,
      },
    }));
  };

  const resetAllQa = () => {
    setQaMap({});
  };

  const batchRoots = useMemo(() => {
    if (batchFilter === 'ALL') return PROTOTYPE_ROOT_LIST;
    return PROTOTYPE_ROOT_LIST.filter((r) => r.batch === batchFilter);
  }, [batchFilter]);

  const counts = useMemo(() => {
    let approved = 0;
    let tweak = 0;
    batchRoots.forEach((r) => {
      const s = qaMap[r.id]?.status;
      if (s === 'APPROVED') approved += 1;
      else if (s === 'TWEAK') tweak += 1;
    });
    return {
      total: batchRoots.length,
      approved,
      tweak,
      unchecked: batchRoots.length - approved - tweak,
    };
  }, [batchRoots, qaMap]);

  const filteredRoots = useMemo(() => {
    return batchRoots.filter((r) => {
      const s = qaMap[r.id]?.status;
      if (filterStatus === 'APPROVED') return s === 'APPROVED';
      if (filterStatus === 'TWEAK') return s === 'TWEAK';
      if (filterStatus === 'UNCHECKED') return !s;
      return true;
    });
  }, [batchRoots, filterStatus, qaMap]);

  const handleCopySummary = async () => {
    const lines = [
      `# Root Kinetic Animation Review (${counts.approved}/${counts.total} approved, ${counts.tweak} need tweaks)`,
      '',
    ];
    batchRoots.forEach((r) => {
      const entry = qaMap[r.id] || {};
      const badge =
        entry.status === 'APPROVED'
          ? '[PASS]'
          : entry.status === 'TWEAK'
            ? '[TWEAK]'
            : '[PENDING]';
      const notePart = entry.note?.trim() ? ` — ${entry.note.trim()}` : '';
      lines.push(`- ${badge} ${r.id} (${r.token} · ${r.preset})${notePart}`);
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
              <div className="flex items-center gap-2">
                <h1 className="text-base sm:text-lg font-extrabold tracking-tight">
                  Root Kinetic Prototype Gallery
                </h1>
                <span className="text-[10px] font-mono font-bold uppercase px-2 py-0.5 rounded-full bg-[#EDF5E5] text-[#2F441E] border border-[#7BB33B]/40">
                  {PROTOTYPE_ROOT_LIST.length} Roots Animated
                </span>
              </div>
              <p className="text-xs text-[#62685E]">
                Click any stage to replay, slow down timing to inspect letter motion, and mark pass/tweak notes.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {onOpenAlphabetGallery && (
              <button
                type="button"
                onClick={onOpenAlphabetGallery}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-stone-50 text-[#111410] border border-stone-300 text-xs font-bold transition"
              >
                                <span>Alphabet Mouths (A–Z)</span>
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
        {/* Controls & QA Progress Strip */}
        <div className="bg-white border-2 border-[#111410] shadow-[4px_4px_0px_0px_#111410] rounded-2xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          {/* Playback Controls */}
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
              onClick={() => setShowAccents((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-bold transition ${
                showAccents
                  ? 'bg-[#EFE8DF] text-[#42281D] border-[#C29B78]'
                  : 'bg-white text-stone-600 border-stone-200 hover:bg-stone-50'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Accents: {showAccents ? 'ON' : 'OFF'}</span>
            </button>

            <button
              type="button"
              onClick={() => setReducedMotion((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-bold transition ${
                reducedMotion
                  ? 'bg-amber-50 text-amber-900 border-amber-300'
                  : 'bg-white text-stone-600 border-stone-200 hover:bg-stone-50'
              }`}
              title="Simulate OS prefers-reduced-motion fallback"
            >
              <EyeOff className="w-3.5 h-3.5" />
              <span>Reduced Motion: {reducedMotion ? 'ON' : 'OFF'}</span>
            </button>
          </div>

          {/* Batch Selector + Filter Pills */}
          <div className="flex flex-wrap items-center gap-2 justify-end">
            <div className="flex flex-wrap items-center gap-1.5">
              {ROOT_ANIMATION_BATCHES.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => {
                    setBatchFilter(b.id);
                    setPlayNonce((n) => n + 1);
                  }}
                  className={`px-2.5 py-1.5 rounded-xl text-xs font-sans font-bold border transition ${
                    batchFilter === b.id
                      ? 'bg-[#EDF5E5] text-[#2F441E] border-[#7BB33B]'
                      : 'bg-white text-stone-600 border-stone-200 hover:bg-stone-50'
                  }`}
                >
                  {b.label}
                </button>
              ))}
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
        </div>

        {/* Grid of Prototype Cards */}
        {filteredRoots.length === 0 ? (
          <div className="bg-white border border-stone-200 rounded-2xl p-10 text-center text-sm text-stone-500">
            No roots match the selected review filter.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {filteredRoots.map((item) => {
              const qa = qaMap[item.id] || {};
              const statusBorder =
                qa.status === 'APPROVED'
                  ? 'border-[#7BB33B] ring-2 ring-[#7BB33B]/20'
                  : qa.status === 'TWEAK'
                    ? 'border-amber-400 ring-2 ring-amber-300/30'
                    : 'border-stone-200/90';

              return (
                <div
                  key={item.id}
                  className={`bg-white border rounded-2xl shadow-soft-xs p-5 flex flex-col justify-between gap-4 transition ${statusBorder}`}
                >
                  <div className="space-y-3">
                    {/* Metadata Badges */}
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="font-mono text-xs font-extrabold uppercase text-[#42281D]">
                          [{item.id.toUpperCase()}]
                        </span>
                        <div className="flex flex-wrap items-center gap-1.5 mt-1">
                          <span className="text-[10px] font-sans font-semibold px-2 py-0.5 rounded-full bg-[#EDF5E5] text-[#2F441E] border border-[#7BB33B]/30">
                            {item.cluster}
                          </span>
                          <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-stone-100 text-stone-600 border border-stone-200">
                            preset: {item.preset}
                          </span>
                        </div>
                      </div>
                      <span className="text-[10px] font-mono text-stone-400 shrink-0">
                        {item.satTier}
                      </span>
                    </div>

                    {/* Meaning */}
                    <p className="text-sm font-serif italic text-stone-700">
                      “{item.coreMeaning}”
                    </p>

                    {/* Kinetic Stage */}
                    <div className="flex justify-center">
                      <RootKineticStage
                        morpheme={item.id}
                        size="lg"
                        trigger="auto"
                        loop={loop}
                        speed={speed}
                        showAccents={showAccents}
                        reducedMotionOverride={reducedMotion}
                        externalPlayNonce={playNonce}
                        className="w-full items-stretch"
                      />
                    </div>

                    {/* Story Caption */}
                    <p className="text-xs text-stone-600 bg-stone-50 border border-stone-200/80 rounded-xl px-3 py-2">
                      <span className="font-mono font-bold uppercase text-[10px] text-[#2F441E] mr-1.5">
                        Action:
                      </span>
                      {item.caption}
                    </p>
                  </div>

                  {/* Self-Check QA Controls */}
                  <div className="pt-3 border-t border-stone-100 space-y-2">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setStatus(item.id, 'APPROVED')}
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
                        onClick={() => setStatus(item.id, 'TWEAK')}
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
                      onChange={(e) => setNote(item.id, e.target.value)}
                      placeholder="Optional check note (e.g. 'chomping too fast')..."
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
