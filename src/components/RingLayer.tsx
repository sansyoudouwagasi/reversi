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
  type SelectableRingIndex,
} from '../game';
import { Disc } from './Disc';
import type { DiscSkin } from '../theme/discSkins';

interface RingLayerProps {
  ring: RingIndex;
  board: Board;
  discSkin: DiscSkin;
  direction: RotationDirection;
  quarterTurns: QuarterTurns;
  isAnimating: boolean;
  isFlipping: boolean;
  isSelectingRing: boolean;
  isHighlighted: boolean;
  validMoveKeys: ReadonlySet<string>;
  lastPlacedKey: string | null;
  lastFlippedKeys: ReadonlySet<string>;
  onCellClick: (row: number, col: number) => void;
  onSelectRing: (ring: SelectableRingIndex) => void;
  onHoverRing: (ring: SelectableRingIndex | null) => void;
}

function posKey(pos: Position): string {
  return `${pos.row},${pos.col}`;
}

export function RingLayer({
  ring,
  board,
  discSkin,
  direction,
  quarterTurns,
  isAnimating,
  isFlipping,
  isSelectingRing,
  isHighlighted,
  validMoveKeys,
  lastPlacedKey,
  lastFlippedKeys,
  onCellClick,
  onSelectRing,
  onHoverRing,
}: RingLayerProps) {
  const cells = getRingCells(ring);
  const angle = isAnimating ? getRotationAngleDeg(direction, quarterTurns) : 0;
  const minBound = ring;
  const maxBound = BOARD_SIZE - 1 - ring;
  const canSelectThisRing = isSelectingRing && ring !== 3;

  const layerClass = [
    'ring-layer',
    `ring-layer--${ring}`,
    isAnimating ? 'ring-layer--animating' : '',
    canSelectThisRing ? 'ring-layer--selectable' : '',
    isHighlighted ? 'ring-layer--highlighted' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div
      className={layerClass}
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
          canSelectThisRing ? 'board-cell--ring-selectable' : '',
          isHighlighted ? 'board-cell--ring-highlighted' : '',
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
            onClick={() => {
              if (canSelectThisRing) {
                onSelectRing(ring as SelectableRingIndex);
              } else {
                onCellClick(row, col);
              }
            }}
            onMouseEnter={() => {
              if (canSelectThisRing) {
                onHoverRing(ring as SelectableRingIndex);
              }
            }}
            onMouseLeave={() => {
              if (canSelectThisRing) {
                onHoverRing(null);
              }
            }}
            aria-label={
              canSelectThisRing
                ? `${coordLabel}（この枠を90度回転する）`
                : `${coordLabel} ${cell === 'black' ? '黒' : cell === 'white' ? '白' : '空き'}${isValid ? '（着手可能）' : ''}`
            }
            data-cell={coordLabel}
          >
            {cell ? (
              <Disc
                color={cell}
                skin={discSkin}
                isPlaced={isLastPlaced && isFlipping}
                isFlipped={isFlipped}
                parentRingAngleDeg={angle}
                isParentRingAnimating={isAnimating}
                ringIndex={ring}
              />
            ) : isValid ? (
              <span className="valid-move-marker" />
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
