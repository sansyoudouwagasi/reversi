import type { CpuDifficulty, DiscColor, GameMode, RotationMode } from '../game';
import type { AnimationSpeed } from '../hooks/useReversiGame';
import { DISC_SKINS, type DiscSkinId } from '../theme/discSkins';

interface SettingsModalProps {
  isOpen: boolean;
  gameMode: GameMode;
  cpuDifficulty: CpuDifficulty;
  playerColor: DiscColor;
  rotationMode: RotationMode;
  boardViewMode: '3d' | '2d';
  discSkinId: DiscSkinId;
  showGuides: boolean;
  animationSpeed: AnimationSpeed;
  onChangeGameMode: (mode: GameMode) => void;
  onChangeCpuDifficulty: (difficulty: CpuDifficulty) => void;
  onChangePlayerColor: (color: DiscColor) => void;
  onChangeRotationMode: (mode: RotationMode) => void;
  onChangeBoardViewMode: (mode: '3d' | '2d') => void;
  onChangeDiscSkin: (skinId: DiscSkinId) => void;
  onToggleGuides: () => void;
  onChangeAnimationSpeed: (speed: AnimationSpeed) => void;
  onClose: () => void;
}

export function SettingsModal({
  isOpen,
  gameMode,
  cpuDifficulty,
  playerColor,
  rotationMode,
  boardViewMode,
  discSkinId,
  showGuides,
  animationSpeed,
  onChangeGameMode,
  onChangeCpuDifficulty,
  onChangePlayerColor,
  onChangeRotationMode,
  onChangeBoardViewMode,
  onChangeDiscSkin,
  onToggleGuides,
  onChangeAnimationSpeed,
  onClose,
}: SettingsModalProps) {
  if (!isOpen) return null;

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
      onClick={onClose}
    >
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 id="settings-modal-title" className="modal-title">
            ゲーム設定
          </h2>
          <button
            type="button"
            className="modal-close-btn"
            onClick={onClose}
            aria-label="閉じる"
          >
            ✕
          </button>
        </div>

        <div className="modal-body">
          <div className="setting-group">
            <div className="setting-row setting-row--stack">
              <span>回転モード</span>
              <div className="segmented segmented--triple" role="group" aria-label="回転モード">
                <button
                  type="button"
                  className={`segmented-btn ${rotationMode === 'auto-all' ? 'segmented-btn--active' : ''}`}
                  onClick={() => onChangeRotationMode('auto-all')}
                >
                  全枠回転
                </button>
                <button
                  type="button"
                  className={`segmented-btn ${rotationMode === 'select-single-ring' ? 'segmented-btn--active' : ''}`}
                  onClick={() => onChangeRotationMode('select-single-ring')}
                >
                  1枠選択
                </button>
                <button
                  type="button"
                  className={`segmented-btn ${rotationMode === 'custom-direction' ? 'segmented-btn--active' : ''}`}
                  onClick={() => onChangeRotationMode('custom-direction')}
                >
                  枠+方向
                </button>
              </div>
            </div>

            <div className="setting-row">
              <span>対戦形式</span>
              <div className="segmented" role="group" aria-label="対戦形式">
                <button
                  type="button"
                  className={`segmented-btn ${gameMode === 'pvp' ? 'segmented-btn--active' : ''}`}
                  onClick={() => onChangeGameMode('pvp')}
                >
                  2人対戦
                </button>
                <button
                  type="button"
                  className={`segmented-btn ${gameMode === 'cpu' ? 'segmented-btn--active' : ''}`}
                  onClick={() => onChangeGameMode('cpu')}
                >
                  CPU対戦
                </button>
              </div>
            </div>

            {gameMode === 'cpu' && (
              <>
                <div className="setting-row">
                  <span>CPUの強さ</span>
                  <div className="segmented" role="group" aria-label="CPUの強さ">
                    <button
                      type="button"
                      className={`segmented-btn ${cpuDifficulty === 'easy' ? 'segmented-btn--active' : ''}`}
                      onClick={() => onChangeCpuDifficulty('easy')}
                    >
                      かんたん
                    </button>
                    <button
                      type="button"
                      className={`segmented-btn ${cpuDifficulty === 'normal' ? 'segmented-btn--active' : ''}`}
                      onClick={() => onChangeCpuDifficulty('normal')}
                    >
                      ふつう
                    </button>
                  </div>
                </div>

                <div className="setting-row">
                  <span>あなたの色</span>
                  <div className="segmented" role="group" aria-label="あなたの色">
                    <button
                      type="button"
                      className={`segmented-btn ${playerColor === 'black' ? 'segmented-btn--active' : ''}`}
                      onClick={() => onChangePlayerColor('black')}
                    >
                      黒（先手）
                    </button>
                    <button
                      type="button"
                      className={`segmented-btn ${playerColor === 'white' ? 'segmented-btn--active' : ''}`}
                      onClick={() => onChangePlayerColor('white')}
                    >
                      白（後手）
                    </button>
                  </div>
                </div>
              </>
            )}

            <div className="setting-row">
              <span>盤面表示</span>
              <div className="segmented" role="group" aria-label="盤面表示">
                <button
                  type="button"
                  className={`segmented-btn ${boardViewMode === '3d' ? 'segmented-btn--active' : ''}`}
                  onClick={() => onChangeBoardViewMode('3d')}
                >
                  3D表示
                </button>
                <button
                  type="button"
                  className={`segmented-btn ${boardViewMode === '2d' ? 'segmented-btn--active' : ''}`}
                  onClick={() => onChangeBoardViewMode('2d')}
                >
                  2D表示
                </button>
              </div>
            </div>

            {boardViewMode === '2d' && (
              <div className="setting-row">
                <span>2D駒デザイン</span>
                <div className="segmented" role="group" aria-label="2D駒デザイン">
                  {DISC_SKINS.map((skin) => (
                    <button
                      key={skin.id}
                      type="button"
                      className={`segmented-btn ${discSkinId === skin.id ? 'segmented-btn--active' : ''}`}
                      onClick={() => onChangeDiscSkin(skin.id)}
                    >
                      {skin.shortName}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="setting-row">
              <span>演出スピード</span>
              <div className="segmented" role="group" aria-label="演出スピード">
                <button
                  type="button"
                  className={`segmented-btn ${animationSpeed === 'normal' ? 'segmented-btn--active' : ''}`}
                  onClick={() => onChangeAnimationSpeed('normal')}
                >
                  標準
                </button>
                <button
                  type="button"
                  className={`segmented-btn ${animationSpeed === 'fast' ? 'segmented-btn--active' : ''}`}
                  onClick={() => onChangeAnimationSpeed('fast')}
                >
                  速め
                </button>
              </div>
            </div>

            <label className="toggle-checkbox">
              <input type="checkbox" checked={showGuides} onChange={onToggleGuides} />
              <span>盤面に回転方向ガイド矢印を表示</span>
            </label>
          </div>
        </div>

        <div className="modal-footer">
          <button type="button" className="btn btn--primary" onClick={onClose}>
            完了
          </button>
        </div>
      </div>
    </div>
  );
}
