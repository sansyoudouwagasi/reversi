import {
  BOARD_SIZE,
  type Board,
  type Position,
  type QuarterTurns,
  type RingIndex,
  type RotationDirection,
  type RotationRuleConfig,
  type SelectableRingIndex,
  type SelectableRotationDirection,
} from './types';

export const RING_INDICES: readonly RingIndex[] = [0, 1, 2, 3] as const;
export const SELECTABLE_RING_INDICES: readonly SelectableRingIndex[] = [0, 1, 2] as const;
export const SELECTABLE_DIRECTIONS: readonly SelectableRotationDirection[] = ['ccw', 'cw'] as const;

export const DEFAULT_RING_DIRECTIONS: Record<RingIndex, RotationDirection> = {
  0: 'cw',   // 最外周: 時計回り 90度
  1: 'ccw',  // 2周目: 反時計回り 90度
  2: 'cw',   // 3周目: 時計回り 90度
  3: 'none', // 中央2x2: 固定
};

export const DEFAULT_ROTATION_RULE: RotationRuleConfig = {
  mode: 'auto-all',
  ringDirections: { ...DEFAULT_RING_DIRECTIONS },
  quarterTurns: 1,
  rotateOnPass: false,
  chainFlipAfterRotation: false,
};

/**
 * 指定座標 (row, col) が属する同心リング番号 (0..3) を返す。
 */
export function getRingIndex(row: number, col: number): RingIndex {
  const ring = Math.min(row, col, BOARD_SIZE - 1 - row, BOARD_SIZE - 1 - col);
  return ring as RingIndex;
}

/**
 * 1回分（90度）の座標回転を行う。
 * - CW:  (row, col) -> (col, 7 - row)
 * - CCW: (row, col) -> (7 - col, row)
 */
export function rotateCoordOnce(
  row: number,
  col: number,
  direction: RotationDirection,
): Position {
  if (direction === 'cw') {
    return { row: col, col: BOARD_SIZE - 1 - row };
  }
  if (direction === 'ccw') {
    return { row: BOARD_SIZE - 1 - col, col: row };
  }
  return { row, col };
}

/**
 * 指定回数分（quarterTurns * 90度）だけ座標を回転させる。
 */
export function rotateCoord(
  row: number,
  col: number,
  direction: RotationDirection,
  quarterTurns: QuarterTurns = 1,
): Position {
  if (direction === 'none') {
    return { row, col };
  }
  let current: Position = { row, col };
  for (let i = 0; i < quarterTurns; i += 1) {
    current = rotateCoordOnce(current.row, current.col, direction);
  }
  return current;
}

/**
 * 各リングごとの回転方向設定に従って盤面を回転させた新しい盤面を返す。
 * 元の盤面は変更しない。
 */
export function rotateBoardByRings(
  board: Board,
  ringDirections: Record<RingIndex, RotationDirection>,
  quarterTurns: QuarterTurns = 1,
): Board {
  const nextBoard: Board = Array.from({ length: BOARD_SIZE }, () =>
    Array.from({ length: BOARD_SIZE }, () => null),
  );

  for (let row = 0; row < BOARD_SIZE; row += 1) {
    for (let col = 0; col < BOARD_SIZE; col += 1) {
      const ring = getRingIndex(row, col);
      const direction = ringDirections[ring];
      const target = rotateCoord(row, col, direction, quarterTurns);
      nextBoard[target.row][target.col] = board[row][col];
    }
  }

  return nextBoard;
}

/**
 * CSS transform rotate() に渡す角度（度）を計算する。
 */
export function getRotationAngleDeg(
  direction: RotationDirection,
  quarterTurns: QuarterTurns = 1,
): number {
  if (direction === 'cw') {
    return 90 * quarterTurns;
  }
  if (direction === 'ccw') {
    return -90 * quarterTurns;
  }
  return 0;
}

/**
 * 1枠選択モード向けに、指定したリングのみ回転させ他リングを固定にした方向マップを生成する。
 * directionOverride を指定した場合は、その方向（cw / ccw）で回転させる（枠＋方向選択モード用）。
 */
export function buildSingleRingDirections(
  selectedRing: SelectableRingIndex,
  baseDirections: Record<RingIndex, RotationDirection> = DEFAULT_RING_DIRECTIONS,
  directionOverride?: SelectableRotationDirection,
): Record<RingIndex, RotationDirection> {
  const dir = directionOverride ?? baseDirections[selectedRing];
  return {
    0: selectedRing === 0 ? dir : 'none',
    1: selectedRing === 1 ? dir : 'none',
    2: selectedRing === 2 ? dir : 'none',
    3: 'none',
  };
}

/**
 * 指定リングに属する全セルの座標一覧を返す。
 */
export function getRingCells(ring: RingIndex): Position[] {
  const cells: Position[] = [];
  for (let row = 0; row < BOARD_SIZE; row += 1) {
    for (let col = 0; col < BOARD_SIZE; col += 1) {
      if (getRingIndex(row, col) === ring) {
        cells.push({ row, col });
      }
    }
  }
  return cells;
}
