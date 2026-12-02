import {
  RING_INDICES,
  type CpuDifficulty,
  type DiscColor,
  type GameMode,
  type GamePhase,
  type RotationDirection,
  type RotationMode,
  type RotationRuleConfig,
  type SelectableRingIndex,
  type TurnHistoryEntry,
} from '../game';
import { RING_NAMES } from '../theme/theme';
import { DISC_SKINS, type DiscSkin, type DiscSkinId } from '../theme/discSkins';

interface ControlPanelProps {
  counts: { black: number; white: number; empty: number };
  currentTurn: DiscColor;
  phase: GamePhase;
  gameMode: GameMode;
  cpuDifficulty: CpuDifficulty;
  playerColor: DiscColor;
  rotationRule: RotationRuleConfig;
  boardViewMode: '3d' | '2d';
  discSkin: DiscSkin;
  showGuides: boolean;
  canUndo: boolean;
  history: TurnHistoryEntry[];
  onUndo: () => void;
  onReset: () => void;
  onChangeGameMode: (mode: GameMode) => void;
  onChangeCpuDifficulty: (difficulty: CpuDifficulty) => void;
  onChangePlayerColor: (color: DiscColor) => void;
  onChangeRotationMode: (mode: RotationMode) => void;
  onChangeBoardViewMode: (mode: '3d' | '2d') => void;
  onChangeDiscSkin: (skinId: DiscSkinId) => void;
  onToggleGuides: () => void;
}

const SHORT_RING_NAMES: Record<SelectableRingIndex, string> = {
  0: '外周',
  1: '2周目',
  2: '3周目',
};

function directionLabel(dir: RotationDirection): string {
  if (dir === 'cw') return '↻ 時計回り 90°';
  if (dir === 'ccw') return '↺ 反時計回り 90°';
  return '固定';
}

function formatHistoryRotation(entry: TurnHistoryEntry): string {
  if (entry.selectedRing === null) {
    return '全枠90°回転';
  }
  const appliedDir = entry.ringDirectionsApplied[entry.selectedRing];
  const arrow = appliedDir === 'ccw' ? '↺' : '↻';
  return `${SHORT_RING_NAMES[entry.selectedRing]} ${arrow}90°`;
}

export function ControlPanel({
  counts,
  currentTurn,
  phase,
  gameMode,
  cpuDifficulty,
  playerColor,
  rotationRule,
  boardViewMode,
  discSkin,
  showGuides,
  canUndo,
  history,
  onUndo,
  onReset,
  onChangeGameMode,
  onChangeCpuDifficulty,
  onChangePlayerColor,
  onChangeRotationMode,
  onChangeBoardViewMode,
  onChangeDiscSkin,
  onToggleGuides,
}: ControlPanelProps) {
  const isPlaying = phase !== 'gameOver';
  const mode = rotationRule.mode;
  const modeHeadingLabel =
    mode === 'custom-direction'
      ? '枠＋方向選択'
      : mode === 'select-single-ring'
        ? '1枠選択'
        : '全枠自動回転';

  return (
    <aside className="control-panel">
      {/* スコア & アクション */}
      <section className="panel-card">
        <h2 className="panel-heading">スコア</h2>
        <div className="score-grid">
          <div className={`score-box ${isPlaying && currentTurn === 'black' ? 'score-box--active' : ''}`}>
            <span className="score-player">
              {discSkin.kind === 'image' && discSkin.images ? (
                <img src={discSkin.images.black} alt="" className="status-disc-img" draggable={false} />
              ) : (
                <span className="status-disc-icon status-disc-icon--black" />
              )}
              <span>黒{gameMode === 'cpu' && playerColor === 'white' ? ' (CPU)' : ''}</span>
            </span>
            <span className="score-value">{counts.black}</span>
          </div>
          <div className={`score-box ${isPlaying && currentTurn === 'white' ? 'score-box--active' : ''}`}>
            <span className="score-player">
              {discSkin.kind === 'image' && discSkin.images ? (
                <img src={discSkin.images.white} alt="" className="status-disc-img" draggable={false} />
              ) : (
                <span className="status-disc-icon status-disc-icon--white" />
              )}
              <span>白{gameMode === 'cpu' && playerColor === 'black' ? ' (CPU)' : ''}</span>
            </span>
            <span className="score-value">{counts.white}</span>
          </div>
        </div>

        <div className="action-row">
          <button type="button" className="btn" onClick={onUndo} disabled={!canUndo}>
            1手戻す
          </button>
          <button type="button" className="btn btn--primary" onClick={onReset}>
            最初から
          </button>
        </div>
      </section>

      {/* 対戦・回転モード設定 */}
      <section className="panel-card">
        <h2 className="panel-heading">対戦・モード設定</h2>
        <div className="setting-group">
          <div className="setting-row setting-row--stack">
            <span>回転モード</span>
            <div className="segmented segmented--triple" role="group" aria-label="回転モード">
              <button
                type="button"
                className={`segmented-btn ${mode === 'auto-all' ? 'segmented-btn--active' : ''}`}
                onClick={() => onChangeRotationMode('auto-all')}
              >
                全枠回転
              </button>
              <button
                type="button"
                className={`segmented-btn ${mode === 'select-single-ring' ? 'segmented-btn--active' : ''}`}
                onClick={() => onChangeRotationMode('select-single-ring')}
              >
                1枠選択
              </button>
              <button
                type="button"
                className={`segmented-btn ${mode === 'custom-direction' ? 'segmented-btn--active' : ''}`}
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
                    className={`segmented-btn ${discSkin.id === skin.id ? 'segmented-btn--active' : ''}`}
                    onClick={() => onChangeDiscSkin(skin.id)}
                  >
                    {skin.shortName}
                  </button>
                ))}
              </div>
            </div>
          )}

          <label className="toggle-checkbox">
            <input type="checkbox" checked={showGuides} onChange={onToggleGuides} />
            <span>盤面に回転方向ガイドを表示</span>
          </label>
        </div>
      </section>

      {/* 回転ルール表示 */}
      <section className="panel-card">
        <h2 className="panel-heading">回転ルール（{modeHeadingLabel}）</h2>
        <ul className="ring-legend-list">
          {RING_INDICES.map((ring) => {
            const dir = rotationRule.ringDirections[ring];
            const isFreeRing = mode === 'custom-direction' && ring !== 3;
            return (
              <li key={ring} className="ring-legend-item">
                <span>{RING_NAMES[ring]}</span>
                <span
                  className={`ring-dir-pill ${isFreeRing ? 'ring-dir-pill--free' : `ring-dir-pill--${dir}`}`}
                >
                  {isFreeRing ? '↻ / ↺ 自由選択' : directionLabel(dir)}
                </span>
              </li>
            );
          })}
        </ul>
        <p className="future-note">
          {mode === 'custom-direction'
            ? '一手打って裏返した直後に、外周・2周目・3周目から1枠と回転方向（時計回り / 反時計回り）をその場で選びます（中央2×2は固定）。'
            : mode === 'select-single-ring'
              ? '一手打って裏返した直後に、外周・2周目・3周目から回したい1枠を選びます（中央2×2は固定・回転後の追加反転なし）。'
              : '一手打って裏返した直後に外周3枠が順番に90°回転します（回転後の追加反転なし・パス時は回転しません）。'}
        </p>
      </section>

      {/* 棋譜ログ */}
      <section className="panel-card">
        <h2 className="panel-heading">着手履歴（{history.length}手）</h2>
        {history.length === 0 ? (
          <p className="future-note" style={{ marginTop: 0 }}>
            まだ着手はありません。黒（先手）からスタートです。
          </p>
        ) : (
          <div className="history-list">
            {[...history].reverse().map((entry) => (
              <div key={entry.moveNumber} className="history-item">
                <span>
                  #{entry.moveNumber} {entry.turnColor === 'black' ? '黒' : '白'} → {entry.notation}
                </span>
                <span>
                  +{entry.flippedCount}枚 → {formatHistoryRotation(entry)}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </aside>
  );
}
