import {
  SELECTABLE_DIRECTIONS,
  SELECTABLE_RING_INDICES,
  buildSingleRingDirections,
  rotateBoardByRings,
} from './rotation';
import {
  applyMove,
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
  SelectableRingIndex,
  SelectableRotationDirection,
} from './types';

export interface CpuDecision {
  move: Position;
  selectedRing: SelectableRingIndex | null;
  selectedDirection: SelectableRotationDirection | null;
}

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

interface CandidateOutcome {
  decision: CpuDecision;
  rotatedBoard: Board;
}

/**
 * 現在の回転モードに応じて、1手分（着手＋回転）の候補展開を生成する。
 */
function expandTurnCandidates(
  board: Board,
  turnColor: DiscColor,
  rule: RotationRuleConfig,
): CandidateOutcome[] {
  const moves = getValidMoves(board, turnColor);
  const outcomes: CandidateOutcome[] = [];

  for (const move of moves) {
    const moveResult = applyMove(board, move.row, move.col, turnColor);
    if (!moveResult) continue;

    if (rule.mode === 'custom-direction') {
      for (const ring of SELECTABLE_RING_INDICES) {
        for (const dir of SELECTABLE_DIRECTIONS) {
          const dirs = buildSingleRingDirections(ring, rule.ringDirections, dir);
          const rotatedBoard = rotateBoardByRings(
            moveResult.board,
            dirs,
            rule.quarterTurns,
          );
          outcomes.push({
            decision: { move, selectedRing: ring, selectedDirection: dir },
            rotatedBoard,
          });
        }
      }
    } else if (rule.mode === 'select-single-ring') {
      for (const ring of SELECTABLE_RING_INDICES) {
        const dirs = buildSingleRingDirections(ring, rule.ringDirections);
        const rotatedBoard = rotateBoardByRings(
          moveResult.board,
          dirs,
          rule.quarterTurns,
        );
        outcomes.push({
          decision: {
            move,
            selectedRing: ring,
            selectedDirection:
              rule.ringDirections[ring] === 'ccw' ? 'ccw' : 'cw',
          },
          rotatedBoard,
        });
      }
    } else {
      const rotatedBoard = rotateBoardByRings(
        moveResult.board,
        rule.ringDirections,
        rule.quarterTurns,
      );
      outcomes.push({
        decision: { move, selectedRing: null, selectedDirection: null },
        rotatedBoard,
      });
    }
  }

  return outcomes;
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
  const candidates = expandTurnCandidates(board, turnColor, rule);
  if (depth === 0 || candidates.length === 0) {
    return evaluateBoard(board, perspective);
  }

  const isMaximizing = turnColor === perspective;
  let currentAlpha = alpha;
  let currentBeta = beta;

  if (isMaximizing) {
    let best = -Infinity;
    for (const candidate of candidates) {
      const resolution = resolveNextTurn(candidate.rotatedBoard, turnColor);
      const score =
        resolution.isGameOver || !resolution.nextColor
          ? evaluateBoard(candidate.rotatedBoard, perspective)
          : alphaBeta(
              candidate.rotatedBoard,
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
  for (const candidate of candidates) {
    const resolution = resolveNextTurn(candidate.rotatedBoard, turnColor);
    const score =
      resolution.isGameOver || !resolution.nextColor
        ? evaluateBoard(candidate.rotatedBoard, perspective)
        : alphaBeta(
            candidate.rotatedBoard,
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
 * 回転モード（全枠自動回転 / 1枠選択）に応じて、
 * CPU の着手座標および（1枠選択モード時は）回転させるリングを決定する。
 */
export function chooseCpuDecision(
  board: Board,
  color: DiscColor,
  difficulty: CpuDifficulty,
  rule: RotationRuleConfig,
  rng: () => number = Math.random,
): CpuDecision | null {
  const candidates = expandTurnCandidates(board, color, rule);
  if (candidates.length === 0) {
    return null;
  }

  if (difficulty === 'easy') {
    const index = Math.floor(rng() * candidates.length);
    return candidates[index].decision;
  }

  const { empty } = countDiscs(board);
  // モードごとの分岐数に応じて、レスポンスを保ちつつ先読みできる探索深さを選ぶ
  const searchDepth =
    rule.mode === 'custom-direction'
      ? 1
      : rule.mode === 'select-single-ring'
        ? empty <= 10
          ? 2
          : 1
        : empty <= 12
          ? 3
          : 2;

  let bestScore = -Infinity;
  let bestDecisions: CpuDecision[] = [];

  for (const candidate of candidates) {
    const resolution = resolveNextTurn(candidate.rotatedBoard, color);
    const score =
      resolution.isGameOver || !resolution.nextColor
        ? evaluateBoard(candidate.rotatedBoard, color)
        : alphaBeta(
            candidate.rotatedBoard,
            resolution.nextColor,
            color,
            searchDepth,
            -Infinity,
            Infinity,
            rule,
          );

    if (score > bestScore) {
      bestScore = score;
      bestDecisions = [candidate.decision];
    } else if (score === bestScore) {
      bestDecisions.push(candidate.decision);
    }
  }

  if (bestDecisions.length === 0) {
    return candidates[0].decision;
  }

  const pickIndex = Math.floor(rng() * bestDecisions.length);
  return bestDecisions[pickIndex];
}

/**
 * 後方互換ラッパー: 着手座標のみ返す。
 */
export function chooseCpuMove(
  board: Board,
  color: DiscColor,
  difficulty: CpuDifficulty,
  rule: RotationRuleConfig,
  rng: () => number = Math.random,
): Position | null {
  const decision = chooseCpuDecision(board, color, difficulty, rule, rng);
  return decision ? decision.move : null;
}
