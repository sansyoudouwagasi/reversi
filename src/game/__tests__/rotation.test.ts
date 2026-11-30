import { describe, expect, it } from 'vitest';
import {
  BOARD_SIZE,
  DEFAULT_RING_DIRECTIONS,
  buildSingleRingDirections,
  countDiscs,
  getRingCells,
  getRingIndex,
  rotateBoardByRings,
  rotateCoord,
  type Board,
  type RingIndex,
  type RotationDirection,
} from '../index';

function createEmptyBoard(): Board {
  return Array.from({ length: BOARD_SIZE }, () =>
    Array.from({ length: BOARD_SIZE }, () => null),
  );
}

describe('同心リング90度回転エンジン (rotation.ts)', () => {
  it('全64マスを正しいリング番号（28 / 20 / 12 / 4マス）に分類する', () => {
    expect(getRingCells(0)).toHaveLength(28);
    expect(getRingCells(1)).toHaveLength(20);
    expect(getRingCells(2)).toHaveLength(12);
    expect(getRingCells(3)).toHaveLength(4);

    expect(getRingIndex(0, 0)).toBe(0); // A1
    expect(getRingIndex(7, 7)).toBe(0); // H8
    expect(getRingIndex(1, 1)).toBe(1); // B2
    expect(getRingIndex(6, 6)).toBe(1); // G7
    expect(getRingIndex(2, 2)).toBe(2); // C3
    expect(getRingIndex(5, 5)).toBe(2); // F6
    expect(getRingIndex(3, 3)).toBe(3); // D4
    expect(getRingIndex(4, 4)).toBe(3); // E5
  });

  it('Ring 0（最外周）が時計回りに90度回転する', () => {
    // A1(0,0) -> H1(0,7) -> H8(7,7) -> A8(7,0) -> A1(0,0)
    expect(rotateCoord(0, 0, 'cw')).toEqual({ row: 0, col: 7 });
    expect(rotateCoord(0, 7, 'cw')).toEqual({ row: 7, col: 7 });
    expect(rotateCoord(7, 7, 'cw')).toEqual({ row: 7, col: 0 });
    expect(rotateCoord(7, 0, 'cw')).toEqual({ row: 0, col: 0 });

    // 上辺 D1(0,3) -> 右辺 H4(3,7)
    expect(rotateCoord(0, 3, 'cw')).toEqual({ row: 3, col: 7 });
  });

  it('Ring 1（2周目）が反時計回りに90度回転する', () => {
    // G2(1,6) -> B2(1,1) -> B7(6,1) -> G7(6,6) -> G2(1,6)
    expect(rotateCoord(1, 6, 'ccw')).toEqual({ row: 1, col: 1 });
    expect(rotateCoord(1, 1, 'ccw')).toEqual({ row: 6, col: 1 });
    expect(rotateCoord(6, 1, 'ccw')).toEqual({ row: 6, col: 6 });
    expect(rotateCoord(6, 6, 'ccw')).toEqual({ row: 1, col: 6 });

    // 上辺 D2(1,3) -> 左辺 B5(4,1)
    expect(rotateCoord(1, 3, 'ccw')).toEqual({ row: 4, col: 1 });
  });

  it('Ring 2（3周目）が時計回りに90度回転し、Ring 3（中央2x2）は固定される', () => {
    const board = createEmptyBoard();
    board[2][3] = 'black'; // D3 (Ring 2)
    board[3][3] = 'white'; // D4 (Ring 3)
    board[3][4] = 'black'; // E4 (Ring 3)
    board[4][3] = 'black'; // D5 (Ring 3)
    board[4][4] = 'white'; // E5 (Ring 3)

    const rotated = rotateBoardByRings(board, DEFAULT_RING_DIRECTIONS);

    // D3(2,3) -> F4(3,5) に移動
    expect(rotated[2][3]).toBeNull();
    expect(rotated[3][5]).toBe('black');

    // 中央2x2は一切動かない
    expect(rotated[3][3]).toBe('white');
    expect(rotated[3][4]).toBe('black');
    expect(rotated[4][3]).toBe('black');
    expect(rotated[4][4]).toBe('white');
  });

  it('デフォルト設定で4回回転すると全64マスが元の盤面と完全一致し、駒数も保存される', () => {
    const board = createEmptyBoard();
    // 非対称に複数リングへ駒を配置
    const placements: [number, number, 'black' | 'white'][] = [
      [0, 1, 'black'], // Ring 0
      [0, 7, 'white'], // Ring 0
      [1, 2, 'black'], // Ring 1
      [6, 5, 'white'], // Ring 1
      [2, 4, 'black'], // Ring 2
      [5, 2, 'white'], // Ring 2
      [3, 3, 'white'], // Ring 3
      [4, 3, 'black'], // Ring 3
    ];
    for (const [r, c, color] of placements) {
      board[r][c] = color;
    }

    const originalCounts = countDiscs(board);
    let current = board;
    for (let step = 0; step < 4; step += 1) {
      current = rotateBoardByRings(current, DEFAULT_RING_DIRECTIONS);
      expect(countDiscs(current)).toEqual(originalCounts);
    }

    expect(current).toEqual(board);
  });

  it('将来の1枠選択モード向けに特定リングのみ回転させた場合、他リングは動かない', () => {
    const board = createEmptyBoard();
    board[0][0] = 'black'; // Ring 0
    board[1][6] = 'white'; // Ring 1
    board[2][2] = 'black'; // Ring 2

    const singleRingDirs: Record<RingIndex, RotationDirection> = buildSingleRingDirections(
      1,
      DEFAULT_RING_DIRECTIONS,
    );
    expect(singleRingDirs).toEqual({
      0: 'none',
      1: 'ccw',
      2: 'none',
      3: 'none',
    });

    const rotated = rotateBoardByRings(board, singleRingDirs);
    expect(rotated[0][0]).toBe('black'); // 変化なし
    expect(rotated[2][2]).toBe('black'); // 変化なし
    expect(rotated[1][6]).toBeNull();
    expect(rotated[1][1]).toBe('white'); // G2 -> B2 のみ移動
  });

  it('枠＋方向選択モードで任意リングへ方向上書き（cw / ccw）ができ、中央2x2は常に固定される', () => {
    const board = createEmptyBoard();
    board[0][0] = 'black'; // A1 (Ring 0)
    board[1][1] = 'white'; // B2 (Ring 1)
    board[3][3] = 'black'; // D4 (Ring 3 固定)

    // 通常CWのRing 0をCCWへ上書き
    const dirsCcw = buildSingleRingDirections(0, DEFAULT_RING_DIRECTIONS, 'ccw');
    expect(dirsCcw).toEqual({ 0: 'ccw', 1: 'none', 2: 'none', 3: 'none' });
    const rot1 = rotateBoardByRings(board, dirsCcw);
    expect(rot1[0][0]).toBeNull();
    expect(rot1[7][0]).toBe('black'); // A1 -> A8 (CCW 90度)
    expect(rot1[1][1]).toBe('white'); // 他リング固定
    expect(rot1[3][3]).toBe('black'); // 中央固定

    // 通常CCWのRing 1をCWへ上書き
    const dirsCw = buildSingleRingDirections(1, DEFAULT_RING_DIRECTIONS, 'cw');
    expect(dirsCw).toEqual({ 0: 'none', 1: 'cw', 2: 'none', 3: 'none' });
    const rot2 = rotateBoardByRings(board, dirsCw);
    expect(rot2[1][1]).toBeNull();
    expect(rot2[1][6]).toBe('white'); // B2 -> G2 (CW 90度)
    expect(rot2[0][0]).toBe('black'); // 他リング固定
    expect(rot2[3][3]).toBe('black'); // 中央固定
  });
});
