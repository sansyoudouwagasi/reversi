import type { CSSProperties } from 'react';
import type { DiscColor, GameMode } from '../game';
import type { DiscSkin } from '../theme/discSkins';

interface VictoryOverlayProps {
  winner: DiscColor | 'draw';
  counts: { black: number; white: number; empty: number };
  totalMoves: number;
  gameMode: GameMode;
  playerColor: DiscColor;
  discSkin: DiscSkin;
  onRematch: () => void;
  onInspectBoard: () => void;
  onBackToTitle: () => void;
}

const CONFETTI_PIECES = Array.from({ length: 48 }, (_, i) => ({
  id: i,
  left: `${(i * 2.15 + (i % 5) * 1.4) % 98}%`,
  delay: `${(i % 10) * 0.14}s`,
  duration: `${2.1 + (i % 6) * 0.32}s`,
  color: ['#38bdf8', '#fbbf24', '#f472b6', '#34d399', '#a78bfa', '#f8fafc', '#fb7185'][i % 7],
  drift: `${(i % 2 === 0 ? 1 : -1) * (22 + (i % 5) * 16)}px`,
  width: `${8 + (i % 3) * 4}px`,
  height: `${12 + (i % 4) * 4}px`,
}));

export function VictoryOverlay({
  winner,
  counts,
  totalMoves,
  gameMode,
  playerColor,
  discSkin,
  onRematch,
  onInspectBoard,
  onBackToTitle,
}: VictoryOverlayProps) {
  const isDraw = winner === 'draw';
  const isCpuDefeat = gameMode === 'cpu' && !isDraw && winner !== playerColor;
  const isCelebration = !isDraw && !isCpuDefeat;

  const totalDiscs = Math.max(counts.black + counts.white, 1);
  const blackRatio = Math.round((counts.black / totalDiscs) * 100);
  const whiteRatio = 100 - blackRatio;

  let badgeText = 'GAME SET';
  let headline = '引き分け！';
  let subline = '互いに譲らぬ大接戦でした';

  if (!isDraw) {
    const winnerLabel = winner === 'black' ? '黒' : '白';
    if (gameMode === 'cpu') {
      if (winner === playerColor) {
        badgeText = 'VICTORY';
        headline = 'あなたの勝利！';
        subline = `${winnerLabel}で回転盤面を制しました`;
      } else {
        badgeText = 'DEFEAT';
        headline = 'CPUの勝利…';
        subline = '次の一局でリベンジしましょう';
      }
    } else {
      badgeText = 'WINNER';
      headline = `${winnerLabel}の勝利！`;
      subline = `${Math.abs(counts.black - counts.white)}枚差で決着しました`;
    }
  } else {
    badgeText = 'DRAW';
  }

  return (
    <div
      className={`victory-overlay ${isCelebration ? 'victory-overlay--win' : isCpuDefeat ? 'victory-overlay--lose' : 'victory-overlay--draw'}`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="victory-headline"
    >
      {/* 勝利時の紙吹雪＆光彩演出 */}
      {isCelebration && (
        <>
          <div className="victory-sunburst" aria-hidden="true" />
          <div className="confetti-layer" aria-hidden="true">
            {CONFETTI_PIECES.map((piece) => (
              <span
                key={piece.id}
                className="confetti-piece"
                style={
                  {
                    left: piece.left,
                    animationDelay: piece.delay,
                    animationDuration: piece.duration,
                    backgroundColor: piece.color,
                    width: piece.width,
                    height: piece.height,
                    '--confetti-drift': piece.drift,
                  } as CSSProperties
                }
              />
            ))}
          </div>
        </>
      )}

      <div className="victory-card">
        {isCelebration && (
          <div className="victory-crown" aria-hidden="true">
            👑
          </div>
        )}
        <div className="victory-badge">{badgeText}</div>

        {/* 勝者の駒が立体回転して登場するエンブレム */}
        <div className="victory-emblem" aria-hidden="true">
          {isDraw ? (
            <div className="victory-draw-discs">
              {(['black', 'white'] as const).map((frontColor) => {
                const backColor = frontColor === 'black' ? 'white' : 'black';
                return (
                  <div key={frontColor} className={`victory-disc-3d victory-disc-3d--${frontColor}`}>
                    {discSkin.kind === 'image' && discSkin.images ? (
                      <>
                        <span className="flip-disc-face flip-disc-face--img flip-disc-face--front">
                          <img src={discSkin.images[frontColor]} alt="" draggable={false} />
                        </span>
                        <span className="flip-disc-face flip-disc-face--img flip-disc-face--back">
                          <img src={discSkin.images[backColor]} alt="" draggable={false} />
                        </span>
                      </>
                    ) : (
                      <>
                        <span className={`flip-disc-face flip-disc-face--${frontColor}`} />
                        <span className={`flip-disc-face flip-disc-face--${backColor}`} />
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className={`victory-disc-3d victory-disc-3d--${winner}`}>
              {discSkin.kind === 'image' && discSkin.images ? (
                <>
                  <span className="flip-disc-face flip-disc-face--img flip-disc-face--front">
                    <img src={discSkin.images[winner]} alt="" draggable={false} />
                  </span>
                  <span className="flip-disc-face flip-disc-face--img flip-disc-face--back">
                    <img
                      src={discSkin.images[winner === 'black' ? 'white' : 'black']}
                      alt=""
                      draggable={false}
                    />
                  </span>
                </>
              ) : (
                <>
                  <span
                    className={`flip-disc-face ${winner === 'black' ? 'flip-disc-face--black' : 'flip-disc-face--white'}`}
                  />
                  <span
                    className={`flip-disc-face ${winner === 'black' ? 'flip-disc-face--white' : 'flip-disc-face--black'}`}
                  />
                </>
              )}
            </div>
          )}
        </div>

        <h2 id="victory-headline" className="victory-headline">
          {headline}
        </h2>
        <p className="victory-subline">{subline}</p>

        {/* 最終スコア＆比率バー */}
        <div className="victory-score-panel">
          <div className="victory-score-row">
            <div className={`victory-score-side ${winner === 'black' ? 'victory-score-side--winner' : ''}`}>
              <span className="status-disc-icon status-disc-icon--black" />
              <span>黒</span>
              <strong className="victory-score-num">{counts.black}</strong>
            </div>
            <span className="victory-score-vs">-</span>
            <div className={`victory-score-side ${winner === 'white' ? 'victory-score-side--winner' : ''}`}>
              <strong className="victory-score-num">{counts.white}</strong>
              <span>白</span>
              <span className="status-disc-icon status-disc-icon--white" />
            </div>
          </div>

          <div className="victory-ratio-bar" aria-hidden="true">
            <span className="victory-ratio-black" style={{ width: `${blackRatio}%` }} />
            <span className="victory-ratio-white" style={{ width: `${whiteRatio}%` }} />
          </div>

          <div className="victory-meta">総手数：{totalMoves}手</div>
        </div>

        <div className="victory-actions">
          <button type="button" className="btn btn--primary victory-btn-main" onClick={onRematch}>
            もう一戦！
          </button>
          <div className="victory-btn-row">
            <button type="button" className="btn" onClick={onInspectBoard}>
              盤面を見る
            </button>
            <button type="button" className="btn" onClick={onBackToTitle}>
              タイトルへ
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
