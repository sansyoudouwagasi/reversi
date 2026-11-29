import { rotateBoardByRings } from './rotation';
import {
  BOARD_SIZE,
  COLUMN_LABELS,
  ROW_LABELS,
  type Board,
  type DiscColor,
  type MoveResult,
  type Position,
  type RotationRuleConfig,
} from './types';

const DIRECTIONS: readonly [number, number][] = [
  [-1, -1],
  [-1, 0],
  [-1, 1],
  [0, -1],
  [0, 1],
  [1, -1],
  [1, 0],
  [1, 1],
] as const;

export function cloneBoard(board: Board): Board {
  return board.map((row) => [...row]);
}

export function getOpponent(color: DiscColor): DiscColor {
  return color === 'black' ? 'white' : 'black';
}

export function toNotation(pos: Position): string {
  return `${COLUMN_LABELS[pos.col]}${ROW_LABELS[pos.row]}`;
}

export function isInsideBoard(row: number, col: number): boolean {
  return row >= 0 && row < BOARD_SIZE && col >= 0 && col < BOARD_SIZE;
}

/**
 * 標準リバーシの初期盤面を作成（D4・E5に白、E4・D5に黒、黒先手）
 */
export function createInitialBoard(): Board {
  const board: Board = Array.from({ length: BOARD_SIZE }, () =>
    Array.from({ length: BOARD_SIZE }, () => null),
  );
  board[3][3] = 'white'; // D4
  board[3][4] = 'black'; // E4
  board[4][3] = 'black'; // D5
  board[4][4] = 'white'; // E5
  return board;
}

/**
 * (row, col) に color の駒を置いたときに裏返る駒の座標一覧を返す。
 * 置けない場合は空配列を返す。
 */
export function getFlippablePositions(
  board: Board,
  row: number,
  col: number,
  color: DiscColor,
): Position[] {
  if (!isInsideBoard(row, col) || board[row][col] !== null) {
    return [];
  }

  const opponent = getOpponent(color);
  const flippable: Position[] = [];

  for (const [dr, dc] of DIRECTIONS) {
    const line: Position[] = [];
    let r = row + dr;
    let c = col + dc;

    while (isInsideBoard(r, c) && board[r][c] === opponent) {
      line.push({ row: r, col: c });
      r += dr;
      c += dc;
    }

    if (line.length > 0 && isInsideBoard(r, c) && board[r][c] === color) {
      flippable.push(...line);
    }
  }

  return flippable;
}

export function isValidMove(
  board: Board,
  row: number,
  col: number,
  color: DiscColor,
): boolean {
  return getFlippablePositions(board, row, col, color).length > 0;
}

export function getValidMoves(board: Board, color: DiscColor): Position[] {
  const moves: Position[] = [];
  for (let row = 0; row < BOARD_SIZE; row += 1) {
    for (let col = 0; col < BOARD_SIZE; col += 1) {
      if (isValidMove(board, row, col, color)) {
        moves.push({ row, col });
      }
    }
  }
  return moves;
}

/**
 * 着手と石の裏返しを適用した新しい盤面を返す（回転前）。
 * 合法手でない場合は null を返す。
 */
export function applyMove(
  board: Board,
  row: number,
  col: number,
  color: DiscColor,
): MoveResult | null {
  const flipped = getFlippablePositions(board, row, col, color);
  if (flipped.length === 0) {
    return null;
  }

  const nextBoard = cloneBoard(board);
  nextBoard[row][col] = color;
  for (const pos of flipped) {
    nextBoard[pos.row][pos.col] = color;
  }

  return {
    board: nextBoard,
    placed: { row, col },
    flipped,
  };
}

/**
 * 着手＋反転の直後に、指定された回転ルールを適用した盤面を返す。
 * 回転後の追加反転は行わない（rule.chainFlipAfterRotation === false）。
 */
export function applyTurnWithRotation(
  board: Board,
  row: number,
  col: number,
  color: DiscColor,
  rule: RotationRuleConfig,
): {
  moveResult: MoveResult;
  rotatedBoard: Board;
} | null {
  const moveResult = applyMove(board, row, col, color);
  if (!moveResult) {
    return null;
  }

  const rotatedBoard = rotateBoardByRings(
    moveResult.board,
    rule.ringDirections,
    rule.quarterTurns,
  );

  return {
    moveResult,
    rotatedBoard,
  };
}

export function countDiscs(board: Board): {
  black: number;
  white: number;
  empty: number;
} {
  let black = 0;
  let white = 0;
  let empty = 0;

  for (let row = 0; row < BOARD_SIZE; row += 1) {
    for (let col = 0; col < BOARD_SIZE; col += 1) {
      const cell = board[row][col];
      if (cell === 'black') {
        black += 1;
      } else if (cell === 'white') {
        white += 1;
      } else {
        empty += 1;
      }
    }
  }

  return { black, white, empty };
}

export interface NextTurnResolution {
  nextColor: DiscColor | null;
  passedColor: DiscColor | null;
  isGameOver: boolean;
}

/**
 * 回転完了後の盤面から、次の手番・パス発生・ゲーム終了を判定する。
 * パス時は盤面回転を行わない前提で次の手番を決定する。
 */
export function resolveNextTurn(
  board: Board,
  justMovedColor: DiscColor,
): NextTurnResolution {
  const opponent = getOpponent(justMovedColor);
  const opponentMoves = getValidMoves(board, opponent);

  if (opponentMoves.length > 0) {
    return {
      nextColor: opponent,
      passedColor: null,
      isGameOver: false,
    };
  }

  const selfMoves = getValidMoves(board, justMovedColor);
  if (selfMoves.length > 0) {
    return {
      nextColor: justMovedColor,
      passedColor: opponent,
      isGameOver: false,
    };
  }

  return {
    nextColor: null,
    passedColor: null,
    isGameOver: true,
  };
}

export function determineWinner(board: Board): DiscColor | 'draw' {
  const { black, white } = countDiscs(board);
  if (black > white) return 'black';
  if (white > black) return 'white';
  return 'draw';
}
