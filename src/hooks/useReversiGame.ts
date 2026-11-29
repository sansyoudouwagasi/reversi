import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  DEFAULT_ROTATION_RULE,
  applyMove,
  chooseCpuMove,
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
  type RotationRuleConfig,
  type TurnHistoryEntry,
} from '../game';

const FLIP_DURATION_MS = 400;
const ROTATE_DURATION_MS = 620;
const PASS_NOTICE_MS = 1400;
const CPU_THINK_MS = 480;

export interface ReversiGameState {
  board: Board;
  currentTurn: DiscColor;
  phase: GamePhase;
  isRotationAnimating: boolean;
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
  rotationRule: RotationRuleConfig;
  canUndo: boolean;
}

export interface ReversiGameActions {
  playMove: (row: number, col: number) => void;
  undo: () => void;
  resetGame: () => void;
  setGameMode: (mode: GameMode) => void;
  setCpuDifficulty: (difficulty: CpuDifficulty) => void;
  setPlayerColor: (color: DiscColor) => void;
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
  const [rotationRule] = useState<RotationRuleConfig>(() => ({
    ...DEFAULT_ROTATION_RULE,
    ringDirections: { ...DEFAULT_ROTATION_RULE.ringDirections },
  }));

  const timersRef = useRef<number[]>([]);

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

  const executeMove = useCallback(
    (row: number, col: number) => {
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
          ringDirectionsApplied: { ...rotationRule.ringDirections },
        },
      ]);

      // フェーズ1: 着手＆裏返しアニメーション
      setBoard(moveResult.board);
      setLastPlaced(moveResult.placed);
      setLastFlipped(moveResult.flipped);
      setPassedColor(null);
      setPhase('flipping');

      // フェーズ2: 同心リング90度回転アニメーション
      schedule(() => {
        setPhase('rotating');
        setIsRotationAnimating(true);

        // フェーズ3: 回転確定＆次ターン判定
        schedule(() => {
          const rotatedBoard = rotateBoardByRings(
            moveResult.board,
            rotationRule.ringDirections,
            rotationRule.quarterTurns,
          );

          // 置いた駒の回転後座標へハイライトを追従させる
          const placedRing = getRingIndex(moveResult.placed.row, moveResult.placed.col);
          const rotatedPlaced = rotateCoord(
            moveResult.placed.row,
            moveResult.placed.col,
            rotationRule.ringDirections[placedRing],
            rotationRule.quarterTurns,
          );

          setIsRotationAnimating(false);
          setBoard(rotatedBoard);
          setLastPlaced(rotatedPlaced);
          setLastFlipped([]);

          const resolution = resolveNextTurn(rotatedBoard, actingColor);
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
            }, PASS_NOTICE_MS);
            return;
          }

          setCurrentTurn(resolution.nextColor);
          setPhase('idle');
        }, ROTATE_DURATION_MS);
      }, FLIP_DURATION_MS);
    },
    [board, currentTurn, phase, rotationRule, schedule],
  );

  // 人間プレイヤーのクリックハンドラ（CPU手番中はブロック）
  const playMove = useCallback(
    (row: number, col: number) => {
      if (isCpuTurn) return;
      executeMove(row, col);
    },
    [executeMove, isCpuTurn],
  );

  // CPU手番の自動思考・着手
  useEffect(() => {
    if (gameMode !== 'cpu' || phase !== 'idle' || currentTurn !== cpuColor) {
      return;
    }

    const id = window.setTimeout(() => {
      const move = chooseCpuMove(board, cpuColor, cpuDifficulty, rotationRule);
      if (move) {
        executeMove(move.row, move.col);
      }
    }, CPU_THINK_MS);

    return () => {
      window.clearTimeout(id);
    };
  }, [board, cpuColor, cpuDifficulty, currentTurn, executeMove, gameMode, phase, rotationRule]);

  const resetGame = useCallback(() => {
    clearAllTimers();
    setBoard(createInitialBoard());
    setCurrentTurn('black');
    setPhase('idle');
    setIsRotationAnimating(false);
    setWinner(null);
    setPassedColor(null);
    setLastPlaced(null);
    setLastFlipped([]);
    setHistory([]);
  }, [clearAllTimers]);

  const undo = useCallback(() => {
    if (history.length === 0) return;
    clearAllTimers();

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

  return {
    board,
    currentTurn,
    phase,
    isRotationAnimating,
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
    rotationRule,
    canUndo: history.length > 0,
    playMove,
    undo,
    resetGame,
    setGameMode,
    setCpuDifficulty,
    setPlayerColor,
  };
}
