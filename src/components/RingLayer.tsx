import type { CSSProperties } from 'react';
import {
  BOARD_SIZE,
  COLUMN_LABELS,
  ROW_LABELS,
  getRingCells,
  getRotationAngleDeg,
  type Board,
  type Position,
  type QuarterTurns,
  type RingIndex,
  type RotationDirection,
} from '../game';
import { Disc } from './Disc';

interface RingLayerProps {
  ring: RingIndex;
  board: Board;
  direction: RotationDirection;
  quarterTurns: QuarterTurns;
  isAnimating: boolean;
  isFlipping: boolean;
  validMoveKeys: ReadonlySet<string>;
  lastPlacedKey: string | null;
  lastFlippedKeys: ReadonlySet<string>;
  onCellClick: (row: number, col: number) => void;
}

function posKey(pos: Position): string {
  return `${pos.row},${pos.col}`;
}

export function RingLayer({
  ring,
  board,
  direction,
  quarterTurns,
  isAnimating,
  isFlipping,
  validMoveKeys,
  lastPlacedKey,
  lastFlippedKeys,
  onCellClick,
}: RingLayerProps) {
  const cells = getRingCells(ring);
  const angle = isAnimating ? getRotationAngleDeg(direction, quarterTurns) : 0;
  const minBound = ring;
  const maxBound = BOARD_SIZE - 1 - ring;

  return (
    <div
      className={`ring-layer ring-layer--${ring} ${isAnimating ? 'ring-layer--animating' : ''}`}
      style={
        {
          transform: `rotate(${angle}deg)`,
          '--ring-index': ring,
        } as CSSProperties
      }
      data-ring={ring}
      data-direction={direction}
    >
      {cells.map(({ row, col }) => {
        const key = posKey({ row, col });
        const cell = board[row][col];
        const isValid = validMoveKeys.has(key);
        const isLastPlaced = lastPlacedKey === key;
        const isFlipped = lastFlippedKeys.has(key);

        const edgeClasses = [
          row === minBound ? 'board-cell--ring-edge-top' : '',
          row === maxBound ? 'board-cell--ring-edge-bottom' : '',
          col === minBound ? 'board-cell--ring-edge-left' : '',
          col === maxBound ? 'board-cell--ring-edge-right' : '',
        ];

        const cellClass = [
          'board-cell',
          `board-cell--ring-${ring}`,
          ...edgeClasses,
          isValid ? 'board-cell--valid' : '',
          isLastPlaced ? 'board-cell--last-move' : '',
        ]
          .filter(Boolean)
          .join(' ');

        const coordLabel = `${COLUMN_LABELS[col]}${ROW_LABELS[row]}`;

        return (
          <button
            key={key}
            type="button"
            className={cellClass}
            style={{ gridRow: row + 1, gridColumn: col + 1 }}
            onClick={() => onCellClick(row, col)}
            aria-label={`${coordLabel} ${cell === 'black' ? '黒' : cell === 'white' ? '白' : '空き'}${isValid ? '（着手可能）' : ''}`}
            data-cell={coordLabel}
          >
            {cell ? (
              <Disc color={cell} isPlaced={isLastPlaced && isFlipping} isFlipped={isFlipped} />
            ) : isValid ? (
              <span className="valid-move-marker" />
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
