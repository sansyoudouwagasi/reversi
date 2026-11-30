import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  DEFAULT_ROTATION_RULE,
  applyMove,
  buildSingleRingDirections,
  chooseCpuDecision,
  cloneBoard,
  countDiscs,
  createInitialBoard,
  determineWinner,
  getOpponent,
  getRingIndex,
  getValidMoves,
  resolveNextTurn,
  rotateBoardByRings,
  rotateCoord,
  toNotation,
  type Board,
  type CpuDifficulty,
  type DiscColor,
  type GameMode,
  type GamePhase,
  type Position,
  type RingIndex,
  type RotationDirection,
  type RotationMode,
  type RotationRuleConfig,
  type SelectableRingIndex,
  type SelectableRotationDirection,
  type TurnHistoryEntry,
} from '../game';

const TIMINGS = {
  normal: {
    flipMs: 400,
    rotateSingleMs: 540,
    rotateStaggerMs: 140,
    rotateBufferMs: 40,
    cpuRingSelectMs: 420,
    passMs: 1400,
    cpuThinkMs: 480,
  },
  fast: {
    flipMs: 240,
    rotateSingleMs: 320,
    rotateStaggerMs: 80,
    rotateBufferMs: 30,
    cpuRingSelectMs: 240,
    passMs: 1000,
    cpuThinkMs: 280,
  },
} as const;

export type AnimationSpeed = keyof typeof TIMINGS;

export interface RotateTimingCss {
  singleMs: number;
  staggerMs: number;
}

interface PendingRotationContext {
  boardAfterFlip: Board;
  placed: Position;
  actingColor: DiscColor;
}

export interface ReversiGameState {
  board: Board;
  currentTurn: DiscColor;
  phase: GamePhase;
  isRotationAnimating: boolean;
  isAwaitingRingSelection: boolean;
  activeRingDirections: Record<RingIndex, RotationDirection>;
  highlightedRing: SelectableRingIndex | null;
  highlightedDirection: SelectableRotationDirection | null;
  validMoves: Position[];
  counts: { black: number; white: number; empty: number };
  winner: DiscColor | 'draw' | null;
  passedColor: DiscColor | null;
  lastPlaced: Position | null;
  lastFlipped: Position[];
  history: TurnHistoryEntry[];
  gameMode: GameMode;
  cpuDifficulty: CpuDifficulty;
  playerColor: DiscColor;
  animationSpeed: AnimationSpeed;
  rotateTiming: RotateTimingCss;
  rotationRule: RotationRuleConfig;
  canUndo: boolean;
}

export interface ReversiGameActions {
  playMove: (row: number, col: number) => void;
  selectRingToRotate: (
    ring: SelectableRingIndex,
    directionOverride?: SelectableRotationDirection,
  ) => void;
  undo: () => void;
  resetGame: () => void;
  setGameMode: (mode: GameMode) => void;
  setCpuDifficulty: (difficulty: CpuDifficulty) => void;
  setPlayerColor: (color: DiscColor) => void;
  setAnimationSpeed: (speed: AnimationSpeed) => void;
  setRotationMode: (mode: RotationMode) => void;
}

export function useReversiGame(): ReversiGameState & ReversiGameActions {
  const [board, setBoard] = useState<Board>(() => createInitialBoard());
  const [currentTurn, setCurrentTurn] = useState<DiscColor>('black');
  const [phase, setPhase] = useState<GamePhase>('idle');
  const [isRotationAnimating, setIsRotationAnimating] = useState(false);
  const [winner, setWinner] = useState<DiscColor | 'draw' | null>(null);
  const [passedColor, setPassedColor] = useState<DiscColor | null>(null);
  const [lastPlaced, setLastPlaced] = useState<Position | null>(null);
  const [lastFlipped, setLastFlipped] = useState<Position[]>([]);
  const [history, setHistory] = useState<TurnHistoryEntry[]>([]);

  const [gameMode, setGameModeState] = useState<GameMode>('pvp');
  const [cpuDifficulty, setCpuDifficulty] = useState<CpuDifficulty>('normal');
  const [playerColor, setPlayerColorState] = useState<DiscColor>('black');
  const [animationSpeed, setAnimationSpeed] = useState<AnimationSpeed>('normal');
  const [rotationRule, setRotationRule] = useState<RotationRuleConfig>(() => ({
    ...DEFAULT_ROTATION_RULE,
    ringDirections: { ...DEFAULT_ROTATION_RULE.ringDirections },
  }));
  const [activeRingDirections, setActiveRingDirections] = useState<
    Record<RingIndex, RotationDirection>
  >(() => ({ ...DEFAULT_ROTATION_RULE.ringDirections }));
  const [highlightedRing, setHighlightedRing] = useState<SelectableRingIndex | null>(null);
  const [highlightedDirection, setHighlightedDirection] =
    useState<SelectableRotationDirection | null>(null);

  const pendingRotationRef = useRef<PendingRotationContext | null>(null);
  const timersRef = useRef<number[]>([]);
  const timing = TIMINGS[animationSpeed];

  const clearAllTimers = useCallback(() => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];
  }, []);

  const schedule = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      timersRef.current = timersRef.current.filter((t) => t !== id);
      fn();
    }, ms);
    timersRef.current.push(id);
  }, []);

  useEffect(() => {
    return () => {
      clearAllTimers();
    };
  }, [clearAllTimers]);

  const cpuColor: DiscColor = getOpponent(playerColor);
  const isCpuTurn = gameMode === 'cpu' && currentTurn === cpuColor;

  const validMoves = useMemo(() => {
    if (phase !== 'idle') return [];
    return getValidMoves(board, currentTurn);
  }, [board, currentTurn, phase]);

  const counts = useMemo(() => countDiscs(board), [board]);

  const runRotationPhase = useCallback(
    (
      context: PendingRotationContext,
      directionsToApply: Record<RingIndex, RotationDirection>,
      selectedRing: SelectableRingIndex | null,
    ) => {
      pendingRotationRef.current = null;
      setActiveRingDirections(directionsToApply);
      setHighlightedRing(selectedRing);
      setHighlightedDirection(
        selectedRing !== null && directionsToApply[selectedRing] !== 'none'
          ? (directionsToApply[selectedRing] as SelectableRotationDirection)
          : null,
      );
      setPhase('rotating');
      setIsRotationAnimating(true);

      // 履歴の最新エントリへ実際に適用した回転リング情報を記録
      setHistory((prev) => {
        if (prev.length === 0) return prev;
        const next = [...prev];
        const last = next[next.length - 1];
        next[next.length - 1] = {
          ...last,
          selectedRing,
          ringDirectionsApplied: { ...directionsToApply },
        };
        return next;
      });

      const activeRings = ([0, 1, 2, 3] as const).filter(
        (ring) => directionsToApply[ring] !== 'none',
      );
      const isSingleRing = activeRings.length <= 1;
      const maxActiveRing = activeRings.length > 0 ? Math.max(...activeRings) : 0;
      const totalRotateMs =
        activeRings.length === 0
          ? 0
          : isSingleRing
            ? timing.rotateSingleMs + timing.rotateBufferMs
            : maxActiveRing * timing.rotateStaggerMs +
              timing.rotateSingleMs +
              timing.rotateBufferMs;

      schedule(() => {
        const rotatedBoard = rotateBoardByRings(
          context.boardAfterFlip,
          directionsToApply,
          rotationRule.quarterTurns,
        );

        const placedRing = getRingIndex(context.placed.row, context.placed.col);
        const rotatedPlaced = rotateCoord(
          context.placed.row,
          context.placed.col,
          directionsToApply[placedRing],
          rotationRule.quarterTurns,
        );

        setIsRotationAnimating(false);
        setHighlightedRing(null);
        setHighlightedDirection(null);
        setBoard(rotatedBoard);
        setLastPlaced(rotatedPlaced);
        setLastFlipped([]);

        const resolution = resolveNextTurn(rotatedBoard, context.actingColor);
        if (resolution.isGameOver || !resolution.nextColor) {
          setWinner(determineWinner(rotatedBoard));
          setPhase('gameOver');
          return;
        }

        if (resolution.passedColor) {
          // パス時は盤面を回転させず通知ののち次の手番へ移る
          setPassedColor(resolution.passedColor);
          setPhase('pass');
          schedule(() => {
            setPassedColor(null);
            setCurrentTurn(resolution.nextColor!);
            setPhase('idle');
          }, timing.passMs);
          return;
        }

        setCurrentTurn(resolution.nextColor);
        setPhase('idle');
      }, totalRotateMs);
    },
    [
      rotationRule.quarterTurns,
      schedule,
      timing.passMs,
      timing.rotateBufferMs,
      timing.rotateSingleMs,
      timing.rotateStaggerMs,
    ],
  );

  const executeMove = useCallback(
    (
      row: number,
      col: number,
      presetRing: SelectableRingIndex | null = null,
      presetDirection: SelectableRotationDirection | null = null,
    ) => {
      if (phase !== 'idle') return;

      const moveResult = applyMove(board, row, col, currentTurn);
      if (!moveResult) return;

      const boardSnapshot = cloneBoard(board);
      const actingColor = currentTurn;

      setHistory((prev) => [
        ...prev,
        {
          moveNumber: prev.length + 1,
          boardBeforeMove: boardSnapshot,
          turnColor: actingColor,
          move: { row, col },
          notation: toNotation({ row, col }),
          flippedCount: moveResult.flipped.length,
          selectedRing: null,
          ringDirectionsApplied: { ...rotationRule.ringDirections },
        },
      ]);

      // フェーズ1: 着手＆裏返しアニメーション
      setBoard(moveResult.board);
      setLastPlaced(moveResult.placed);
      setLastFlipped(moveResult.flipped);
      setPassedColor(null);
      setPhase('flipping');

      const context: PendingRotationContext = {
        boardAfterFlip: moveResult.board,
        placed: moveResult.placed,
        actingColor,
      };

      schedule(() => {
        if (
          rotationRule.mode === 'select-single-ring' ||
          rotationRule.mode === 'custom-direction'
        ) {
          pendingRotationRef.current = context;
          setPhase('selectingRing');

          // CPU手番なら選択したリング（＆方向）を一瞬ハイライトしてから自動回転へ進む
          if (presetRing !== null) {
            setHighlightedRing(presetRing);
            setHighlightedDirection(
              presetDirection ??
                (rotationRule.ringDirections[presetRing] === 'ccw' ? 'ccw' : 'cw'),
            );
            schedule(() => {
              const singleDirs = buildSingleRingDirections(
                presetRing,
                rotationRule.ringDirections,
                presetDirection ?? undefined,
              );
              runRotationPhase(context, singleDirs, presetRing);
            }, timing.cpuRingSelectMs);
          }
          return;
        }

        // 全枠自動回転モード
        runRotationPhase(context, rotationRule.ringDirections, null);
      }, timing.flipMs);
    },
    [
      board,
      currentTurn,
      phase,
      rotationRule.mode,
      rotationRule.ringDirections,
      runRotationPhase,
      schedule,
      timing.cpuRingSelectMs,
      timing.flipMs,
    ],
  );

  // 人間プレイヤーのセルクリックハンドラ（CPU手番中はブロック）
  const playMove = useCallback(
    (row: number, col: number) => {
      if (isCpuTurn) return;
      executeMove(row, col);
    },
    [executeMove, isCpuTurn],
  );

  // 1枠選択 / 枠＋方向選択モードで人間プレイヤーが回転対象を選んだときのハンドラ
  const selectRingToRotate = useCallback(
    (
      ring: SelectableRingIndex,
      directionOverride?: SelectableRotationDirection,
    ) => {
      if (phase !== 'selectingRing' || isCpuTurn) return;
      const context = pendingRotationRef.current;
      if (!context) return;

      const singleDirs = buildSingleRingDirections(
        ring,
        rotationRule.ringDirections,
        directionOverride,
      );
      runRotationPhase(context, singleDirs, ring);
    },
    [isCpuTurn, phase, rotationRule.ringDirections, runRotationPhase],
  );

  // フェイルセーフ: idle状態で万が一現在手番に合法手がない場合、自動的にパスまたは終局へ遷移させる
  useEffect(() => {
    if (phase !== 'idle') return;
    if (validMoves.length > 0) return;

    const opponent = getOpponent(currentTurn);
    const opponentMoves = getValidMoves(board, opponent);
    if (opponentMoves.length === 0) {
      setWinner(determineWinner(board));
      setPhase('gameOver');
      return;
    }

    setPassedColor(currentTurn);
    setPhase('pass');
    schedule(() => {
      setPassedColor(null);
      setCurrentTurn(opponent);
      setPhase('idle');
    }, timing.passMs);
  }, [board, currentTurn, phase, schedule, timing.passMs, validMoves.length]);

  // CPU手番の自動思考・着手（1枠選択モード時はリング選択まで決定）
  useEffect(() => {
    if (gameMode !== 'cpu' || phase !== 'idle' || currentTurn !== cpuColor) {
      return;
    }

    const id = window.setTimeout(() => {
      const decision = chooseCpuDecision(board, cpuColor, cpuDifficulty, rotationRule);
      if (decision) {
        executeMove(
          decision.move.row,
          decision.move.col,
          decision.selectedRing,
          decision.selectedDirection,
        );
      } else {
        const resolution = resolveNextTurn(board, getOpponent(cpuColor));
        if (resolution.isGameOver || !resolution.nextColor) {
          setWinner(determineWinner(board));
          setPhase('gameOver');
        }
      }
    }, timing.cpuThinkMs);

    return () => {
      window.clearTimeout(id);
    };
  }, [
    board,
    cpuColor,
    cpuDifficulty,
    currentTurn,
    executeMove,
    gameMode,
    phase,
    rotationRule,
    timing.cpuThinkMs,
  ]);

  const resetGame = useCallback(() => {
    clearAllTimers();
    pendingRotationRef.current = null;
    setBoard(createInitialBoard());
    setCurrentTurn('black');
    setPhase('idle');
    setIsRotationAnimating(false);
    setHighlightedRing(null);
    setHighlightedDirection(null);
    setWinner(null);
    setPassedColor(null);
    setLastPlaced(null);
    setLastFlipped([]);
    setHistory([]);
  }, [clearAllTimers]);

  const undo = useCallback(() => {
    if (history.length === 0) return;
    clearAllTimers();
    pendingRotationRef.current = null;

    let targetIndex = history.length - 1;
    if (gameMode === 'cpu') {
      // CPU対戦時は直前のプレイヤー自身の手番まで戻す
      while (targetIndex > 0 && history[targetIndex].turnColor !== playerColor) {
        targetIndex -= 1;
      }
    }

    const entry = history[targetIndex];
    setBoard(cloneBoard(entry.boardBeforeMove));
    setCurrentTurn(entry.turnColor);
    setPhase('idle');
    setIsRotationAnimating(false);
    setHighlightedRing(null);
    setHighlightedDirection(null);
    setWinner(null);
    setPassedColor(null);
    setLastPlaced(null);
    setLastFlipped([]);
    setHistory(history.slice(0, targetIndex));
  }, [clearAllTimers, gameMode, history, playerColor]);

  const setGameMode = useCallback(
    (mode: GameMode) => {
      setGameModeState(mode);
      resetGame();
    },
    [resetGame],
  );

  const setPlayerColor = useCallback(
    (color: DiscColor) => {
      setPlayerColorState(color);
      resetGame();
    },
    [resetGame],
  );

  const setRotationMode = useCallback(
    (mode: RotationMode) => {
      setRotationRule((prev) => ({
        ...prev,
        mode,
      }));
      setActiveRingDirections({ ...DEFAULT_ROTATION_RULE.ringDirections });
      resetGame();
    },
    [resetGame],
  );

  const isSingleRingRotating =
    (rotationRule.mode === 'select-single-ring' ||
      rotationRule.mode === 'custom-direction') &&
    ([0, 1, 2, 3] as const).filter((r) => activeRingDirections[r] !== 'none').length <= 1;

  return {
    board,
    currentTurn,
    phase,
    isRotationAnimating,
    isAwaitingRingSelection: phase === 'selectingRing' && !isCpuTurn,
    activeRingDirections,
    highlightedRing,
    highlightedDirection,
    validMoves: isCpuTurn ? [] : validMoves,
    counts,
    winner,
    passedColor,
    lastPlaced,
    lastFlipped,
    history,
    gameMode,
    cpuDifficulty,
    playerColor,
    animationSpeed,
    rotateTiming: {
      singleMs: timing.rotateSingleMs,
      staggerMs: isSingleRingRotating ? 0 : timing.rotateStaggerMs,
    },
    rotationRule,
    canUndo: history.length > 0,
    playMove,
    selectRingToRotate,
    undo,
    resetGame,
    setGameMode,
    setCpuDifficulty,
    setPlayerColor,
    setAnimationSpeed,
    setRotationMode,
  };
}
