import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  Volume2,
  RotateCw,
  ChevronLeft,
  ChevronRight,
  Check,
  Sparkles,
  BookMarked,
  Layers,
  Filter,
  CheckCircle,
  HelpCircle,
  Search,
  X,
  ArrowRight,
  RotateCcw,
  Award,
  Compass,
  Target,
  Zap,
  BookOpen,
  Network,
  Sliders,
  AlertTriangle,
  ShieldCheck,
  Edit3
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { logStudyAttempt, fetchVocabStats } from '../services/api';
import MorphemeDetailView from './MorphemeDetailView';
import VocabGraphView from '../views/VocabGraphView';
import StudyDeck from './StudyDeck';
import CustomPracticeModal from './CustomPracticeModal';
import PracticeSetupView from './PracticeSetupView';
import EditorialReviewModal from './EditorialReviewModal';
import DashboardView from './DashboardView';
import PathwayToggle from './PathwayToggle';
import OriginFilterControl from './OriginFilterControl';
import RootKineticStage from './RootKineticStage';
import { hasRootAnimation } from '../data/rootAnimations';
import {
  getStoredPathway,
  setStoredPathway,
  groupRootsByPathway,
  getClusterMeta,
  getTierMeta,
  PATHWAYS,
  PATHWAY_THEMATIC,
  PATHWAY_YIELD,
  PATHWAY_CHANGE_EVENT,
} from '../services/pathwayService';
import {
  recordWordAttempt,
  shuffleWithMorphemeVariety,
  SESSION_SIZE,
  extractMorphemesFromWords,
  wordMatchesPrefix,
  wordMatchesSuffix,
  matchesOriginFilter,
  getWordRoots,
  wordHasRootId
} from '../services/studySessionService';
import { useCelestialTrajectory } from '../context/CelestialTrajectoryContext';

const STORAGE_KEY_ROOT_HINTS = 'kiwi_study_show_root_hints';

export default function VocabView({
  words = [],
  roots = [],
  stats = null,
  onAttemptLogged,
  initialRootId,
  initialSubTab = 'study',
  activeTab: propActiveTab,
  onTabChange,
  onSubTabChange,
  onNavigateDashboard,
  isAdminMode = false,
  onUpdateWordReview,
  onUpdateWord,
  onCreateRoot,
  onUpdateRoot,
  externalMorphemeView,
  onClearExternalMorphemeView,
  trajectoryRestoreTarget = null,
  initialPracticeSetup = null,
  onClearInitialPracticeSetup = null,
  navResetNonce = 0,
  preloadedDeck = [],
  isGuestMode = false,
  dailyDateFormatted = '',
  initialGuestSession = null,
  onSaveGuestSession = null,
  onOpenAuth = null,
}) {
  const { recordWaypoint, suppressRecordingBriefly } = useCelestialTrajectory();

  // Navigation Sub-tab state
  const [subTab, setSubTab] = useState(initialSubTab);

  useEffect(() => {
    const target = propActiveTab || initialSubTab;
    if (target) {
      setSubTab(target);
      if (!externalMorphemeView) {
        setActiveMorphemeView(null);
      }
    }
  }, [propActiveTab, initialSubTab, externalMorphemeView]);

  const handleSubTabChange = useCallback((newTab) => {
    setSubTab(newTab);
    setActiveMorphemeView(null);
    setPracticeSetupConfig(null);
    if (onClearExternalMorphemeView) onClearExternalMorphemeView();
    if (onTabChange) {
      onTabChange(newTab);
    } else if (onSubTabChange) {
      onSubTabChange(newTab);
    }
  }, [onTabChange, onSubTabChange, onClearExternalMorphemeView]);

  // Dedicated Morpheme Detail & Subset Practice States
  const [activeMorphemeView, setActiveMorphemeView] = useState(null);
  const [practiceSetupConfig, setPracticeSetupConfig] = useState(null);
  const [subsetPracticeInfo, setSubsetPracticeInfo] = useState(null);
  const subsetPracticeInfoRef = useRef(null);
  const [highlightedExplorerRootId, setHighlightedExplorerRootId] = useState(null);
  const explorerRootRefs = useRef({});
  const lastRestoredNonceRef = useRef(null);
  const lastPracticeSetupNonceRef = useRef(null);
  const lastNavResetNonceRef = useRef(navResetNonce);

  useEffect(() => {
    if (navResetNonce !== lastNavResetNonceRef.current) {
      lastNavResetNonceRef.current = navResetNonce;
      setPracticeSetupConfig(null);
    }
  }, [navResetNonce]);

  useEffect(() => {
    subsetPracticeInfoRef.current = subsetPracticeInfo;
  }, [subsetPracticeInfo]);

  // Sync externalMorphemeView from celestial trajectory fast-travel
  useEffect(() => {
    if (externalMorphemeView !== undefined) {
      setActiveMorphemeView(externalMorphemeView);
    }
  }, [externalMorphemeView]);

  // Record Root Node when a morpheme detail is opened
  useEffect(() => {
    if (activeMorphemeView) {
      const resolvedRootId = activeMorphemeView.rootId || activeMorphemeView.root?.id || null;
      recordWaypoint({
        type: 'PRIMARY_STAR',
        title: activeMorphemeView.title || `[${activeMorphemeView.cleanToken?.toUpperCase()}]`,
        subtitle: activeMorphemeView.meaning ? `"${activeMorphemeView.meaning.slice(0, 35)}..."` : 'ROOT MORPHEME NODE',
        system: `${activeMorphemeView.language || 'Core'} Morphemes`,
        language: activeMorphemeView.language,
        depth: 2,
        state: {
          app: 'vocab',
          tab: subTab,
          rootId: resolvedRootId,
          morphemeType: activeMorphemeView.type || 'root',
          morphemeData: activeMorphemeView,
          morphemeToken: activeMorphemeView.cleanToken,
        },
      });
    }
  }, [activeMorphemeView, recordWaypoint, subTab]);

  // Record Session Node when subset practice is active (word_focus already records a SATELLITE node)
  useEffect(() => {
    if (subsetPracticeInfo && subsetPracticeInfo.mode !== 'word_focus') {
      recordWaypoint({
        type: 'ANOMALY',
        title: subsetPracticeInfo.title ? subsetPracticeInfo.title.toUpperCase() : 'SUBSET PRACTICE',
        subtitle: `${subsetPracticeInfo.count || subsetPracticeInfo.totalCount || 5} Words · Targeted Run`,
        system: 'Practice Session',
        depth: 2,
        state: {
          app: 'vocab',
          tab: 'study',
          subsetPracticeInfo,
        },
      });
    }
  }, [subsetPracticeInfo, recordWaypoint]);

  // Editorial Review Modal State
  const [editingReviewWord, setEditingReviewWord] = useState(null);

  // Custom Practice Session Modal State
  const [isCustomModalOpen, setIsCustomModalOpen] = useState(false);
  const [customModalInitialRoots, setCustomModalInitialRoots] = useState([]);
  const [customModalInitialMorpheme, setCustomModalInitialMorpheme] = useState(null);
  const [customModalInitialMorphemes, setCustomModalInitialMorphemes] = useState([]);

  // Morpheme Explorer Sub-type State ('ROOT' | 'PREFIX' | 'SUFFIX')
  const [explorerMorphemeType, setExplorerMorphemeType] = useState('ROOT');

  // Published-only collections for student study, explorer, and practice builders
  const publishedWords = useMemo(
    () => words.filter((w) => w.is_published !== false),
    [words]
  );
  const publishedRoots = useMemo(
    () =>
      roots.map((r) => ({
        ...r,
        words: (r.words || []).filter((w) => w.is_published !== false),
      })),
    [roots]
  );

  // Extract all catalog morphemes
  const allMorphemes = useMemo(() => extractMorphemesFromWords(publishedWords, publishedRoots), [publishedWords, publishedRoots]);
  const prefixMorphemes = useMemo(() => allMorphemes.filter(m => m.type === 'prefix'), [allMorphemes]);
  const suffixMorphemes = useMemo(() => allMorphemes.filter(m => m.type === 'suffix'), [allMorphemes]);

  // Tab switch confirmation modal state (if leaving an active study session)
  const [pendingTab, setPendingTab] = useState(null);
  const [showTabConfirm, setShowTabConfirm] = useState(false);

  // Dual Learning Pathway State & User Preference Persistence ('thematic' | 'yield')
  const [learningPathway, setLearningPathway] = useState(getStoredPathway);

  useEffect(() => {
    const handlePathwaySync = (e) => {
      const next = e.detail?.pathway;
      if (next && (next === PATHWAY_THEMATIC || next === PATHWAY_YIELD)) {
        setLearningPathway(next);
      }
    };
    window.addEventListener(PATHWAY_CHANGE_EVENT, handlePathwaySync);
    return () => window.removeEventListener(PATHWAY_CHANGE_EVENT, handlePathwaySync);
  }, []);

  const handlePathwayChange = useCallback((newPathway) => {
    setLearningPathway(newPathway);
    setStoredPathway(newPathway);
  }, []);

  // Filter States
  const [selectedLanguage, setSelectedLanguage] = useState('ALL'); // 'ALL' | 'Latin' | 'Greek'
  const [selectedRootId, setSelectedRootId] = useState(initialRootId || 'ALL');
  const [searchTerm, setSearchTerm] = useState('');

  // Track whether we are using an instant preloaded deck or restored guest session
  const hasInitializedFromPreloadedRef = useRef(Boolean(preloadedDeck?.length || initialGuestSession?.deck?.length));

  // Deck & Session States (Study Deck)
  const [sessionDeck, setSessionDeck] = useState(() => {
    if (initialGuestSession?.deck?.length) return initialGuestSession.deck;
    if (preloadedDeck && preloadedDeck.length > 0) return preloadedDeck;
    return [];
  });
  const [currentIndex, setCurrentIndex] = useState(() => initialGuestSession?.currentIndex || 0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [cardStartTime, setCardStartTime] = useState(Date.now());
  const [sessionRound, setSessionRound] = useState(1);
  const [roundStats, setRoundStats] = useState(() => initialGuestSession?.roundStats || { correct: 0, total: 0 });
  const [isSessionComplete, setIsSessionComplete] = useState(() => initialGuestSession?.isSessionComplete || false);
  const [showRootHints, setShowRootHints] = useState(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY_ROOT_HINTS);
      return stored === null ? true : stored === 'true';
    } catch {
      return true;
    }
  });

  const handleToggleRootHints = useCallback(() => {
    setShowRootHints((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(STORAGE_KEY_ROOT_HINTS, String(next));
      } catch {
        // Ignore storage quota/availability issues
      }
      return next;
    });
  }, []);

  // Sync preloadedDeck when it becomes available or changes
  useEffect(() => {
    if (preloadedDeck && preloadedDeck.length > 0 && !hasInitializedFromPreloadedRef.current) {
      setSessionDeck(preloadedDeck);
      hasInitializedFromPreloadedRef.current = true;
    }
  }, [preloadedDeck]);

  // Dedicated Vocab Stats from backend
  const [vocabStats, setVocabStats] = useState(null);

  useEffect(() => {
    fetchVocabStats()
      .then(data => setVocabStats(data))
      .catch(err => console.warn('Vocab stats fetch note:', err));
  }, []);

  // Sync initialRootId if passed
  useEffect(() => {
    if (initialRootId) {
      setSelectedRootId(initialRootId);
      const matchingRoot = roots.find(r => r.id === Number(initialRootId));
      if (matchingRoot) {
        setSelectedLanguage(matchingRoot.language);
      }
      handleSubTabChange('study');
    }
  }, [initialRootId, roots, handleSubTabChange]);

  // Filter available roots based on selected language
  const availableRoots = useMemo(() => {
    if (selectedLanguage === 'ALL') return publishedRoots;
    return publishedRoots.filter(r => matchesOriginFilter(r.language, selectedLanguage));
  }, [publishedRoots, selectedLanguage]);

  // Grouped roots for the Root select in Study tab (grouped by active pathway)
  const groupedRootsForSelect = useMemo(() => {
    return groupRootsByPathway(availableRoots, learningPathway);
  }, [availableRoots, learningPathway]);

  // Filtered roots for Explorer view
  const filteredExplorerRoots = useMemo(() => {
    return availableRoots.filter((root) => {
      if (!searchTerm.trim()) return true;
      const q = searchTerm.toLowerCase();
      const mMatch = (root.morpheme || '').toLowerCase().includes(q);
      const cMatch = (root.core_meaning || '').toLowerCase().includes(q);
      const clusterMatch = (root.thematic_cluster || '').toLowerCase().includes(q);
      const tierMatch = (root.sat_tier || '').toLowerCase().includes(q);
      const wMatch = root.words?.some((w) => (w.word || '').toLowerCase().includes(q));
      return mMatch || cMatch || clusterMatch || tierMatch || wMatch;
    });
  }, [availableRoots, searchTerm]);

  // Filtered prefixes for Explorer view
  const filteredExplorerPrefixes = useMemo(() => {
    return prefixMorphemes.filter(p => {
      if (!searchTerm.trim()) return true;
      const q = searchTerm.toLowerCase();
      const mMatch = p.morpheme.toLowerCase().includes(q);
      const cMatch = p.core_meaning.toLowerCase().includes(q);
      const wMatch = p.words?.some(w => w.word.toLowerCase().includes(q));
      return mMatch || cMatch || wMatch;
    });
  }, [prefixMorphemes, searchTerm]);

  // Filtered suffixes for Explorer view
  const filteredExplorerSuffixes = useMemo(() => {
    return suffixMorphemes.filter(s => {
      if (!searchTerm.trim()) return true;
      const q = searchTerm.toLowerCase();
      const mMatch = s.morpheme.toLowerCase().includes(q);
      const cMatch = s.core_meaning.toLowerCase().includes(q);
      const wMatch = s.words?.some(w => w.word.toLowerCase().includes(q));
      return mMatch || cMatch || wMatch;
    });
  }, [suffixMorphemes, searchTerm]);

  // Grouped roots for Explorer bento grid (Thematic Clusters or Core Yield Tiers)
  const groupedExplorerRoots = useMemo(() => {
    return groupRootsByPathway(filteredExplorerRoots, learningPathway);
  }, [filteredExplorerRoots, learningPathway]);

  const handleLanguageChange = (lang) => {
    hasInitializedFromPreloadedRef.current = false;
    setSelectedLanguage(lang);
    if (selectedRootId !== 'ALL' && !String(selectedRootId).startsWith('prefix:') && !String(selectedRootId).startsWith('suffix:')) {
      const rootBelongs = roots.find(r => r.id === Number(selectedRootId) && matchesOriginFilter(r.language, lang));
      if (!rootBelongs) {
        setSelectedRootId('ALL');
      }
    }
  };

  // Build filtered master list (supporting multi-root, prefix, and suffix filtering)
  const filteredWords = useMemo(() => {
    return publishedWords.filter((w) => {
      const wRoots = getWordRoots(w);
      if (selectedLanguage !== 'ALL') {
        const rootLangs = wRoots.length > 0
          ? wRoots.map((r) => r.language).filter(Boolean)
          : [publishedRoots.find(r => r.id === w.root)?.language].filter(Boolean);
        if (!rootLangs.some((lang) => matchesOriginFilter(lang, selectedLanguage))) {
          return false;
        }
      }
      if (selectedRootId !== 'ALL') {
        if (String(selectedRootId).startsWith('prefix:')) {
          const pToken = String(selectedRootId).slice(7);
          if (!wordMatchesPrefix(w, pToken)) return false;
        } else if (String(selectedRootId).startsWith('suffix:')) {
          const sToken = String(selectedRootId).slice(7);
          if (!wordMatchesSuffix(w, sToken)) return false;
        } else if (!wordHasRootId(w, selectedRootId)) {
          return false;
        }
      }
      if (searchTerm.trim()) {
        const query = searchTerm.toLowerCase();
        const wordMatch = w.word.toLowerCase().includes(query);
        const defMatch = w.definition.toLowerCase().includes(query);
        const rootMatch = wRoots.some((r) => r.morpheme?.toLowerCase().includes(query));
        const prefixMatch = w.prefix && w.prefix.toLowerCase().includes(query);
        const suffixMatch = w.suffix && w.suffix.toLowerCase().includes(query);
        if (!wordMatch && !defMatch && !rootMatch && !prefixMatch && !suffixMatch) {
          return false;
        }
      }
      return true;
    });
  }, [publishedWords, selectedLanguage, selectedRootId, searchTerm, publishedRoots]);

  // Initialize or re-shuffle session deck (15-word slice with morpheme variety)
  const initializeSession = useCallback((advanceRound = false) => {
    if (subsetPracticeInfo || subsetPracticeInfoRef.current) return; // Preserve active targeted subset session

    if (filteredWords.length === 0) {
      setSessionDeck([]);
      setCurrentIndex(0);
      setIsSessionComplete(false);
      return;
    }

    const shuffled = [...filteredWords].sort(() => 0.5 - Math.random());
    const slice = shuffled.slice(0, SESSION_SIZE);
    const variedDeck = shuffleWithMorphemeVariety(slice);

    setSessionDeck(variedDeck);
    setCurrentIndex(0);
    setIsFlipped(false);
    setCardStartTime(Date.now());
    setIsSessionComplete(false);
    setRoundStats({ correct: 0, total: 0 });

    if (advanceRound) {
      setSessionRound(prev => prev + 1);
    }
  }, [filteredWords, subsetPracticeInfo]);

  // Build standardized morpheme detail payload (for interactive opening & trajectory restore)
  const buildMorphemeViewData = useCallback(({ type = 'root', raw = '', root = null, word = null, sourceTabOverride = null }) => {
    let title = '';
    let cleanToken = '';
    let meaning = '';
    let language = 'Latin';
    let mnemonic = '';
    let definitionText = '';
    let matchedWords = [];
    let rootObj = null;

    if (type === 'root') {
      rootObj =
        root ||
        word?.root_details ||
        roots.find(r => r.id === word?.root) ||
        (raw ? roots.find(r => r.morpheme?.toLowerCase() === raw.toLowerCase()) : null);
      const morpheme = rootObj?.morpheme || raw || 'UNKNOWN ROOT';
      title = `[${morpheme.toUpperCase()}]`;
      cleanToken = morpheme;
      meaning = rootObj?.core_meaning || '';
      language = rootObj?.language || 'Latin';
      mnemonic = rootObj?.mnemonic || '';
      definitionText = `A root is the foundational base morpheme of a word that carries its primary semantic essence. Roots cannot be reduced to smaller grammatical units without destroying their conceptual core. The root "[${morpheme.toUpperCase()}]" originates from classical ${language} and embodies the core meaning "${meaning}".`;

      matchedWords = publishedWords.filter(w => {
        if (word && w.id === word.id) return true;
        if (rootObj?.id && wordHasRootId(w, rootObj.id)) return true;
        if (morpheme && getWordRoots(w).some(r => r.morpheme?.toLowerCase() === morpheme.toLowerCase())) return true;
        return false;
      });
    } else if (type === 'prefix') {
      let token = raw;
      const parenMatch = raw.match(/^([^(]+)\s*(?:\(([^)]+)\))?/);
      if (parenMatch) {
        token = parenMatch[1].trim();
        meaning = parenMatch[2]?.trim() || '';
      }
      cleanToken = token.trim();
      title = raw || cleanToken;
      definitionText = `A prefix is an affix morpheme attached to the front of a stem or root word to alter its meaning by conveying direction, negation, relationship, or intensity. In this context, the prefix morpheme "${cleanToken}" introduces the modifier "${meaning || 'derivational prefix'}" to construct specialized words.`;

      const basePrefix = cleanToken.toLowerCase().replace(/[^a-z]/g, '');
      matchedWords = publishedWords.filter(w => {
        if (word && w.id === word.id) return true;
        if (!w.prefix) return false;
        const pRaw = w.prefix.toLowerCase();
        const pToken = (pRaw.split(' ')[0] || '').replace(/[^a-z]/g, '');
        return pToken === basePrefix || pRaw.startsWith(cleanToken.toLowerCase()) || (basePrefix.length >= 2 && w.word.toLowerCase().startsWith(basePrefix));
      });
    } else if (type === 'suffix') {
      let token = raw;
      const parenMatch = raw.match(/^([^(]+)\s*(?:\(([^)]+)\))?/);
      if (parenMatch) {
        token = parenMatch[1].trim();
        meaning = parenMatch[2]?.trim() || '';
      }
      cleanToken = token.trim();
      title = raw || cleanToken;
      definitionText = `A suffix is a bound affix morpheme joined to the conclusion of a root or base stem to establish its grammatical role (such as noun, adjective, or verb) or impart fine shades of meaning. Here, the suffix morpheme "${cleanToken}" functions as "${meaning || 'derivational ending'}" across related English terms.`;

      const baseSuffix = cleanToken.toLowerCase().replace(/[^a-z]/g, '');
      matchedWords = publishedWords.filter(w => {
        if (word && w.id === word.id) return true;
        if (!w.suffix) return false;
        const sRaw = w.suffix.toLowerCase();
        const sToken = (sRaw.split(' ')[0] || '').replace(/[^a-z]/g, '');
        return sToken === baseSuffix || sRaw.startsWith(cleanToken.toLowerCase()) || (baseSuffix.length >= 2 && w.word.toLowerCase().endsWith(baseSuffix));
      });
    }

    // Ensure source word is placed first in the list
    if (word && matchedWords.some(w => w.id === word.id)) {
      matchedWords = [word, ...matchedWords.filter(w => w.id !== word.id)];
    }

    return {
      type,
      title,
      cleanToken,
      meaning,
      language,
      mnemonic,
      definitionText,
      sourceWord: word?.word || '',
      matchedWords,
      rootId: rootObj?.id || null,
      root: rootObj,
      sourceTab: sourceTabOverride || subTab,
    };
  }, [roots, publishedWords, subTab]);

  // Open Morpheme Detail View (for prefix, root, or suffix)
  const handleOpenMorpheme = useCallback(({ type, raw = '', root = null, word = null }) => {
    const viewData = buildMorphemeViewData({ type, raw, root, word });
    if (viewData.rootId) {
      setHighlightedExplorerRootId(viewData.rootId);
    }
    setActiveMorphemeView(viewData);
  }, [buildMorphemeViewData]);

  // Open Custom Practice Session Modal (supports root IDs or morpheme descriptors)
  const handleOpenCustomSession = useCallback((config = []) => {
    if (Array.isArray(config)) {
      setCustomModalInitialRoots(config);
      setCustomModalInitialMorpheme(null);
      setCustomModalInitialMorphemes([]);
    } else if (config && typeof config === 'object') {
      setCustomModalInitialRoots(config.rootIds || []);
      setCustomModalInitialMorpheme(config.morpheme || config.morphemeData || null);
      setCustomModalInitialMorphemes(config.morphemes || []);
    } else {
      setCustomModalInitialRoots([]);
      setCustomModalInitialMorpheme(null);
      setCustomModalInitialMorphemes([]);
    }
    setIsCustomModalOpen(true);
  }, []);

  // Sync external initialPracticeSetup (e.g. clicking a root in top-level Mastery Dashboard)
  useEffect(() => {
    if (!initialPracticeSetup) return;
    if (
      initialPracticeSetup.nonce &&
      lastPracticeSetupNonceRef.current === initialPracticeSetup.nonce
    ) {
      return;
    }
    if (initialPracticeSetup.nonce) {
      lastPracticeSetupNonceRef.current = initialPracticeSetup.nonce;
    }
    setActiveMorphemeView(null);
    setIsCustomModalOpen(false);
    setPracticeSetupConfig({
      selectedRootIds: initialPracticeSetup.rootIds || [],
      selectedMorphemeIds: initialPracticeSetup.morphemeIds || [],
      source: initialPracticeSetup.source || 'platform',
    });
    if (onClearInitialPracticeSetup) {
      onClearInitialPracticeSetup();
    }
  }, [initialPracticeSetup, onClearInitialPracticeSetup]);

  const handleOpenPracticeSetup = useCallback(
    ({ rootIds = [], morphemeIds = [], source = 'progress' }) => {
      setActiveMorphemeView(null);
      setIsCustomModalOpen(false);
      setPracticeSetupConfig({
        selectedRootIds: rootIds,
        selectedMorphemeIds: morphemeIds,
        source,
      });
    },
    []
  );

  const handleBackFromPracticeSetup = useCallback(() => {
    const source = practiceSetupConfig?.source;
    setPracticeSetupConfig(null);
    if (source === 'platform' && onNavigateDashboard) {
      onNavigateDashboard();
    }
  }, [practiceSetupConfig, onNavigateDashboard]);

  // Launch a generated custom session (from CustomPracticeModal or PracticeSetupView)
  const handleLaunchCustomSession = useCallback((sessionData) => {
    if (!sessionData || !sessionData.deck || sessionData.deck.length === 0) return;

    const nextSubsetInfo = {
      title: sessionData.title,
      mode: sessionData.mode,
      modeLabel: sessionData.modeLabel,
      details: sessionData.details,
      count: sessionData.deck.length,
      deckWordIds: sessionData.deck.map(w => w.id),
      targetMorphemeIds: sessionData.targetMorphemeIds || [],
      targetMorphemes: sessionData.targetMorphemes || [],
    };
    subsetPracticeInfoRef.current = nextSubsetInfo;
    setSubsetPracticeInfo(nextSubsetInfo);
    setSessionDeck(sessionData.deck);
    setCurrentIndex(0);
    setIsFlipped(false);
    setCardStartTime(Date.now());
    setRoundStats({ correct: 0, total: 0 });
    setIsSessionComplete(false);
    setPracticeSetupConfig(null);
    suppressRecordingBriefly();
    handleSubTabChange('study');
    setActiveMorphemeView(null);
  }, [handleSubTabChange, suppressRecordingBriefly]);

  // Start targeted subset practice (called from MorphemeDetailView launcher)
  const handleStartSubsetPractice = useCallback((subsetWords, subsetTitle, morphemeData) => {
    const rootId = morphemeData?.rootId || morphemeData?.root?.id;
    if (rootId) {
      handleOpenCustomSession({ rootIds: [Number(rootId)], morpheme: morphemeData });
    } else if (morphemeData) {
      handleOpenCustomSession({ morpheme: morphemeData });
    } else {
      handleOpenCustomSession([]);
    }
  }, [handleOpenCustomSession]);

  const handleLaunchPrefixPractice = useCallback((prefixToken) => {
    handleOpenCustomSession({ morpheme: { type: 'prefix', cleanToken: prefixToken } });
  }, [handleOpenCustomSession]);

  const handleLaunchSuffixPractice = useCallback((suffixToken) => {
    handleOpenCustomSession({ morpheme: { type: 'suffix', cleanToken: suffixToken } });
  }, [handleOpenCustomSession]);

  // Exit targeted subset practice and restore full 15-card session
  const handleClearSubsetPractice = useCallback(() => {
    subsetPracticeInfoRef.current = null;
    setSubsetPracticeInfo(null);
    if (filteredWords.length === 0) {
      setSessionDeck([]);
      setCurrentIndex(0);
      setIsSessionComplete(false);
      return;
    }
    const shuffled = [...filteredWords].sort(() => 0.5 - Math.random());
    setSessionDeck(shuffleWithMorphemeVariety(shuffled.slice(0, SESSION_SIZE)));
    setCurrentIndex(0);
    setIsFlipped(false);
    setCardStartTime(Date.now());
    setIsSessionComplete(false);
    setRoundStats({ correct: 0, total: 0 });
  }, [filteredWords]);

  const activateWordFocus = useCallback((wordItem) => {
    if (!wordItem) return;
    const remainingWords = publishedWords.filter(w => w.id !== wordItem.id);
    // Keep the focused word pinned as card #1, with variety-shuffled backfill cards after it
    const customDeck = [wordItem, ...shuffleWithMorphemeVariety(remainingWords.slice(0, SESSION_SIZE - 1))];
    const nextSubsetInfo = {
      title: `Word Focus: ${wordItem.word}`,
      mode: 'word_focus',
      modeLabel: 'Word Focus',
      details: `1 specific word + 14 general practice words`,
      count: 1,
      wordName: wordItem.word,
    };
    subsetPracticeInfoRef.current = nextSubsetInfo;
    setSubsetPracticeInfo(nextSubsetInfo);
    setSessionDeck(customDeck);
    setCurrentIndex(0);
    setIsFlipped(false);
    setCardStartTime(Date.now());
    setRoundStats({ correct: 0, total: 0 });
    setIsSessionComplete(false);
    setSubTab('study');
    setActiveMorphemeView(null);
  }, [publishedWords]);

  // Select a single word to practice from the morpheme word list
  const handleSelectSingleWord = useCallback((wordItem) => {
    if (!wordItem) return;
    recordWaypoint({
      type: 'SATELLITE',
      title: wordItem.word?.toUpperCase() || 'SPECIMEN',
      subtitle: wordItem.definition ? `"${wordItem.definition.slice(0, 35)}..."` : 'WORD SPECIMEN NODE',
      system: wordItem.root_details?.morpheme ? `Root [${wordItem.root_details.morpheme.toUpperCase()}]` : 'Vocab Domain',
      depth: 3,
      state: {
        app: 'vocab',
        tab: 'study',
        wordName: wordItem.word,
      },
    });
    suppressRecordingBriefly();
    handleSubTabChange('study');
    activateWordFocus(wordItem);
  }, [recordWaypoint, suppressRecordingBriefly, handleSubTabChange, activateWordFocus]);

  // Restore exact saved page/state when clicking a waypoint in the trajectory ribbon
  useEffect(() => {
    if (!trajectoryRestoreTarget) return;
    if (trajectoryRestoreTarget.nonce && lastRestoredNonceRef.current === trajectoryRestoreTarget.nonce) {
      return;
    }

    const targetTab = trajectoryRestoreTarget.tab || 'study';
    const isMorphemeWaypoint =
      trajectoryRestoreTarget.waypointType === 'PRIMARY_STAR' ||
      Boolean(trajectoryRestoreTarget.morphemeData) ||
      Boolean(trajectoryRestoreTarget.morphemeToken);

    if (isMorphemeWaypoint) {
      const mData = trajectoryRestoreTarget.morphemeData;
      const mType = trajectoryRestoreTarget.morphemeType || mData?.type || 'root';
      const targetRootId = trajectoryRestoreTarget.rootId || mData?.rootId || mData?.root?.id;
      const targetToken = trajectoryRestoreTarget.morphemeToken || mData?.cleanToken || '';

      if (mType === 'root') {
        setExplorerMorphemeType('ROOT');
        if (targetRootId) setHighlightedExplorerRootId(Number(targetRootId));
      } else if (mType === 'prefix') {
        setExplorerMorphemeType('PREFIX');
      } else if (mType === 'suffix') {
        setExplorerMorphemeType('SUFFIX');
      }

      // If user was on a root, open Root Explorer with that root selected / MorphemeDetailView
      const destinationTab = mType === 'root' && targetTab === 'explorer' ? 'explorer' : targetTab;
      setSubTab(destinationTab);

      if (roots.length > 0 && words.length > 0) {
        const matchedRoot = targetRootId
          ? roots.find(r => Number(r.id) === Number(targetRootId))
          : roots.find(r => r.morpheme?.toLowerCase() === targetToken.toLowerCase());
        const rebuilt = buildMorphemeViewData({
          type: mType,
          raw: mData?.title || targetToken,
          root: matchedRoot || mData?.root || null,
          sourceTabOverride: destinationTab,
        });
        // Preserve meaning/mnemonic from saved morphemeData if live lookup was partial
        setActiveMorphemeView(
          rebuilt.matchedWords.length > 0 || matchedRoot
            ? rebuilt
            : (mData ? { ...mData, sourceTab: destinationTab } : rebuilt)
        );
        lastRestoredNonceRef.current = trajectoryRestoreTarget.nonce;
      } else if (mData) {
        setActiveMorphemeView({ ...mData, sourceTab: destinationTab });
        lastRestoredNonceRef.current = trajectoryRestoreTarget.nonce;
      }
      return;
    }

    if (trajectoryRestoreTarget.wordName) {
      setActiveMorphemeView(null);
      setSubTab(targetTab);
      if (targetTab === 'study') {
        if (words.length === 0) return;
        const targetLower = trajectoryRestoreTarget.wordName.toLowerCase();
        const foundWord = words.find(w => w.word?.toLowerCase() === targetLower);
        if (foundWord) {
          activateWordFocus(foundWord);
        }
        lastRestoredNonceRef.current = trajectoryRestoreTarget.nonce;
      } else {
        lastRestoredNonceRef.current = trajectoryRestoreTarget.nonce;
      }
      return;
    }

    if (trajectoryRestoreTarget.subsetPracticeInfo) {
      const savedInfo = trajectoryRestoreTarget.subsetPracticeInfo;
      setActiveMorphemeView(null);
      setSubTab(targetTab);
      if (savedInfo.mode === 'word_focus') {
        if (words.length === 0) return;
        const focusWordName =
          savedInfo.wordName || savedInfo.title?.replace(/^Word Focus:\s*/i, '').trim();
        const foundWord = focusWordName
          ? words.find(w => w.word?.toLowerCase() === focusWordName.toLowerCase())
          : null;
        if (foundWord) {
          activateWordFocus(foundWord);
        }
        lastRestoredNonceRef.current = trajectoryRestoreTarget.nonce;
        return;
      }

      if (Array.isArray(savedInfo.deckWordIds) && savedInfo.deckWordIds.length > 0) {
        if (words.length === 0) return;
        const wordMap = new Map(words.map(w => [w.id, w]));
        const restoredDeck = savedInfo.deckWordIds.map(id => wordMap.get(id)).filter(Boolean);
        if (restoredDeck.length > 0) {
          subsetPracticeInfoRef.current = savedInfo;
          setSubsetPracticeInfo(savedInfo);
          setSessionDeck(restoredDeck);
          setCurrentIndex(0);
          setIsFlipped(false);
          setCardStartTime(Date.now());
          setRoundStats({ correct: 0, total: 0 });
          setIsSessionComplete(false);
        }
      } else {
        subsetPracticeInfoRef.current = savedInfo;
        setSubsetPracticeInfo(savedInfo);
      }
      lastRestoredNonceRef.current = trajectoryRestoreTarget.nonce;
      return;
    }

    // Plain top-level tab restoration (study / explorer / progress / graph)
    setActiveMorphemeView(null);
    setSubTab(targetTab);
    if (targetTab === 'study') {
      subsetPracticeInfoRef.current = null;
      setSubsetPracticeInfo(null);
    }
    if (targetTab === 'explorer' && trajectoryRestoreTarget.rootId) {
      setExplorerMorphemeType('ROOT');
      setHighlightedExplorerRootId(Number(trajectoryRestoreTarget.rootId));
    }
    lastRestoredNonceRef.current = trajectoryRestoreTarget.nonce;
  }, [trajectoryRestoreTarget, roots, words, buildMorphemeViewData, activateWordFocus]);

  // Smoothly scroll highlighted root card into view when returning to Root Explorer
  useEffect(() => {
    if (subTab === 'explorer' && !activeMorphemeView && highlightedExplorerRootId) {
      const targetEl = explorerRootRefs.current[highlightedExplorerRootId];
      if (targetEl && typeof targetEl.scrollIntoView === 'function') {
        targetEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }
  }, [subTab, activeMorphemeView, highlightedExplorerRootId]);

  // Safe Tab Navigation handling confirmation if active session in progress
  const handleAttemptTabChange = useCallback((targetTab) => {
    if (targetTab === subTab) return;
    if (subTab === 'study' && currentIndex > 0 && !isSessionComplete) {
      setPendingTab(targetTab);
      setShowTabConfirm(true);
    } else {
      handleSubTabChange(targetTab);
    }
  }, [subTab, currentIndex, isSessionComplete, handleSubTabChange]);

  const handleConfirmTabChange = useCallback(() => {
    setShowTabConfirm(false);
    if (pendingTab) {
      setCurrentIndex(0);
      setIsFlipped(false);
      handleSubTabChange(pendingTab);
      setPendingTab(null);
    }
  }, [pendingTab, handleSubTabChange]);

  const handleCancelTabChange = useCallback(() => {
    setShowTabConfirm(false);
    setPendingTab(null);
  }, []);

  useEffect(() => {
    if (hasInitializedFromPreloadedRef.current && sessionDeck.length > 0) {
      return;
    }
    initializeSession(false);
  }, [initializeSession, sessionDeck.length]);

  const currentWord = sessionDeck[currentIndex] || null;

  // Keep active sessionDeck & activeMorphemeView in sync when words are edited
  useEffect(() => {
    if (!words || words.length === 0) return;
    const wordsById = new Map(words.map((w) => [w.id, w]));

    const hasWordChanges = (card, fresh) =>
      fresh.word !== card.word ||
      fresh.mnemonic !== card.mnemonic ||
      fresh.definition !== card.definition ||
      fresh.sat_sentence !== card.sat_sentence ||
      fresh.prefix !== card.prefix ||
      fresh.suffix !== card.suffix ||
      fresh.part_of_speech !== card.part_of_speech ||
      fresh.connotation !== card.connotation ||
      fresh.pronunciation !== card.pronunciation ||
      fresh.root !== card.root ||
      fresh.prefix_root !== card.prefix_root ||
      fresh.suffix_root !== card.suffix_root ||
      JSON.stringify(fresh.roots || []) !== JSON.stringify(card.roots || []) ||
      Boolean(fresh.is_published !== false) !== Boolean(card.is_published !== false) ||
      JSON.stringify(fresh.review || {}) !== JSON.stringify(card.review || {});

    setSessionDeck((prev) => {
      let changed = false;
      const next = [];
      for (const card of prev) {
        const fresh = wordsById.get(card.id);
        if (fresh) {
          if (fresh.is_published === false) {
            changed = true;
            continue;
          }
          if (hasWordChanges(card, fresh)) {
            changed = true;
            next.push({ ...card, ...fresh });
            continue;
          }
        }
        next.push(card);
      }
      if (changed && next.length > 0) {
        setCurrentIndex((idx) => (idx >= next.length ? next.length - 1 : idx));
      }
      return changed ? next : prev;
    });

    setActiveMorphemeView((prev) => {
      if (!prev || !Array.isArray(prev.matchedWords)) return prev;
      let changed = false;
      const nextMatched = [];
      for (const card of prev.matchedWords) {
        const fresh = wordsById.get(card.id);
        if (fresh) {
          if (fresh.is_published === false) {
            changed = true;
            continue;
          }
          if (hasWordChanges(card, fresh)) {
            changed = true;
            nextMatched.push({ ...card, ...fresh });
            continue;
          }
        }
        nextMatched.push(card);
      }
      return changed ? { ...prev, matchedWords: nextMatched } : prev;
    });
  }, [words]);

  // Reset timer on card change
  useEffect(() => {
    setCardStartTime(Date.now());
    setIsFlipped(false);
  }, [currentIndex]);

  // Pronunciation speech synthesis
  const handleSpeak = (text) => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'en-US';
      utterance.rate = 0.85;
      window.speechSynthesis.speak(utterance);
    }
  };

  // Submit study response
  const handleResponse = useCallback(async (isKnown) => {
    if (!currentWord || submitting || isSessionComplete) return;

    const secondsSpent = Math.max(1, Math.round((Date.now() - cardStartTime) / 1000));
    setSubmitting(true);

    try {
      await logStudyAttempt({
        item_type: 'WORD',
        word_id: currentWord.id,
        is_correct: isKnown,
        seconds_spent: secondsSpent,
      });

      // Update localStorage spaced repetition progress tracking
      recordWordAttempt(currentWord, isKnown);

      if (onAttemptLogged) {
        onAttemptLogged();
      }

      const updatedRoundStats = {
        correct: roundStats.correct + (isKnown ? 1 : 0),
        total: roundStats.total + 1
      };

      setRoundStats(updatedRoundStats);

      setFeedback({
        type: isKnown ? 'success' : 'review',
        text: isKnown ? 'MASTERED · LOGGED' : 'NEEDS PRACTICE · LOGGED'
      });

      if (!isFlipped) {
        setIsFlipped(true);
      }

      setTimeout(() => {
        setFeedback(null);
        const nextIndex = currentIndex < sessionDeck.length - 1 ? currentIndex + 1 : currentIndex;
        const complete = currentIndex >= sessionDeck.length - 1;

        if (currentIndex < sessionDeck.length - 1) {
          setCurrentIndex(prev => prev + 1);
        } else {
          setIsSessionComplete(true);
          confetti({
            particleCount: 80,
            spread: 90,
            origin: { y: 0.5 },
            colors: ['#7BB33B', '#84C341', '#2F441E', '#C29B78']
          });
        }

        if (isGuestMode && onSaveGuestSession) {
          onSaveGuestSession({
            currentIndex: nextIndex,
            roundStats: updatedRoundStats,
            isSessionComplete: complete,
            deck: sessionDeck
          });
        }
        setSubmitting(false);
      }, 1000);
    } catch (err) {
      console.error('Error logging study attempt:', err);
      setSubmitting(false);
    }
  }, [currentWord, submitting, isSessionComplete, cardStartTime, onAttemptLogged, isFlipped, currentIndex, sessionDeck, roundStats, isGuestMode, onSaveGuestSession]);

  // Global Keyboard Shortcuts
  useEffect(() => {
    const handleKeyDown = (e) => {
      const activeTag = document.activeElement ? document.activeElement.tagName : '';
      if (['INPUT', 'SELECT', 'TEXTAREA'].includes(activeTag)) return;
      if (activeMorphemeView || practiceSetupConfig || isCustomModalOpen || showTabConfirm) return; // Disable flashcard shortcuts while overlay/setup is open
      if (subTab !== 'study' || isSessionComplete) return;

      if (e.code === 'Space' || e.key === 'ArrowUp') {
        e.preventDefault();
        setIsFlipped(prev => !prev);
      } else if (e.key === 'ArrowLeft' || e.key === '1') {
        e.preventDefault();
        handleResponse(false);
      } else if (e.key === 'ArrowRight' || e.key === '2') {
        e.preventDefault();
        handleResponse(true);
      } else if ((e.key === 'h' || e.key === 'H') && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        handleToggleRootHints();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [subTab, isSessionComplete, activeMorphemeView, practiceSetupConfig, isCustomModalOpen, showTabConfirm, handleResponse, handleToggleRootHints]);

  const handleLaunchRootPractice = (rootId) => {
    handleOpenCustomSession([Number(rootId)]);
  };

  // Dedicated Practice Set Target Setup Screen (when targeting a root from Mastery or editing targets)
  if (practiceSetupConfig) {
    return (
      <PracticeSetupView
        roots={publishedRoots}
        words={publishedWords}
        stats={stats || vocabStats}
        initialSelectedRootIds={practiceSetupConfig.selectedRootIds || []}
        initialSelectedMorphemeIds={practiceSetupConfig.selectedMorphemeIds || []}
        source={practiceSetupConfig.source || 'progress'}
        onBack={handleBackFromPracticeSetup}
        onLaunchSession={handleLaunchCustomSession}
      />
    );
  }

  // If a morpheme detail view is active, render dedicated Morpheme Definition page
  if (activeMorphemeView) {
    return (
      <div className="max-w-6xl mx-auto px-4 py-6">
        <MorphemeDetailView
          morphemeData={activeMorphemeView}
          onBack={() => {
            setActiveMorphemeView(null);
            if (onClearExternalMorphemeView) onClearExternalMorphemeView();
          }}
          onStartPractice={handleStartSubsetPractice}
          onSelectWordCard={handleSelectSingleWord}
        />
        <CustomPracticeModal
          isOpen={isCustomModalOpen}
          onClose={() => {
            setIsCustomModalOpen(false);
            setCustomModalInitialMorpheme(null);
            setCustomModalInitialMorphemes([]);
          }}
          roots={publishedRoots}
          words={publishedWords}
          initialSelectedRootIds={customModalInitialRoots}
          initialSelectedMorphemes={customModalInitialMorphemes}
          initialMorpheme={customModalInitialMorpheme}
          onLaunchSession={handleLaunchCustomSession}
        />
      </div>
    );
  }

  return (
    <div className={`mx-auto px-3 sm:px-4 ${subTab === 'graph' ? 'max-w-7xl py-3 sm:py-4 space-y-4' : 'max-w-6xl py-4 sm:py-6 space-y-4 sm:space-y-6'}`}>

      {/* CONFIRMATION MODAL FOR TAB SWITCH DURING ACTIVE STUDY */}
      {showTabConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#111410]/70 backdrop-blur-xs animate-fade-in">
          <div className="w-full max-w-md bg-white border-3 border-[#111410] shadow-[6px_6px_0px_0px_#111410] p-6 space-y-4">
            <div className="flex items-center space-x-3 text-[#991B1B]">
              <AlertTriangle className="w-6 h-6 shrink-0" />
              <h3 className="text-lg font-black font-sans uppercase text-[#111410]">
                Active Session In Progress
              </h3>
            </div>
            <p className="text-xs font-mono text-[#42281D] leading-relaxed">
              You are currently on <strong>Card {currentIndex + 1} of {sessionDeck.length}</strong>.
              Leaving this view will reset your active study round. Do you want to proceed?
            </p>
            <div className="flex items-center justify-end space-x-3 pt-2">
              <button
                type="button"
                onClick={handleCancelTabChange}
                className="px-4 py-2 bg-white hover:bg-[#FAFBF8] text-[#111410] font-mono font-bold text-xs uppercase border-2 border-[#111410] shadow-[2px_2px_0px_0px_#111410]"
              >
                Keep Studying
              </button>
              <button
                type="button"
                onClick={handleConfirmTabChange}
                className="px-4 py-2 bg-[#991B1B] hover:bg-red-700 text-white font-mono font-bold text-xs uppercase border-2 border-[#111410] shadow-[2px_2px_0px_0px_#111410]"
              >
                Reset & Leave
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ---------------------------------------------------------------------- */}
      {/* TAB 1: STUDY DECK (FLASHCARD ENGINE) */}
      {/* ---------------------------------------------------------------------- */}
      {subTab === 'study' && (
        <div className="max-w-4xl mx-auto space-y-4">

          {/* FILTER & CUSTOM SESSION TOOLBAR */}
          <div className="bg-white/95 backdrop-blur-md border border-stone-200/90 rounded-2xl p-3 sm:p-4 shadow-soft-xs">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              {/* Left: Dual Learning Pathway Segmented Control & Origin Filter */}
              <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                <PathwayToggle
                  currentPathway={learningPathway}
                  onPathwayChange={handlePathwayChange}
                  compact
                />

                <OriginFilterControl
                  selectedOrigin={selectedLanguage}
                  onChange={handleLanguageChange}
                  roots={roots}
                  variant="soft"
                />
              </div>

              {/* Root Select, Search & Custom Session Trigger */}
              <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 flex-1 lg:justify-end">
                <div className="bg-white border border-stone-200 rounded-xl px-2.5 py-1.5 flex items-center flex-1 sm:flex-none min-w-[150px] shadow-soft-xs focus-within:border-[#7BB33B] focus-within:ring-2 focus-within:ring-[#7BB33B]/20 transition">
                  <Filter className="w-3.5 h-3.5 text-stone-400 mr-1.5 shrink-0" />
                  <select
                    value={selectedRootId}
                    onChange={(e) => {
                      hasInitializedFromPreloadedRef.current = false;
                      setSelectedRootId(e.target.value);
                    }}
                    className="bg-transparent text-stone-800 text-xs font-mono font-medium focus:outline-none cursor-pointer w-full max-w-full sm:max-w-[200px] truncate"
                  >
                    <option value="ALL">All Morphemes ({availableRoots.length} roots)</option>
                    {groupedRootsForSelect.map((group) => {
                      if (group.roots.length === 0) return null;
                      return (
                        <optgroup
                          key={group.id}
                          label={`${group.icon} ${group.name} (${group.roots.length})`}
                        >
                          {group.roots.map((root) => (
                            <option key={root.id} value={root.id}>
                              [{root.morpheme.toUpperCase()}] {root.core_meaning}
                            </option>
                          ))}
                        </optgroup>
                      );
                    })}
                    {prefixMorphemes.length > 0 && (
                      <optgroup label={`🧩 Prefixes (${prefixMorphemes.slice(0, 15).length})`}>
                        {prefixMorphemes.slice(0, 15).map((p) => (
                          <option key={p.id} value={`prefix:${p.cleanToken}`}>
                            Prefix {p.cleanToken} ({p.wordCount} words)
                          </option>
                        ))}
                      </optgroup>
                    )}
                    {suffixMorphemes.length > 0 && (
                      <optgroup label={`🏷️ Suffixes (${suffixMorphemes.slice(0, 15).length})`}>
                        {suffixMorphemes.slice(0, 15).map((s) => (
                          <option key={s.id} value={`suffix:${s.cleanToken}`}>
                            Suffix {s.cleanToken} ({s.wordCount} words)
                          </option>
                        ))}
                      </optgroup>
                    )}
                  </select>
                </div>

                <div className="relative flex-1 sm:max-w-[160px] min-w-[120px]">
                  <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-stone-400" />
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Search words..."
                    className="w-full bg-white text-stone-800 font-mono text-xs pl-8 pr-7 py-1.5 border border-stone-200 rounded-xl shadow-soft-xs focus:outline-none focus:border-[#7BB33B] focus:ring-2 focus:ring-[#7BB33B]/20 transition placeholder:text-stone-400"
                  />
                  {searchTerm && (
                    <button
                      onClick={() => setSearchTerm('')}
                      className="absolute right-2 top-2 text-stone-400 hover:text-stone-700"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {/* Primary Launcher Button: Custom Practice Session */}
                <button
                  type="button"
                  onClick={() => {
                    if (String(selectedRootId).startsWith('prefix:')) {
                      handleOpenCustomSession({ morpheme: { type: 'prefix', cleanToken: String(selectedRootId).slice(7) } });
                    } else if (String(selectedRootId).startsWith('suffix:')) {
                      handleOpenCustomSession({ morpheme: { type: 'suffix', cleanToken: String(selectedRootId).slice(7) } });
                    } else if (selectedRootId !== 'ALL') {
                      handleOpenCustomSession([Number(selectedRootId)]);
                    } else {
                      handleOpenCustomSession([]);
                    }
                  }}
                  className="flex items-center justify-center space-x-1.5 px-3.5 py-1.5 bg-[#7BB33B] hover:bg-[#6FA334] text-white font-sans font-bold text-xs rounded-xl shadow-soft-xs hover:shadow-soft-sm transition-all shrink-0"
                  title="Configure custom 15-card practice session"
                >
                  <Sliders className="w-3.5 h-3.5" />
                  <span>Custom Deck</span>
                </button>
              </div>
            </div>
          </div>

          {/* DEDICATED STUDY DECK COMPONENT */}
          <StudyDeck
            sessionDeck={sessionDeck}
            currentIndex={currentIndex}
            isFlipped={isFlipped}
            setIsFlipped={setIsFlipped}
            submitting={submitting}
            feedback={feedback}
            showRootHints={showRootHints}
            onToggleRootHints={handleToggleRootHints}
            onSpeak={handleSpeak}
            onOpenMorpheme={handleOpenMorpheme}
            onResponse={handleResponse}
            isAdminMode={isAdminMode}
            onEditWordVerification={(w) => setEditingReviewWord(w)}
            subsetPracticeInfo={subsetPracticeInfo}
            isSessionComplete={isSessionComplete}
            roundStats={roundStats}
            sessionRound={sessionRound}
            isGuestMode={isGuestMode}
            dailyDateFormatted={dailyDateFormatted}
            onOpenAuth={onOpenAuth}
            onNextRound={() => initializeSession(true)}
            onRestartSession={() => {
              setCurrentIndex(0);
              setIsFlipped(false);
              setIsSessionComplete(false);
              const resetStats = { correct: 0, total: 0 };
              setRoundStats(resetStats);
              if (isGuestMode) {
                if (onSaveGuestSession) {
                  onSaveGuestSession({
                    currentIndex: 0,
                    roundStats: resetStats,
                    isSessionComplete: false,
                    deck: sessionDeck
                  });
                }
              } else {
                setSessionDeck(prev => shuffleWithMorphemeVariety(prev));
              }
            }}
            onReviewProgress={() => handleAttemptTabChange('progress')}
            onOpenCustomModal={() => handleOpenCustomSession(selectedRootId !== 'ALL' ? [Number(selectedRootId)] : [])}
            onEditTargets={() =>
              handleOpenPracticeSetup({
                morphemeIds: subsetPracticeInfo?.targetMorphemeIds || [],
                source: 'study',
              })
            }
            onExitSession={handleClearSubsetPractice}
            onResetFilters={() => {
              hasInitializedFromPreloadedRef.current = false;
              setSelectedLanguage('ALL');
              setSelectedRootId('ALL');
              setSearchTerm('');
            }}
          />

        </div>
      )}

      {/* ---------------------------------------------------------------------- */}
      {/* TAB 2: MORPHEME EXPLORER (ROOTS, PREFIXES, SUFFIXES) */}
      {/* ---------------------------------------------------------------------- */}
      {subTab === 'explorer' && (
        <div className="space-y-6">
          {/* Explorer Filter Bar with Morpheme Switcher, Pathway & Search */}
          <div className="bg-white border-2 border-[#111410] shadow-[3px_3px_0px_0px_#111410] p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              {/* Morpheme Type Switcher (Roots / Prefixes / Suffixes) */}
              <div className="flex flex-wrap items-center gap-1 font-mono text-xs">
                {[
                  { key: 'ROOT', label: 'ROOTS', count: filteredExplorerRoots.length },
                  { key: 'PREFIX', label: 'PREFIXES', count: filteredExplorerPrefixes.length },
                  { key: 'SUFFIX', label: 'SUFFIXES', count: filteredExplorerSuffixes.length },
                ].map((f) => (
                  <button
                    key={f.key}
                    type="button"
                    onClick={() => setExplorerMorphemeType(f.key)}
                    className={`px-3 py-1.5 font-black uppercase border-2 border-[#111410] transition ${
                      explorerMorphemeType === f.key
                        ? 'bg-[#7BB33B] text-white shadow-[2px_2px_0px_0px_#111410]'
                        : 'bg-[#FAFBF8] text-[#111410] hover:bg-white'
                    }`}
                  >
                    {f.label} ({f.count})
                  </button>
                ))}
              </div>

              {explorerMorphemeType === 'ROOT' && (
                <>
                  {/* Dual Learning Mode Pathway Segmented Control */}
                  <PathwayToggle
                    currentPathway={learningPathway}
                    onPathwayChange={handlePathwayChange}
                  />

                  {/* Origin Filter */}
                  <OriginFilterControl
                    selectedOrigin={selectedLanguage}
                    onChange={handleLanguageChange}
                    roots={roots}
                    variant="bordered"
                    label="ORIGIN:"
                    uppercaseButtons
                  />
                </>
              )}
            </div>

            <div className="relative max-w-sm w-full">
              <Search className="w-4 h-4 absolute left-3 top-2.5 text-[#62685E]" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="SEARCH ROOTS, PREFIXES, SUFFIXES, OR WORDS..."
                className="w-full bg-[#FAFBF8] text-[#111410] font-mono font-bold text-xs pl-9 pr-8 py-2 border-2 border-[#111410] shadow-[2px_2px_0px_0px_#111410] focus:outline-none uppercase"
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => setSearchTerm('')}
                  className="absolute right-2.5 top-2.5 text-[#42281D]"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          {/* VIEW 1: PREFIX EXPLORER */}
          {explorerMorphemeType === 'PREFIX' && (
            <div className="space-y-6 animate-fade-in">
              <div className="bg-[#EDF5E5] border-2 border-[#111410] p-4 shadow-[4px_4px_0px_0px_#111410] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start sm:items-center space-x-3">
                  <div className="w-10 h-10 bg-white border-2 border-[#111410] shadow-[2px_2px_0px_0px_#111410] flex items-center justify-center shrink-0 text-xl">
                    🧩
                  </div>
                  <div>
                    <div className="flex items-center space-x-2">
                      <h2 className="text-sm font-black font-sans uppercase text-[#2F441E] tracking-tight">
                        Prefix Morphemes · Direction, Negation & Intensity
                      </h2>
                      <span className="text-[9px] font-mono font-black uppercase px-1.5 py-0.2 bg-[#7BB33B] text-white border border-[#111410]">
                        Prefix Lexicon
                      </span>
                    </div>
                    <p className="text-xs font-mono text-[#42281D] mt-0.5">
                      Prefixes attach to the front of base roots to convey direction, negation, or intensity. Click "Study This Prefix" to practice flashcards for its words.
                    </p>
                  </div>
                </div>
                <div className="flex items-center space-x-2 shrink-0">
                  <span className="text-[11px] font-mono font-bold uppercase px-2.5 py-1 bg-white border border-[#111410] text-[#2F441E]">
                    {filteredExplorerPrefixes.length} Prefixes
                  </span>
                </div>
              </div>

              {filteredExplorerPrefixes.length === 0 ? (
                <div className="bg-white border-2 border-[#111410] shadow-[4px_4px_0px_0px_#111410] p-10 text-center space-y-3">
                  <div className="w-12 h-12 bg-[#FAFBF8] border-2 border-[#111410] flex items-center justify-center mx-auto text-xl">
                    🔍
                  </div>
                  <h3 className="text-sm font-black font-mono uppercase text-[#111410]">
                    No Prefixes Found
                  </h3>
                  <p className="text-xs font-mono text-[#62685E]">
                    No prefixes matched your search query "{searchTerm}".
                  </p>
                  <button
                    type="button"
                    onClick={() => setSearchTerm('')}
                    className="px-4 py-2 bg-[#7BB33B] text-white font-mono text-xs font-black uppercase border-2 border-[#111410] shadow-[2px_2px_0px_0px_#111410]"
                  >
                    Clear Filter
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                  {filteredExplorerPrefixes.map(p => (
                    <div
                      key={p.id}
                      className="bg-white border-2 border-[#111410] shadow-[4px_4px_0px_0px_#111410] p-5 flex flex-col justify-between hover:translate-x-[-1px] hover:translate-y-[-1px] transition"
                    >
                      <div>
                        <div className="border-b-2 border-[#111410] pb-2.5 mb-3 flex items-center justify-between">
                          <span className="font-mono text-base font-black text-[#111410] uppercase tracking-wider">
                            {p.title}
                          </span>
                          <div className="flex items-center space-x-1.5">
                            <span className="text-[10px] font-mono px-2 py-0.5 bg-[#EDF5E5] text-[#2F441E] border border-[#111410] uppercase font-bold">
                              PREFIX
                            </span>
                            <span className="text-[10px] font-mono px-2 py-0.5 bg-[#FAFBF8] border border-[#111410] font-bold text-[#62685E]">
                              {p.wordCount} Words
                            </span>
                          </div>
                        </div>

                        <div className="space-y-2 mb-4">
                          <p className="text-sm font-serif italic text-[#42281D] leading-snug">
                            "{p.core_meaning}"
                          </p>
                        </div>

                        <div className="space-y-1.5">
                          <span className="text-[9px] font-mono font-bold uppercase text-[#62685E] block">
                            Derivative Words:
                          </span>
                          <div className="flex flex-wrap gap-1">
                            {p.words.slice(0, 6).map((w, i) => (
                              <span
                                key={w.id || i}
                                className="px-2 py-0.5 bg-[#FAFBF8] border border-[#111410] text-[10px] font-mono font-bold uppercase text-[#111410]"
                              >
                                {w.word}
                              </span>
                            ))}
                            {p.words.length > 6 && (
                              <span className="px-1.5 py-0.5 text-[10px] font-mono text-[#62685E]">
                                +{p.words.length - 6} more
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleLaunchPrefixPractice(p.cleanToken)}
                        className="mt-5 w-full flex items-center justify-center space-x-2 py-2 bg-[#7BB33B] hover:bg-[#84C341] text-white border-2 border-[#111410] shadow-[2px_2px_0px_0px_#111410] font-mono text-xs font-black uppercase tracking-wider transition active:translate-x-[1px] active:translate-y-[1px]"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Study This Prefix ({p.wordCount})</span>
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* VIEW 2: SUFFIX EXPLORER */}
          {explorerMorphemeType === 'SUFFIX' && (
            <div className="space-y-6 animate-fade-in">
              <div className="bg-[#FAFBF8] border-2 border-[#111410] p-4 shadow-[4px_4px_0px_0px_#111410] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start sm:items-center space-x-3">
                  <div className="w-10 h-10 bg-white border-2 border-[#111410] shadow-[2px_2px_0px_0px_#111410] flex items-center justify-center shrink-0 text-xl">
                    🏷️
                  </div>
                  <div>
                    <div className="flex items-center space-x-2">
                      <h2 className="text-sm font-black font-sans uppercase text-[#111410] tracking-tight">
                        Suffix Morphemes · Grammatical Roles & Nuance
                      </h2>
                      <span className="text-[9px] font-mono font-black uppercase px-1.5 py-0.2 bg-[#111410] text-white border border-[#111410]">
                        Suffix Lexicon
                      </span>
                    </div>
                    <p className="text-xs font-mono text-[#42281D] mt-0.5">
                      Suffixes govern grammatical parts of speech (noun, adjective, verb) or convey condition, degree, or capacity. Click "Study This Suffix" to practice flashcards for its words.
                    </p>
                  </div>
                </div>
                <div className="flex items-center space-x-2 shrink-0">
                  <span className="text-[11px] font-mono font-bold uppercase px-2.5 py-1 bg-white border border-[#111410] text-[#111410]">
                    {filteredExplorerSuffixes.length} Suffixes
                  </span>
                </div>
              </div>

              {filteredExplorerSuffixes.length === 0 ? (
                <div className="bg-white border-2 border-[#111410] shadow-[4px_4px_0px_0px_#111410] p-10 text-center space-y-3">
                  <div className="w-12 h-12 bg-[#FAFBF8] border-2 border-[#111410] flex items-center justify-center mx-auto text-xl">
                    🔍
                  </div>
                  <h3 className="text-sm font-black font-mono uppercase text-[#111410]">
                    No Suffixes Found
                  </h3>
                  <p className="text-xs font-mono text-[#62685E]">
                    No suffixes matched your search query "{searchTerm}".
                  </p>
                  <button
                    type="button"
                    onClick={() => setSearchTerm('')}
                    className="px-4 py-2 bg-[#7BB33B] text-white font-mono text-xs font-black uppercase border-2 border-[#111410] shadow-[2px_2px_0px_0px_#111410]"
                  >
                    Clear Filter
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                  {filteredExplorerSuffixes.map(s => (
                    <div
                      key={s.id}
                      className="bg-white border-2 border-[#111410] shadow-[4px_4px_0px_0px_#111410] p-5 flex flex-col justify-between hover:translate-x-[-1px] hover:translate-y-[-1px] transition"
                    >
                      <div>
                        <div className="border-b-2 border-[#111410] pb-2.5 mb-3 flex items-center justify-between">
                          <span className="font-mono text-base font-black text-[#111410] uppercase tracking-wider">
                            {s.title}
                          </span>
                          <div className="flex items-center space-x-1.5">
                            <span className="text-[10px] font-mono px-2 py-0.5 bg-[#FAFBF8] text-[#111410] border border-[#111410] uppercase font-bold">
                              SUFFIX
                            </span>
                            <span className="text-[10px] font-mono px-2 py-0.5 bg-[#EDF5E5] text-[#2F441E] border border-[#111410] font-bold">
                              {s.wordCount} Words
                            </span>
                          </div>
                        </div>

                        <div className="space-y-2 mb-4">
                          <p className="text-sm font-serif italic text-[#42281D] leading-snug">
                            "{s.core_meaning}"
                          </p>
                        </div>

                        <div className="space-y-1.5">
                          <span className="text-[9px] font-mono font-bold uppercase text-[#62685E] block">
                            Derivative Words:
                          </span>
                          <div className="flex flex-wrap gap-1">
                            {s.words.slice(0, 6).map((w, i) => (
                              <span
                                key={w.id || i}
                                className="px-2 py-0.5 bg-[#FAFBF8] border border-[#111410] text-[10px] font-mono font-bold uppercase text-[#111410]"
                              >
                                {w.word}
                              </span>
                            ))}
                            {s.words.length > 6 && (
                              <span className="px-1.5 py-0.5 text-[10px] font-mono text-[#62685E]">
                                +{s.words.length - 6} more
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleLaunchSuffixPractice(s.cleanToken)}
                        className="mt-5 w-full flex items-center justify-center space-x-2 py-2 bg-[#7BB33B] hover:bg-[#84C341] text-white border-2 border-[#111410] shadow-[2px_2px_0px_0px_#111410] font-mono text-xs font-black uppercase tracking-wider transition active:translate-x-[1px] active:translate-y-[1px]"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Study This Suffix ({s.wordCount})</span>
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* VIEW 3: ROOTS EXPLORER */}
          {explorerMorphemeType === 'ROOT' && (
            <div className="space-y-6 animate-fade-in">
              {/* Active Learning Mode Perspective Explanation Banner */}
          {learningPathway === PATHWAY_THEMATIC ? (
            <div className="bg-[#EDF5E5] border-2 border-[#111410] p-4 shadow-[4px_4px_0px_0px_#111410] flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-fade-in">
              <div className="flex items-start sm:items-center space-x-3">
                <div className="w-10 h-10 bg-white border-2 border-[#111410] shadow-[2px_2px_0px_0px_#111410] flex items-center justify-center shrink-0 text-xl">
                  🧠
                </div>
                <div>
                  <div className="flex items-center space-x-2">
                    <h2 className="text-sm font-black font-sans uppercase text-[#2F441E] tracking-tight">
                      Thematic Pathways · Semantic Network Perspective
                    </h2>
                    <span className="text-[9px] font-mono font-black uppercase px-1.5 py-0.2 bg-[#7BB33B] text-white border border-[#111410]">
                      Active Mode
                    </span>
                  </div>
                  <p className="text-xs font-mono text-[#42281D] mt-0.5">
                    Root families grouped into semantic conceptual clusters (Motion & Travel, Force & Transformation, Position & Holding, Senses & Perception, Cognition, etc.) to build an interconnected narrative network.
                  </p>
                </div>
              </div>
              <div className="flex items-center space-x-2 shrink-0">
                <span className="text-[11px] font-mono font-bold uppercase px-2.5 py-1 bg-white border border-[#111410] text-[#2F441E]">
                  {filteredExplorerRoots.length} Roots · {groupedExplorerRoots.filter(g => g.roots.length > 0).length} Clusters
                </span>
              </div>
            </div>
          ) : (
            <div className="bg-[#FFFBEB] border-2 border-[#111410] p-4 shadow-[4px_4px_0px_0px_#111410] flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-fade-in">
              <div className="flex items-start sm:items-center space-x-3">
                <div className="w-10 h-10 bg-white border-2 border-[#111410] shadow-[2px_2px_0px_0px_#111410] flex items-center justify-center shrink-0 text-xl">
                  ⚡
                </div>
                <div>
                  <div className="flex items-center space-x-2">
                    <h2 className="text-sm font-black font-sans uppercase text-[#92400E] tracking-tight">
                      Core Yield · 80/20 SAT & ACT Frequency Tiers
                    </h2>
                    <span className="text-[9px] font-mono font-black uppercase px-1.5 py-0.2 bg-[#F59E0B] text-black border border-[#111410]">
                      Active Mode
                    </span>
                  </div>
                  <p className="text-xs font-mono text-[#78350F] mt-0.5">
                    Roots organized by SAT/ACT frequency tiers (Tier 1 High-Yield, Tier 2 Multipliers, Tier 3 Advanced) for a direct, high-leverage 80/20 test-prep strategy.
                  </p>
                </div>
              </div>
              <div className="flex items-center space-x-2 shrink-0">
                <span className="text-[11px] font-mono font-bold uppercase px-2.5 py-1 bg-white border border-[#111410] text-[#92400E]">
                  {filteredExplorerRoots.length} Roots · 3 Yield Tiers
                </span>
              </div>
            </div>
          )}

          {/* Grouped Root Sections (Semantic Clusters or Yield Tiers) */}
          {groupedExplorerRoots.filter(group => group.roots.length > 0).length === 0 ? (
            <div className="bg-white border-2 border-[#111410] shadow-[4px_4px_0px_0px_#111410] p-10 text-center space-y-3">
              <div className="w-12 h-12 bg-[#FAFBF8] border-2 border-[#111410] flex items-center justify-center mx-auto text-xl">
                🔍
              </div>
              <h3 className="text-sm font-black font-mono uppercase text-[#111410]">
                No Root Families Found
              </h3>
              <p className="text-xs font-mono text-[#62685E]">
                No roots matched your search query "{searchTerm}" under the {selectedLanguage} origin filter.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchTerm('');
                  setSelectedLanguage('ALL');
                }}
                className="px-4 py-2 bg-[#7BB33B] text-white font-mono text-xs font-black uppercase border-2 border-[#111410] shadow-[2px_2px_0px_0px_#111410]"
              >
                Clear Filters
              </button>
            </div>
          ) : (
            <div className="space-y-8">
              {groupedExplorerRoots
                .filter(group => group.roots.length > 0)
                .map((group) => (
                  <div key={group.id} className="space-y-4">
                    {/* Group Header Banner */}
                    <div className="bg-white border-2 border-[#111410] shadow-[4px_4px_0px_0px_#111410] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-start sm:items-center space-x-3">
                        <span className="text-2xl select-none shrink-0">{group.icon}</span>
                        <div>
                          <div className="flex items-center space-x-2">
                            <h3 className="text-base font-black font-sans uppercase text-[#111410]">
                              {group.name}
                            </h3>
                            <span className="text-[10px] font-mono font-bold px-2 py-0.5 bg-[#FAFBF8] border border-[#111410] uppercase text-[#62685E]">
                              {group.roots.length} {group.roots.length === 1 ? 'Root Family' : 'Root Families'}
                            </span>
                          </div>
                          <p className="text-xs font-mono text-[#42281D] mt-0.5">
                            {group.description}
                          </p>
                        </div>
                      </div>

                      {/* Quick Practice Launcher for this Group */}
                      <button
                        type="button"
                        onClick={() => handleOpenCustomSession(group.roots.map(r => r.id))}
                        className="flex items-center space-x-1.5 px-3 py-1.5 bg-white hover:bg-[#EDF5E5] text-stone-700 hover:text-[#2F441E] font-sans text-xs font-bold rounded-xl border border-stone-200 shadow-soft-xs transition shrink-0 self-start sm:self-auto"
                        title={`Start custom practice with all ${group.roots.length} roots in this ${learningPathway === PATHWAY_THEMATIC ? 'cluster' : 'tier'}`}
                      >
                        <Sparkles className="w-3.5 h-3.5 text-[#7BB33B]" />
                        <span>Practice {learningPathway === PATHWAY_THEMATIC ? 'Cluster' : 'Tier'} ({group.roots.length})</span>
                      </button>
                    </div>

                    {/* Root Bento Grid for this group */}
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                      {group.roots.map((root) => {
                        const rootWords = publishedWords.filter(w => wordHasRootId(w, root.id));
                        const isHighlightedRoot = Number(highlightedExplorerRootId) === Number(root.id);

                        return (
                          <div
                            key={root.id}
                            ref={(el) => {
                              if (el) explorerRootRefs.current[root.id] = el;
                            }}
                            className={`bg-white rounded-2xl p-5 flex flex-col justify-between transition-all duration-200 ${
                              isHighlightedRoot
                                ? 'border-2 border-[#7BB33B] ring-2 ring-[#7BB33B]/30 shadow-soft-md'
                                : 'border border-stone-200/90 shadow-soft-xs hover:shadow-soft-md'
                            }`}
                          >
                            <div>
                              {/* Card Header with Morpheme, Origin, and Pathway Badges */}
                              <div className="border-b border-stone-100 pb-2.5 mb-3">
                                <div className="flex items-center justify-between">
                                  <span className="font-mono text-sm font-bold text-stone-900 tracking-wider">
                                    [{root.morpheme.toUpperCase()}]
                                  </span>
                                  <div className="flex items-center space-x-1.5">
                                    <span className="text-[10px] font-sans px-2 py-0.5 bg-[#EDF5E5] text-[#2F441E] border border-[#7BB33B]/30 rounded-full font-semibold">
                                      {root.language}
                                    </span>
                                    <span className="text-[10px] font-mono px-2 py-0.5 bg-stone-50 border border-stone-200 rounded-full text-stone-500">
                                      {rootWords.length} Words
                                    </span>
                                  </div>
                                </div>

                                {/* Pathway Dual Tagging Badges */}
                                <div className="flex flex-wrap items-center gap-1.5 mt-2">
                                  <span
                                    className={`text-[10px] font-sans font-medium px-2 py-0.5 rounded-full border ${
                                      learningPathway === PATHWAY_THEMATIC
                                        ? 'bg-[#EDF5E5] text-[#2F441E] border-[#7BB33B]/40 font-semibold'
                                        : 'bg-stone-50 text-stone-600 border-stone-200'
                                    }`}
                                    title={`Thematic Cluster: ${root.thematic_cluster}`}
                                  >
                                    🧠 {root.thematic_cluster || 'Motion & Travel'}
                                  </span>
                                  <span
                                    className={`text-[10px] font-sans font-medium px-2 py-0.5 rounded-full border ${
                                      learningPathway === PATHWAY_YIELD
                                        ? 'bg-amber-50 text-amber-800 border-amber-200 font-semibold'
                                        : 'bg-stone-50 text-stone-600 border-stone-200'
                                    }`}
                                    title={`SAT/ACT Frequency Tier: ${root.sat_tier}`}
                                  >
                                    ⚡ {root.sat_tier || 'Tier 1 High-Yield'}
                                  </span>
                                </div>
                              </div>

                              {/* Kinetic Root Animation Preview (plays on hover or click) */}
                              {hasRootAnimation(root.morpheme) && (
                                <div className="mb-3">
                                  <RootKineticStage
                                    morpheme={root.morpheme}
                                    size="sm"
                                    trigger="hover"
                                    fullWidth={true}
                                    showCaption={false}
                                  />
                                </div>
                              )}

                              {/* Core Meaning & Key */}
                              <div className="space-y-2 mb-4">
                                <p className="text-sm font-serif italic text-stone-700 leading-snug">
                                  "{root.core_meaning}"
                                </p>
                                {root.mnemonic && (
                                  <div className="text-xs font-sans text-stone-600 bg-stone-50/80 p-2.5 rounded-xl border border-stone-200/80">
                                    <span className="font-bold text-[#2F441E] uppercase mr-1 text-[10px] font-mono">Key:</span>
                                    {root.mnemonic}
                                  </div>
                                )}
                              </div>

                              {/* Word Families Sample */}
                              <div className="space-y-1.5">
                                <span className="text-[10px] font-sans font-bold uppercase text-stone-400 block">
                                  Family Derivatives:
                                </span>
                                <div className="flex flex-wrap gap-1">
                                  {rootWords.slice(0, 5).map((w, i) => (
                                    <button
                                      key={w.id || i}
                                      type="button"
                                      onClick={() => {
                                        if (isAdminMode) {
                                          setEditingReviewWord(w);
                                        }
                                      }}
                                      className={`px-2 py-0.5 border text-xs font-sans rounded-md transition ${
                                        isAdminMode
                                          ? 'hover:bg-[#EDF5E5] hover:border-[#7BB33B] cursor-pointer'
                                          : 'cursor-default'
                                      } ${
                                        w.review?.verified
                                          ? 'bg-[#EDF5E5] text-[#2F441E] border-[#7BB33B]/40 font-medium'
                                          : 'bg-stone-50 border-stone-200 text-stone-700'
                                      }`}
                                      title={isAdminMode ? `Click to review and verify "${w.word}"` : undefined}
                                    >
                                      {w.review?.verified && <span className="mr-1 text-[#7BB33B]">✓</span>}
                                      {w.word}
                                    </button>
                                  ))}
                                  {rootWords.length > 5 && (
                                    <span className="px-1.5 py-0.5 text-xs text-stone-400">
                                      +{rootWords.length - 5} more
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>

                            {/* Explore Root Details & Launch Practice */}
                            <div className="mt-5 flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  setHighlightedExplorerRootId(root.id);
                                  handleOpenMorpheme({ type: 'root', root });
                                }}
                                className="px-3.5 py-2 bg-white hover:bg-[#EDF5E5] text-stone-700 hover:text-[#2F441E] border border-stone-200 rounded-xl shadow-soft-xs font-sans text-xs font-bold transition-all"
                                title={`Inspect [${root.morpheme.toUpperCase()}] details and word family`}
                              >
                                Explore
                              </button>
                              <button
                                onClick={() => handleLaunchRootPractice(root.id)}
                                className="flex-1 flex items-center justify-center space-x-2 py-2 bg-[#7BB33B] hover:bg-[#6FA334] text-white rounded-xl shadow-soft-xs hover:shadow-soft-sm font-sans text-xs font-bold transition-all"
                              >
                                <Sparkles className="w-3.5 h-3.5" />
                                <span>Study This Root</span>
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
            </div>
          )}
              </div>
            )}
        </div>
      )}

      {/* ---------------------------------------------------------------------- */}
      {/* TAB 3: VOCAB PROGRESS & MASTERY */}
      {/* ---------------------------------------------------------------------- */}
      {subTab === 'progress' && (
        <DashboardView
          stats={stats || vocabStats}
          onSelectRoot={(rootId) => {
            handleOpenPracticeSetup({
              rootIds: [Number(rootId)],
              source: 'progress',
            });
          }}
          onNavigateMode={() => handleAttemptTabChange('study')}
        />
      )}

      {/* ---------------------------------------------------------------------- */}
      {/* TAB 4: ROOT GRAPH (ETYMOLOGY KNOWLEDGE GRAPH) */}
      {/* ---------------------------------------------------------------------- */}
      {subTab === 'graph' && (
        <VocabGraphView
          initialRoots={isAdminMode ? roots : publishedRoots}
          isAdminMode={isAdminMode}
          onUpdateWordReview={onUpdateWordReview}
          onUpdateWord={onUpdateWord}
          onNavigateStudy={(word) => {
            if (word) {
              handleSelectSingleWord(word);
            } else {
              handleAttemptTabChange('study');
            }
          }}
          onSelectRootPractice={(rootId) => {
            handleOpenCustomSession([Number(rootId)]);
          }}
          onOpenMorpheme={handleOpenMorpheme}
          trajectoryRestoreTarget={trajectoryRestoreTarget}
        />
      )}

      {/* CONFIGURABLE CUSTOM PRACTICE SESSION MODAL */}
      <CustomPracticeModal
        isOpen={isCustomModalOpen}
        onClose={() => {
          setIsCustomModalOpen(false);
          setCustomModalInitialMorpheme(null);
          setCustomModalInitialMorphemes([]);
        }}
        roots={publishedRoots}
        words={publishedWords}
        initialSelectedRootIds={customModalInitialRoots}
        initialSelectedMorphemes={customModalInitialMorphemes}
        initialMorpheme={customModalInitialMorpheme}
        onLaunchSession={handleLaunchCustomSession}
      />

      {/* DEDICATED EDITORIAL REVIEW MODAL (ACTIVE IN REVIEW MODE) */}
      <EditorialReviewModal
        isOpen={Boolean(editingReviewWord)}
        onClose={() => setEditingReviewWord(null)}
        words={words}
        roots={roots}
        initialWord={editingReviewWord}
        onSaveReview={(wordKey, review) => {
          if (onUpdateWordReview) {
            onUpdateWordReview(wordKey, review);
          }
        }}
        onUpdateWord={onUpdateWord}
        onCreateRoot={onCreateRoot}
        onUpdateRoot={onUpdateRoot}
      />

    </div>
  );
}
