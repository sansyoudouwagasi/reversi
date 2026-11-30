import { describe, expect, it } from 'vitest';
import {
  BOARD_SIZE,
  DEFAULT_ROTATION_RULE,
  applyMove,
  applyTurnWithRotation,
  buildSingleRingDirections,
  chooseCpuDecision,
  chooseCpuMove,
  countDiscs,
  createInitialBoard,
  determineWinner,
  getValidMoves,
  resolveNextTurn,
  rotateBoardByRings,
  toNotation,
  type Board,
  type RotationRuleConfig,
} from '../index';

function createEmptyBoard(): Board {
  return Array.from({ length: BOARD_SIZE }, () =>
    Array.from({ length: BOARD_SIZE }, () => null),
  );
}

describe('リバーシルール・回転統合・CPU AI (rules.ts / ai.ts)', () => {
  it('初期盤面は黒2・白2で、黒の初期合法手はD3, C4, F5, E6の4箇所', () => {
    const board = createInitialBoard();
    expect(countDiscs(board)).toEqual({ black: 2, white: 2, empty: 60 });

    const moves = getValidMoves(board, 'black').map(toNotation).sort();
    expect(moves).toEqual(['C4', 'D3', 'E6', 'F5']);
  });

  it('黒がD3に着手するとD4が裏返り、直後の90度回転でD3の黒はF4へ移動し中央4マスは固定される', () => {
    const board = createInitialBoard();
    const result = applyTurnWithRotation(board, 2, 3, 'black', DEFAULT_ROTATION_RULE);

    expect(result).not.toBeNull();
    // 回転前（反転直後）: D3, D4, E4, D5 が黒、E5 が白
    expect(result!.moveResult.flipped).toEqual([{ row: 3, col: 3 }]);
    expect(result!.moveResult.board[2][3]).toBe('black');
    expect(result!.moveResult.board[3][3]).toBe('black');

    // 回転後: D3(Ring 2, CW) -> F4(3,5) へ移動、中央4マスは固定
    const after = result!.rotatedBoard;
    expect(after[2][3]).toBeNull();
    expect(after[3][5]).toBe('black');
    expect(after[3][3]).toBe('black');
    expect(after[3][4]).toBe('black');
    expect(after[4][3]).toBe('black');
    expect(after[4][4]).toBe('white');
    expect(countDiscs(after)).toEqual({ black: 4, white: 1, empty: 59 });
  });

  it('回転によって新たに挟まれた形になっても、追加反転は発生しない', () => {
    const board = createEmptyBoard();
    // 回転後に Ring 0 の黒が白を挟む配置を作る:
    // H1(0,7) は白のままで、着手は中央付近で行い、回転後に黒・白・黒の並びになるようにする
    board[3][3] = 'white';
    board[3][4] = 'black';
    board[4][3] = 'black';
    board[4][4] = 'white';

    // Ring 0 の上辺に黒を2つ: A1(0,0)=black, C1(0,2)=black -> CW回転後 H1(0,7), H3(2,7)
    // もし回転前に H2(1,7) に白があれば、H2 は Ring 0 なので回転後 G8(7,6) に行く。
    // 代わりに Ring 2 の D3(2,3)=black が回転後 F4(3,5)=black になり、
    // Ring 3 の D4(3,3)=black, E4(3,4)=white の隣に来て (黒-白-黒) を作っても E4 は白のまま！
    board[3][3] = 'black';
    board[3][4] = 'white'; // ← 回転後に D4(黒)-E4(白)-F4(黒) で挟まれる！
    board[4][3] = 'white';
    board[4][4] = 'black';

    // 黒が B4(3,1) ではなく D5(4,3) の白を挟むため C5(4,2) ではなく D6(5,3) に打つ -> 違う配置にする:
    // 単純に D4(3,3)=white, E4(3,4)=black, D5(4,3)=black, E5(4,4)=white に対して
    // F3(2,5) = white は CW回転で F6(5,5) へ。
    // C3(2,2) = black は CW回転で F3(2,5) へ。
    // 直接検証: E3(2,4)=white (Ring 2 CW -> F5(4,5)), D4(3,3)=black, E4(3,4)=white, D5(4,3)=black, E5(4,4)=white
    const testBoard = createEmptyBoard();
    testBoard[3][3] = 'black'; // D4 (固定)
    testBoard[3][4] = 'white'; // E4 (固定: 回転後に D4黒とF4黒に挟まれる)
    testBoard[4][3] = 'white'; // D5 (固定)
    testBoard[4][4] = 'black'; // E5 (固定)
    testBoard[2][3] = 'black'; // D3 (Ring 2 CW -> F4(3,5) に移動して E4 を挟む！)
    // 黒が D6(5,3) に打つと D5(4,3) が黒に裏返り、D3(2,3) は F4(3,5) に回転移動する
    const turn = applyTurnWithRotation(testBoard, 5, 3, 'black', DEFAULT_ROTATION_RULE);
    expect(turn).not.toBeNull();

    // 回転後: D4(3,3)=black, E4(3,4)=white, F4(3,5)=black となっているが、E4は裏返らず白のまま！
    expect(turn!.rotatedBoard[3][3]).toBe('black');
    expect(turn!.rotatedBoard[3][5]).toBe('black');
    expect(turn!.rotatedBoard[3][4]).toBe('white');
  });

  it('相手に合法手がなく自分に合法手がある場合は相手パスとなり、盤面は回転しない', () => {
    const board = createEmptyBoard();
    // 黒は (0,2) に打てるが、白はどこにも打てない盤面
    board[0][0] = 'black';
    board[0][1] = 'white';

    // 白の合法手は 0、黒の合法手は (0,2) のみ
    expect(getValidMoves(board, 'white')).toHaveLength(0);
    expect(getValidMoves(board, 'black')).toEqual([{ row: 0, col: 2 }]);

    const res = resolveNextTurn(board, 'black');
    expect(res).toEqual({
      nextColor: 'black',
      passedColor: 'white',
      isGameOver: false,
    });
  });

  it('両者に合法手がない場合はゲーム終了となり、石数で勝敗を判定する', () => {
    const board = createEmptyBoard();
    // 互いに隣接しない配置なので両者とも合法手なし
    board[0][0] = 'black';
    board[0][1] = 'black';
    board[7][7] = 'white';

    const res = resolveNextTurn(board, 'black');
    expect(res).toEqual({
      nextColor: null,
      passedColor: null,
      isGameOver: true,
    });
    expect(determineWinner(board)).toBe('black');

    board[7][6] = 'white';
    expect(determineWinner(board)).toBe('draw');

    board[7][5] = 'white';
    expect(determineWinner(board)).toBe('white');
  });

  it('非合法手は applyMove で null を返す', () => {
    const board = createInitialBoard();
    expect(applyMove(board, 0, 0, 'black')).toBeNull();
    expect(applyMove(board, 3, 3, 'black')).toBeNull();
  });

  it('CPU AI（easy / normal）は常に合法手を返し、打てない場合は null を返す', () => {
    const board = createInitialBoard();
    const valid = getValidMoves(board, 'black');

    const easyMove = chooseCpuMove(board, 'black', 'easy', DEFAULT_ROTATION_RULE, () => 0);
    expect(easyMove).not.toBeNull();
    expect(valid).toContainEqual(easyMove);

    const normalMove = chooseCpuMove(board, 'black', 'normal', DEFAULT_ROTATION_RULE, () => 0);
    expect(normalMove).not.toBeNull();
    expect(valid).toContainEqual(normalMove);

    const emptyBoard = createEmptyBoard();
    expect(chooseCpuMove(emptyBoard, 'black', 'normal', DEFAULT_ROTATION_RULE)).toBeNull();
  });

  it('相手の石をすべて裏返して全滅させた場合も確実に終局・勝敗判定となる', () => {
    const board = createEmptyBoard();
    board[3][3] = 'black'; // D4
    board[3][4] = 'white'; // E4 (白はこれ1枚だけ)

    // 黒が F4(3,5) に打つと E4 が裏返り白が0枚になる
    const turn = applyTurnWithRotation(board, 3, 5, 'black', DEFAULT_ROTATION_RULE);
    expect(turn).not.toBeNull();
    expect(countDiscs(turn!.rotatedBoard).white).toBe(0);

    const res = resolveNextTurn(turn!.rotatedBoard, 'black');
    expect(res).toEqual({
      nextColor: null,
      passedColor: null,
      isGameOver: true,
    });
    expect(determineWinner(turn!.rotatedBoard)).toBe('black');
  });

  it('CPU対戦のフル対局シミュレーション（20局）がすべて手詰まりなく終局・勝敗確定まで完走する', () => {
    let seed = 42;
    const seededRng = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };

    for (let gameIdx = 0; gameIdx < 20; gameIdx += 1) {
      let board = createInitialBoard();
      let turnColor: 'black' | 'white' = 'black';
      let finished = false;

      for (let ply = 0; ply < 100; ply += 1) {
        const move = chooseCpuMove(board, turnColor, 'easy', DEFAULT_ROTATION_RULE, seededRng);
        expect(move).not.toBeNull();

        const turn = applyTurnWithRotation(board, move!.row, move!.col, turnColor, DEFAULT_ROTATION_RULE);
        expect(turn).not.toBeNull();
        board = turn!.rotatedBoard;

        const res = resolveNextTurn(board, turnColor);
        if (res.isGameOver || !res.nextColor) {
          const winner = determineWinner(board);
          expect(['black', 'white', 'draw']).toContain(winner);
          finished = true;
          break;
        }
        turnColor = res.nextColor;
      }

      expect(finished).toBe(true);
    }
  });

  it('1枠選択モードでCPU（easy/normal）が合法手と有効な選択リング(0..2)を返し、フル対局も完走する', () => {
    const singleModeRule: RotationRuleConfig = {
      ...DEFAULT_ROTATION_RULE,
      mode: 'select-single-ring',
    };

    const initial = createInitialBoard();
    const valid = getValidMoves(initial, 'black');

    for (const difficulty of ['easy', 'normal'] as const) {
      const decision = chooseCpuDecision(initial, 'black', difficulty, singleModeRule, () => 0);
      expect(decision).not.toBeNull();
      expect(valid).toContainEqual(decision!.move);
      expect([0, 1, 2]).toContain(decision!.selectedRing);
    }

    // 1枠選択モードでのフル対局シミュレーション（10局）
    let seed = 100;
    const rng = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };

    for (let gameIdx = 0; gameIdx < 10; gameIdx += 1) {
      let board = createInitialBoard();
      let turnColor: 'black' | 'white' = 'black';
      let finished = false;

      for (let ply = 0; ply < 100; ply += 1) {
        const decision = chooseCpuDecision(board, turnColor, 'easy', singleModeRule, rng);
        expect(decision).not.toBeNull();
        expect(decision!.selectedRing).not.toBeNull();

        const moveRes = applyMove(board, decision!.move.row, decision!.move.col, turnColor);
        expect(moveRes).not.toBeNull();

        const dirs = buildSingleRingDirections(
          decision!.selectedRing!,
          singleModeRule.ringDirections,
        );
        board = rotateBoardByRings(moveRes!.board, dirs, singleModeRule.quarterTurns);

        const res = resolveNextTurn(board, turnColor);
        if (res.isGameOver || !res.nextColor) {
          expect(['black', 'white', 'draw']).toContain(determineWinner(board));
          finished = true;
          break;
        }
        turnColor = res.nextColor;
      }

      expect(finished).toBe(true);
    }
  });

  it('枠＋方向選択モードでCPU（easy/normal）が合法手・有効リング(0..2)・方向(cw/ccw)を返し、フル対局も完走する', () => {
    const customDirRule: RotationRuleConfig = {
      ...DEFAULT_ROTATION_RULE,
      mode: 'custom-direction',
    };

    const initial = createInitialBoard();
    const valid = getValidMoves(initial, 'black');

    for (const difficulty of ['easy', 'normal'] as const) {
      const decision = chooseCpuDecision(initial, 'black', difficulty, customDirRule, () => 0);
      expect(decision).not.toBeNull();
      expect(valid).toContainEqual(decision!.move);
      expect([0, 1, 2]).toContain(decision!.selectedRing);
      expect(['cw', 'ccw']).toContain(decision!.selectedDirection);
    }

    // 枠＋方向選択モードでのフル対局シミュレーション（10局）
    let seed = 200;
    const rng = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };

    for (let gameIdx = 0; gameIdx < 10; gameIdx += 1) {
      let board = createInitialBoard();
      let turnColor: 'black' | 'white' = 'black';
      let finished = false;

      for (let ply = 0; ply < 100; ply += 1) {
        const decision = chooseCpuDecision(board, turnColor, 'easy', customDirRule, rng);
        expect(decision).not.toBeNull();
        expect(decision!.selectedRing).not.toBeNull();
        expect(decision!.selectedDirection).not.toBeNull();

        const moveRes = applyMove(board, decision!.move.row, decision!.move.col, turnColor);
        expect(moveRes).not.toBeNull();

        const dirs = buildSingleRingDirections(
          decision!.selectedRing!,
          customDirRule.ringDirections,
          decision!.selectedDirection!,
        );
        board = rotateBoardByRings(moveRes!.board, dirs, customDirRule.quarterTurns);

        const res = resolveNextTurn(board, turnColor);
        if (res.isGameOver || !res.nextColor) {
          expect(['black', 'white', 'draw']).toContain(determineWinner(board));
          finished = true;
          break;
        }
        turnColor = res.nextColor;
      }

      expect(finished).toBe(true);
    }
  });
});
