import type { RingIndex, RotationDirection, SelectableRingIndex } from '../game';

interface RotationGuideOverlayProps {
  ringDirections: Record<RingIndex, RotationDirection>;
  isRotating: boolean;
  highlightedRing: SelectableRingIndex | null;
}

interface ArrowSpec {
  ring: RingIndex;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
}

/**
 * 800x800 の SVG 座標系（1マス = 100）で、各リングの4辺中央に回転方向矢印を描画する。
 */
function buildRingArrows(ring: RingIndex, direction: RotationDirection): ArrowSpec[] {
  if (direction === 'none') return [];

  const color = direction === 'cw' ? '#38bdf8' : '#f472b6';
  const offset = ring * 100 + 50; // マス中心線
  const far = 800 - offset;
  const span = ring === 0 ? 78 : ring === 1 ? 66 : 52;
  const mid = 400;

  if (direction === 'cw') {
    return [
      { ring, x1: mid - span, y1: offset, x2: mid + span, y2: offset, color },
      { ring, x1: far, y1: mid - span, x2: far, y2: mid + span, color },
      { ring, x1: mid + span, y1: far, x2: mid - span, y2: far, color },
      { ring, x1: offset, y1: mid + span, x2: offset, y2: mid - span, color },
    ];
  }

  return [
    { ring, x1: mid + span, y1: offset, x2: mid - span, y2: offset, color },
    { ring, x1: offset, y1: mid - span, x2: offset, y2: mid + span, color },
    { ring, x1: mid - span, y1: far, x2: mid + span, y2: far, color },
    { ring, x1: far, y1: mid + span, x2: far, y2: mid - span, color },
  ];
}

export function RotationGuideOverlay({
  ringDirections,
  isRotating,
  highlightedRing,
}: RotationGuideOverlayProps) {
  const arrows: ArrowSpec[] = [
    ...buildRingArrows(0, ringDirections[0]),
    ...buildRingArrows(1, ringDirections[1]),
    ...buildRingArrows(2, ringDirections[2]),
    ...buildRingArrows(3, ringDirections[3]),
  ];

  return (
    <svg
      className={`guide-overlay ${isRotating ? 'guide-overlay--rotating' : ''}`}
      viewBox="0 0 800 800"
      aria-hidden="true"
    >
      <defs>
        <marker
          id="arrow-cw"
          viewBox="0 0 10 10"
          refX="7"
          refY="5"
          markerWidth="5.5"
          markerHeight="5.5"
          orient="auto-start-reverse"
        >
          <path d="M 0 1 L 10 5 L 0 9 z" fill="#38bdf8" />
        </marker>
        <marker
          id="arrow-ccw"
          viewBox="0 0 10 10"
          refX="7"
          refY="5"
          markerWidth="5.5"
          markerHeight="5.5"
          orient="auto-start-reverse"
        >
          <path d="M 0 1 L 10 5 L 0 9 z" fill="#f472b6" />
        </marker>
      </defs>

      {arrows.map((arrow, idx) => {
        const isEmphasized = highlightedRing !== null && arrow.ring === highlightedRing;
        const isDimmed = highlightedRing !== null && arrow.ring !== highlightedRing;
        const strokeOpacity = isEmphasized ? 0.96 : isDimmed ? 0.16 : 0.62;
        const strokeWidth = isEmphasized ? 15 : 12;

        return (
          <line
            key={idx}
            x1={arrow.x1}
            y1={arrow.y1}
            x2={arrow.x2}
            y2={arrow.y2}
            stroke={arrow.color}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeOpacity={strokeOpacity}
            markerEnd={arrow.color === '#38bdf8' ? 'url(#arrow-cw)' : 'url(#arrow-ccw)'}
          />
        );
      })}

      {/* 中央2x2が固定であることを示す控えめなフレーム */}
      {ringDirections[3] === 'none' && (
        <rect
          x="306"
          y="306"
          width="188"
          height="188"
          rx="10"
          fill="none"
          stroke="#fbbf24"
          strokeWidth="4"
          strokeDasharray="10 8"
          strokeOpacity="0.55"
        />
      )}
    </svg>
  );
}
