export const BOARD_SIZE = 8;

export const COLUMN_LABELS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'] as const;
export const ROW_LABELS = ['1', '2', '3', '4', '5', '6', '7', '8'] as const;

export type DiscColor = 'black' | 'white';
export type CellState = DiscColor | null;
export type Board = CellState[][];

export interface Position {
  row: number;
  col: number;
}

/**
 * 0: 最外周 (1行目, H列, 8行目, A列)
 * 1: 2周目 (2B~2G, 2G~7G, 7G~7B, 7B~2B)
 * 2: 3周目 (3C~3F, 3F~6F, 6F~6C, 6C~3C)
 * 3: 中央2x2 (D4, E4, D5, E5)
 */
export type RingIndex = 0 | 1 | 2 | 3;

/** 1枠選択モードでプレイヤーが選択できる回転対象リング（中央2x2は固定のため除外） */
export type SelectableRingIndex = 0 | 1 | 2;

export type RotationDirection = 'cw' | 'ccw' | 'none';
export type SelectableRotationDirection = 'cw' | 'ccw';
export type QuarterTurns = 1 | 2 | 3;

/**
 * 将来的なモード拡張を見据えた回転モード定義
 */
export type RotationMode =
  | 'auto-all'           // 初期実装: 毎手ごとに全リングが設定方向へ自動回転
  | 'select-single-ring' // 将来拡張: 1つの枠のみ選んで回転
  | 'custom-direction';  // 将来拡張: 回転方向を任意に選択

export interface RotationRuleConfig {
  mode: RotationMode;
  ringDirections: Record<RingIndex, RotationDirection>;
  quarterTurns: QuarterTurns;
  rotateOnPass: boolean;
  chainFlipAfterRotation: boolean;
}

export type GameMode = 'pvp' | 'cpu';
export type CpuDifficulty = 'easy' | 'normal';

export type GamePhase =
  | 'idle'
  | 'flipping'
  | 'selectingRing'
  | 'rotating'
  | 'pass'
  | 'gameOver';

export interface MoveResult {
  board: Board;
  placed: Position;
  flipped: Position[];
}

export interface TurnHistoryEntry {
  moveNumber: number;
  boardBeforeMove: Board;
  turnColor: DiscColor;
  move: Position;
  notation: string;
  flippedCount: number;
  selectedRing: SelectableRingIndex | null;
  ringDirectionsApplied: Record<RingIndex, RotationDirection>;
}
