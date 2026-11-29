import { useMemo } from 'react';
import {
  COLUMN_LABELS,
  RING_INDICES,
  ROW_LABELS,
  type Board,
  type Position,
  type RingIndex,
  type RotationDirection,
  type RotationRuleConfig,
  type SelectableRingIndex,
} from '../game';
import { RingLayer } from './RingLayer';
import { RotationGuideOverlay } from './RotationGuideOverlay';

interface BoardProps {
  board: Board;
  validMoves: Position[];
  lastPlaced: Position | null;
  lastFlipped: Position[];
  rotationRule: RotationRuleConfig;
  activeRingDirections: Record<RingIndex, RotationDirection>;
  isFlipping: boolean;
  isRotationAnimating: boolean;
  isSelectingRing: boolean;
  highlightedRing: SelectableRingIndex | null;
  showGuides: boolean;
  onCellClick: (row: number, col: number) => void;
  onSelectRing: (ring: SelectableRingIndex) => void;
  onHoverRing: (ring: SelectableRingIndex | null) => void;
}

export function BoardView({
  board,
  validMoves,
  lastPlaced,
  lastFlipped,
  rotationRule,
  activeRingDirections,
  isFlipping,
  isRotationAnimating,
  isSelectingRing,
  highlightedRing,
  showGuides,
  onCellClick,
  onSelectRing,
  onHoverRing,
}: BoardProps) {
  const validMoveKeys = useMemo(
    () => new Set(validMoves.map((pos) => `${pos.row},${pos.col}`)),
    [validMoves],
  );

  const lastPlacedKey = lastPlaced ? `${lastPlaced.row},${lastPlaced.col}` : null;

  const lastFlippedKeys = useMemo(
    () => new Set(lastFlipped.map((pos) => `${pos.row},${pos.col}`)),
    [lastFlipped],
  );

  return (
    <div className="board-outer-frame">
      <div className="board-coords-top" aria-hidden="true">
        <span />
        {COLUMN_LABELS.map((col) => (
          <span key={col} className="board-coord-label">
            {col}
          </span>
        ))}
      </div>

      <div className="board-body-row">
        <div className="board-coords-left" aria-hidden="true">
          {ROW_LABELS.map((row) => (
            <span key={row} className="board-coord-label">
              {row}
            </span>
          ))}
        </div>

        <div
          className={`board-stage ${isSelectingRing ? 'board-stage--selecting' : ''}`}
          role="grid"
          aria-label="回るリバーシ盤面"
        >
          {RING_INDICES.map((ring) => (
            <RingLayer
              key={ring}
              ring={ring}
              board={board}
              direction={activeRingDirections[ring]}
              quarterTurns={rotationRule.quarterTurns}
              isAnimating={isRotationAnimating}
              isFlipping={isFlipping}
              isSelectingRing={isSelectingRing}
              isHighlighted={highlightedRing === ring}
              validMoveKeys={validMoveKeys}
              lastPlacedKey={lastPlacedKey}
              lastFlippedKeys={lastFlippedKeys}
              onCellClick={onCellClick}
              onSelectRing={onSelectRing}
              onHoverRing={onHoverRing}
            />
          ))}

          {(showGuides || isSelectingRing) && (
            <RotationGuideOverlay
              ringDirections={rotationRule.ringDirections}
              isRotating={isRotationAnimating}
              highlightedRing={highlightedRing}
            />
          )}
        </div>
      </div>
    </div>
  );
}
