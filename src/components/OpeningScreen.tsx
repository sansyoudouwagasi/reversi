import type { CpuDifficulty, DiscColor, GameMode, RotationMode } from '../game';
import type { DiscSkin } from '../theme/discSkins';

interface OpeningScreenProps {
  gameMode: GameMode;
  cpuDifficulty: CpuDifficulty;
  playerColor: DiscColor;
  rotationMode: RotationMode;
  discSkin: DiscSkin;
  onStart: () => void;
  onOpenHowToPlay: () => void;
  onOpenSettings: () => void;
}

/**
 * 3x3（中央除く外周8枚）＋中央1枚の立体駒グリッドで、
 * 連鎖的に黒⇄白へひっくり返るオープニング演出を描画する。
 */
const HERO_DISCS = [
  { id: 0, delay: '0s', startWhite: false, ring: 'outer' },
  { id: 1, delay: '0.22s', startWhite: true, ring: 'outer' },
  { id: 2, delay: '0.44s', startWhite: false, ring: 'outer' },
  { id: 3, delay: '1.54s', startWhite: true, ring: 'outer' },
  { id: 4, delay: '0.88s', startWhite: false, ring: 'center' },
  { id: 5, delay: '0.66s', startWhite: true, ring: 'outer' },
  { id: 6, delay: '1.32s', startWhite: false, ring: 'outer' },
  { id: 7, delay: '1.10s', startWhite: true, ring: 'outer' },
  { id: 8, delay: '0.88s', startWhite: false, ring: 'outer' },
] as const;

export function OpeningScreen({
  gameMode,
  cpuDifficulty,
  playerColor,
  rotationMode,
  discSkin,
  onStart,
  onOpenHowToPlay,
  onOpenSettings,
}: OpeningScreenProps) {
  const rotationLabel =
    rotationMode === 'custom-direction'
      ? '枠+方向選択モード'
      : rotationMode === 'select-single-ring'
        ? '1枠選択モード'
        : '全枠自動回転';
  const modeSummary =
    gameMode === 'pvp'
      ? `${rotationLabel} / 2人対戦`
      : `${rotationLabel} / CPU対戦（${cpuDifficulty === 'normal' ? 'ふつう' : 'かんたん'}・あなた: ${playerColor === 'black' ? '黒' : '白'}）`;

  return (
    <div className="opening-screen">
      {/* 背景のゆっくり回転する同心リング装飾 */}
      <div className="opening-bg-rings" aria-hidden="true">
        <span className="opening-bg-ring opening-bg-ring--outer" />
        <span className="opening-bg-ring opening-bg-ring--mid" />
        <span className="opening-bg-ring opening-bg-ring--inner" />
      </div>

      <div className="opening-card">
        <div className="opening-badge">ROTATING REVERSI</div>

        {/* 駒が連鎖的にひっくり返り続ける3Dミニ盤面ステージ */}
        <div className="opening-stage" aria-hidden="true">
          <div className="opening-mini-board">
            {HERO_DISCS.map((disc) => (
              <div
                key={disc.id}
                className={`opening-cell ${disc.ring === 'center' ? 'opening-cell--center' : ''}`}
              >
                <div
                  className={`flip-disc-3d ${disc.startWhite ? 'flip-disc-3d--alt' : ''}`}
                  style={{ animationDelay: disc.delay }}
                >
                  {discSkin.kind === 'image' && discSkin.images ? (
                    <>
                      <span className="flip-disc-face flip-disc-face--img flip-disc-face--front">
                        <img src={discSkin.images.black} alt="" draggable={false} />
                      </span>
                      <span className="flip-disc-face flip-disc-face--img flip-disc-face--back">
                        <img src={discSkin.images.white} alt="" draggable={false} />
                      </span>
                    </>
                  ) : (
                    <>
                      <span className="flip-disc-face flip-disc-face--black" />
                      <span className="flip-disc-face flip-disc-face--white" />
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        <h1 className="opening-title">回るリバーシ</h1>
        <p className="opening-lead">
          1手打つたびに外周3リングが交互に90°回転。
          <br />
          ひっくり返したその先の盤面を読む新感覚リバーシ。
        </p>

        <div className="opening-current-mode">
          現在の設定：<strong>{modeSummary}</strong>
        </div>

        <div className="opening-actions">
          <button
            type="button"
            className="opening-btn opening-btn--primary"
            onClick={onStart}
          >
            <span className="opening-btn-icon" aria-hidden="true">▶</span>
            ゲームスタート
          </button>

          <div className="opening-sub-actions">
            <button
              type="button"
              className="opening-btn opening-btn--secondary"
              onClick={onOpenHowToPlay}
            >
              <span className="opening-btn-icon" aria-hidden="true">?</span>
              遊び方
            </button>
            <button
              type="button"
              className="opening-btn opening-btn--secondary"
              onClick={onOpenSettings}
            >
              <span className="opening-btn-icon" aria-hidden="true">⚙</span>
              設定
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
