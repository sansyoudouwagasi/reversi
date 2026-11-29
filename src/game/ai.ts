import {
  applyTurnWithRotation,
  countDiscs,
  getOpponent,
  getValidMoves,
  resolveNextTurn,
} from './rules';
import type {
  Board,
  CpuDifficulty,
  DiscColor,
  Position,
  RotationRuleConfig,
} from './types';

/**
 * 回るリバーシ向けの位置重みテーブル
 * - 四隅(Ring 0角)は90度回転しても四隅に留まるため最高価値
 * - X打ち(Ring 1角)は回転してもX位置に留まるため隣接角が空なら危険
 */
const POSITION_WEIGHTS: readonly (readonly number[])[] = [
  [120, -20, 20, 10, 10, 20, -20, 120],
  [-20, -35, -5, -5, -5, -5, -35, -20],
  [20, -5, 14, 4, 4, 14, -5, 20],
  [10, -5, 4, 2, 2, 4, -5, 10],
  [10, -5, 4, 2, 2, 4, -5, 10],
  [20, -5, 14, 4, 4, 14, -5, 20],
  [-20, -35, -5, -5, -5, -5, -35, -20],
  [120, -20, 20, 10, 10, 20, -20, 120],
];

function evaluateBoard(board: Board, perspective: DiscColor): number {
  const opponent = getOpponent(perspective);
  const { black, white, empty } = countDiscs(board);

  const myDiscs = perspective === 'black' ? black : white;
  const oppDiscs = perspective === 'black' ? white : black;

  // 終局時は石数差だけで判定
  const myMoves = getValidMoves(board, perspective).length;
  const oppMoves = getValidMoves(board, opponent).length;
  if (empty === 0 || (myMoves === 0 && oppMoves === 0)) {
    if (myDiscs > oppDiscs) return 100000 + (myDiscs - oppDiscs);
    if (myDiscs < oppDiscs) return -100000 + (myDiscs - oppDiscs);
    return 0;
  }

  // 位置評価
  let positionScore = 0;
  for (let row = 0; row < 8; row += 1) {
    for (let col = 0; col < 8; col += 1) {
      const cell = board[row][col];
      if (cell === perspective) {
        positionScore += POSITION_WEIGHTS[row][col];
      } else if (cell === opponent) {
        positionScore -= POSITION_WEIGHTS[row][col];
      }
    }
  }

  // モビリティ（打てる手数）評価
  const mobilityScore = (myMoves - oppMoves) * 14;

  // 終盤ほど石数差の重みを高める
  const discWeight = empty <= 14 ? 12 : 2;
  const discScore = (myDiscs - oppDiscs) * discWeight;

  return positionScore + mobilityScore + discScore;
}

function alphaBeta(
  board: Board,
  turnColor: DiscColor,
  perspective: DiscColor,
  depth: number,
  alpha: number,
  beta: number,
  rule: RotationRuleConfig,
): number {
  const moves = getValidMoves(board, turnColor);
  if (depth === 0 || moves.length === 0) {
    return evaluateBoard(board, perspective);
  }

  const isMaximizing = turnColor === perspective;
  let currentAlpha = alpha;
  let currentBeta = beta;

  if (isMaximizing) {
    let best = -Infinity;
    for (const move of moves) {
      const turn = applyTurnWithRotation(board, move.row, move.col, turnColor, rule);
      if (!turn) continue;
      const resolution = resolveNextTurn(turn.rotatedBoard, turnColor);
      const score =
        resolution.isGameOver || !resolution.nextColor
          ? evaluateBoard(turn.rotatedBoard, perspective)
          : alphaBeta(
              turn.rotatedBoard,
              resolution.nextColor,
              perspective,
              depth - 1,
              currentAlpha,
              currentBeta,
              rule,
            );
      if (score > best) best = score;
      if (best > currentAlpha) currentAlpha = best;
      if (currentBeta <= currentAlpha) break;
    }
    return best;
  }

  let best = Infinity;
  for (const move of moves) {
    const turn = applyTurnWithRotation(board, move.row, move.col, turnColor, rule);
    if (!turn) continue;
    const resolution = resolveNextTurn(turn.rotatedBoard, turnColor);
    const score =
      resolution.isGameOver || !resolution.nextColor
        ? evaluateBoard(turn.rotatedBoard, perspective)
        : alphaBeta(
            turn.rotatedBoard,
            resolution.nextColor,
            perspective,
            depth - 1,
            currentAlpha,
            currentBeta,
            rule,
          );
    if (score < best) best = score;
    if (best < currentBeta) currentBeta = best;
    if (currentBeta <= currentAlpha) break;
  }
  return best;
}

/**
 * 回転ルールを織り込んで CPU の次の一手を選択する。
 */
export function chooseCpuMove(
  board: Board,
  color: DiscColor,
  difficulty: CpuDifficulty,
  rule: RotationRuleConfig,
  rng: () => number = Math.random,
): Position | null {
  const moves = getValidMoves(board, color);
  if (moves.length === 0) {
    return null;
  }

  if (difficulty === 'easy') {
    const index = Math.floor(rng() * moves.length);
    return moves[index];
  }

  const { empty } = countDiscs(board);
  const searchDepth = empty <= 12 ? 3 : 2;

  let bestScore = -Infinity;
  let bestMoves: Position[] = [];

  for (const move of moves) {
    const turn = applyTurnWithRotation(board, move.row, move.col, color, rule);
    if (!turn) continue;

    const resolution = resolveNextTurn(turn.rotatedBoard, color);
    const score =
      resolution.isGameOver || !resolution.nextColor
        ? evaluateBoard(turn.rotatedBoard, color)
        : alphaBeta(
            turn.rotatedBoard,
            resolution.nextColor,
            color,
            searchDepth,
            -Infinity,
            Infinity,
            rule,
          );

    if (score > bestScore) {
      bestScore = score;
      bestMoves = [move];
    } else if (score === bestScore) {
      bestMoves.push(move);
    }
  }

  if (bestMoves.length === 0) {
    return moves[0];
  }

  const pickIndex = Math.floor(rng() * bestMoves.length);
  return bestMoves[pickIndex];
}
