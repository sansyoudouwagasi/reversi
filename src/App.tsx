import { useEffect, useState, type CSSProperties } from 'react';
import { BoardView } from './components/Board';
import { Board3D } from './components/Board3D';
import { ControlPanel } from './components/ControlPanel';
import { HowToPlayModal } from './components/HowToPlayModal';
import { OpeningScreen } from './components/OpeningScreen';
import { SettingsModal } from './components/SettingsModal';
import { VictoryOverlay } from './components/VictoryOverlay';
import {
  SELECTABLE_RING_INDICES,
  type SelectableRingIndex,
  type SelectableRotationDirection,
} from './game';
import { useReversiGame } from './hooks/useReversiGame';
import {
  DEFAULT_DISC_SKIN_ID,
  getDiscSkin,
  type DiscSkinId,
} from './theme/discSkins';
import { DEFAULT_THEME } from './theme/theme';

type Screen = 'opening' | 'game';
export type BoardViewMode = '3d' | '2d';

const RING_BUTTON_META: Record<
  SelectableRingIndex,
  { label: string; arrow: string; tone: 'cw' | 'ccw' }
> = {
  0: { label: '外周', arrow: '↻ 90°', tone: 'cw' },
  1: { label: '2周目', arrow: '↺ 90°', tone: 'ccw' },
  2: { label: '3周目', arrow: '↻ 90°', tone: 'cw' },
};

export function App() {
  const game = useReversiGame();
  const [screen, setScreen] = useState<Screen>('opening');
  const [boardViewMode, setBoardViewMode] = useState<BoardViewMode>('3d');
  const [discSkinId, setDiscSkinId] = useState<DiscSkinId>(DEFAULT_DISC_SKIN_ID);
  const [showGuides, setShowGuides] = useState(false);

  const discSkin = getDiscSkin(discSkinId);
  const [isHowToPlayOpen, setIsHowToPlayOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [dismissedVictoryOverlay, setDismissedVictoryOverlay] = useState(false);
  const [hoveredRing, setHoveredRing] = useState<SelectableRingIndex | null>(null);
  const [hoveredDirection, setHoveredDirection] =
    useState<SelectableRotationDirection | null>(null);
  const [focusedRing, setFocusedRing] = useState<SelectableRingIndex | null>(null);

  const colorName = (c: 'black' | 'white') => DEFAULT_THEME.discLabels[c];
  const isCustomDirectionMode = game.rotationRule.mode === 'custom-direction';

  // 新規対局や終局解除時に「盤面を見る」で閉じた状態をリセットする
  useEffect(() => {
    if (game.phase !== 'gameOver') {
      setDismissedVictoryOverlay(false);
    }
  }, [game.phase]);

  // リング選択待ちを抜けたらホバー・仮選択状態をクリア
  useEffect(() => {
    if (!game.isAwaitingRingSelection) {
      setHoveredRing(null);
      setHoveredDirection(null);
      setFocusedRing(null);
    }
  }, [game.isAwaitingRingSelection]);

  const effectiveHighlightedRing = game.isAwaitingRingSelection
    ? (hoveredRing ?? focusedRing)
    : game.highlightedRing;

  const effectiveHighlightedDirection = game.isAwaitingRingSelection
    ? hoveredDirection
    : game.highlightedDirection;

  const handleStartGame = () => {
    game.resetGame();
    setDismissedVictoryOverlay(false);
    setScreen('game');
  };

  const handleBackToTitle = () => {
    setDismissedVictoryOverlay(false);
    setScreen('opening');
  };

  const handleRematch = () => {
    setDismissedVictoryOverlay(false);
    game.resetGame();
  };

  const handleBoardRingClick = (ring: SelectableRingIndex) => {
    if (isCustomDirectionMode) {
      // 枠＋方向選択モードで盤面の枠を直接クリックした場合は、その枠にフォーカスして方向ボタンを促す
      setFocusedRing(ring);
      return;
    }
    game.selectRingToRotate(ring);
  };

  const themeStyle = {
    ...DEFAULT_THEME.cssVars,
    '--ring-rotate-duration': `${game.rotateTiming.singleMs}ms`,
    '--ring-rotate-stagger': `${game.rotateTiming.staggerMs}ms`,
  } as CSSProperties;

  const subtitleText =
    game.rotationRule.mode === 'custom-direction'
      ? '枠＋方向選択モード：一手ごとに1枠と回転方向（↻/↺）を選んで90°回転'
      : game.rotationRule.mode === 'select-single-ring'
        ? '1枠選択モード：一手ごとに回したい枠を1つ選んで90°回転'
        : '全枠回転モード：1手ごとに外周3リングが交互に90°回転';

  const renderStatusBanner = () => {
    if (game.phase === 'gameOver') {
      const resultText =
        game.winner === 'draw'
          ? '引き分け！'
          : `${colorName(game.winner!)}の勝利！（黒 ${game.counts.black} - 白 ${game.counts.white}）`;
      return (
        <div className="status-banner status-banner--gameover" role="status">
          <span>{resultText}</span>
          <button
            type="button"
            className="status-action-btn"
            onClick={() => setDismissedVictoryOverlay(false)}
          >
            結果演出を見る
          </button>
        </div>
      );
    }

    if (game.phase === 'pass' && game.passedColor) {
      return (
        <div className="status-banner status-banner--pass" role="status">
          <span>
            {colorName(game.passedColor)}は打てる場所がないためパス（盤面は回転しません）
          </span>
          <span className="status-badge">PASS</span>
        </div>
      );
    }

    const isCpuActive = game.gameMode === 'cpu' && game.currentTurn !== game.playerColor;

    let phaseLabel = isCpuActive ? 'CPU思考中...' : '着手待ち';
    if (game.phase === 'flipping') phaseLabel = '反転中...';
    if (game.phase === 'selectingRing') {
      if (isCpuActive) {
        phaseLabel = isCustomDirectionMode
          ? 'CPUが枠と方向を選択中...'
          : 'CPUが枠を選択中...';
      } else {
        phaseLabel = isCustomDirectionMode ? '枠と回転方向を選択' : '回す枠を選択';
      }
    }
    if (game.phase === 'rotating') phaseLabel = '盤面90°回転中...';

    const bannerModifier =
      game.phase === 'selectingRing'
        ? 'status-banner--selecting'
        : game.phase === 'rotating'
          ? 'status-banner--rotating'
          : '';

    return (
      <div className={`status-banner ${bannerModifier}`} role="status">
        <span className="status-turn-indicator">
          {discSkin.kind === 'image' && discSkin.images ? (
            <img
              src={discSkin.images[game.currentTurn]}
              alt=""
              className="status-disc-img"
              draggable={false}
            />
          ) : (
            <span className={`status-disc-icon status-disc-icon--${game.currentTurn}`} />
          )}
          <span>
            {colorName(game.currentTurn)}の番
            {isCpuActive ? '（CPU）' : ''}
          </span>
        </span>
        <span className="status-badge">{phaseLabel}</span>
      </div>
    );
  };

  return (
    <div className="app-root" style={themeStyle}>
      {screen === 'opening' ? (
        <OpeningScreen
          gameMode={game.gameMode}
          cpuDifficulty={game.cpuDifficulty}
          playerColor={game.playerColor}
          rotationMode={game.rotationRule.mode}
          discSkin={discSkin}
          onStart={handleStartGame}
          onOpenHowToPlay={() => setIsHowToPlayOpen(true)}
          onOpenSettings={() => setIsSettingsOpen(true)}
        />
      ) : (
        <div className="app-shell">
          <header className="app-header">
            <div>
              <h1 className="app-title">回るリバーシ</h1>
              <p className="app-subtitle">{subtitleText}</p>
            </div>
            <div className="header-nav">
              <button
                type="button"
                className="btn header-btn"
                onClick={() => setIsHowToPlayOpen(true)}
              >
                遊び方
              </button>
              <button
                type="button"
                className="btn header-btn"
                onClick={() => setIsSettingsOpen(true)}
              >
                設定
              </button>
              <button
                type="button"
                className="btn header-btn"
                onClick={handleBackToTitle}
              >
                タイトルへ
              </button>
            </div>
          </header>

          <main className="game-layout">
            <section className="board-section">
              {renderStatusBanner()}

              {/* 1枠選択 / 枠＋方向選択バー */}
              {game.isAwaitingRingSelection && (
                <div
                  className="ring-selector-bar"
                  role="region"
                  aria-label={isCustomDirectionMode ? '回転する枠と方向を選択' : '回転する枠を選択'}
                >
                  {isCustomDirectionMode ? (
                    <>
                      <div className="ring-selector-prompt">
                        {focusedRing !== null
                          ? `「${RING_BUTTON_META[focusedRing].label}」の回転方向（↺ / ↻）を選んでください`
                          : '回したい枠と回転方向（↺ 反時計 / ↻ 時計）を選んでください'}
                      </div>
                      <div className="ring-direction-grid">
                        {SELECTABLE_RING_INDICES.map((ring) => {
                          const meta = RING_BUTTON_META[ring];
                          const isRowFocused =
                            hoveredRing === ring || focusedRing === ring;
                          return (
                            <div
                              key={ring}
                              className={`ring-direction-card ${isRowFocused ? 'ring-direction-card--focused' : ''}`}
                            >
                              <div className="ring-direction-card-label">{meta.label}</div>
                              <div className="ring-direction-card-actions">
                                <button
                                  type="button"
                                  className="ring-dir-btn ring-dir-btn--ccw"
                                  onClick={() => game.selectRingToRotate(ring, 'ccw')}
                                  onMouseEnter={() => {
                                    setHoveredRing(ring);
                                    setHoveredDirection('ccw');
                                  }}
                                  onMouseLeave={() => {
                                    setHoveredRing(null);
                                    setHoveredDirection(null);
                                  }}
                                >
                                  ↺ 反時計
                                </button>
                                <button
                                  type="button"
                                  className="ring-dir-btn ring-dir-btn--cw"
                                  onClick={() => game.selectRingToRotate(ring, 'cw')}
                                  onMouseEnter={() => {
                                    setHoveredRing(ring);
                                    setHoveredDirection('cw');
                                  }}
                                  onMouseLeave={() => {
                                    setHoveredRing(null);
                                    setHoveredDirection(null);
                                  }}
                                >
                                  ↻ 時計
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="ring-selector-prompt">
                        回転させる枠を1つ選んでください（盤面の枠を直接クリックでもOK）
                      </div>
                      <div className="ring-selector-buttons">
                        {SELECTABLE_RING_INDICES.map((ring) => {
                          const meta = RING_BUTTON_META[ring];
                          const isHovered = hoveredRing === ring;
                          return (
                            <button
                              key={ring}
                              type="button"
                              className={`ring-select-btn ring-select-btn--${meta.tone} ${isHovered ? 'ring-select-btn--active' : ''}`}
                              onClick={() => game.selectRingToRotate(ring)}
                              onMouseEnter={() => setHoveredRing(ring)}
                              onMouseLeave={() => setHoveredRing(null)}
                            >
                              <span className="ring-select-label">{meta.label}</span>
                              <span className="ring-select-arrow">{meta.arrow}</span>
                            </button>
                          );
                        })}
                      </div>
                    </>
                  )}
                </div>
              )}

              {boardViewMode === '3d' ? (
                <Board3D
                  board={game.board}
                  validMoves={game.validMoves}
                  lastPlaced={game.lastPlaced}
                  lastFlipped={game.lastFlipped}
                  rotationRule={game.rotationRule}
                  activeRingDirections={game.activeRingDirections}
                  rotateTiming={game.rotateTiming}
                  isFlipping={game.phase === 'flipping'}
                  isRotationAnimating={game.isRotationAnimating}
                  isSelectingRing={game.isAwaitingRingSelection}
                  highlightedRing={effectiveHighlightedRing}
                  highlightedDirection={effectiveHighlightedDirection}
                  showGuides={showGuides}
                  onCellClick={game.playMove}
                  onSelectRing={handleBoardRingClick}
                  onHoverRing={(ring) => {
                    setHoveredRing(ring);
                    if (ring === null) setHoveredDirection(null);
                  }}
                />
              ) : (
                <BoardView
                  board={game.board}
                  discSkin={discSkin}
                  validMoves={game.validMoves}
                  lastPlaced={game.lastPlaced}
                  lastFlipped={game.lastFlipped}
                  rotationRule={game.rotationRule}
                  activeRingDirections={game.activeRingDirections}
                  isFlipping={game.phase === 'flipping'}
                  isRotationAnimating={game.isRotationAnimating}
                  isSelectingRing={game.isAwaitingRingSelection}
                  highlightedRing={effectiveHighlightedRing}
                  highlightedDirection={effectiveHighlightedDirection}
                  showGuides={showGuides}
                  onCellClick={game.playMove}
                  onSelectRing={handleBoardRingClick}
                  onHoverRing={(ring) => {
                    setHoveredRing(ring);
                    if (ring === null) setHoveredDirection(null);
                  }}
                />
              )}
            </section>

            <ControlPanel
              counts={game.counts}
              currentTurn={game.currentTurn}
              phase={game.phase}
              gameMode={game.gameMode}
              cpuDifficulty={game.cpuDifficulty}
              playerColor={game.playerColor}
              rotationRule={game.rotationRule}
              boardViewMode={boardViewMode}
              discSkin={discSkin}
              showGuides={showGuides}
              canUndo={game.canUndo}
              history={game.history}
              onUndo={game.undo}
              onReset={handleRematch}
              onChangeGameMode={game.setGameMode}
              onChangeCpuDifficulty={game.setCpuDifficulty}
              onChangePlayerColor={game.setPlayerColor}
              onChangeRotationMode={game.setRotationMode}
              onChangeBoardViewMode={setBoardViewMode}
              onChangeDiscSkin={setDiscSkinId}
              onToggleGuides={() => setShowGuides((prev) => !prev)}
            />
          </main>
        </div>
      )}

      {/* 遊び方モーダル */}
      <HowToPlayModal
        isOpen={isHowToPlayOpen}
        onClose={() => setIsHowToPlayOpen(false)}
      />

      {/* 設定モーダル */}
      <SettingsModal
        isOpen={isSettingsOpen}
        gameMode={game.gameMode}
        cpuDifficulty={game.cpuDifficulty}
        playerColor={game.playerColor}
        rotationMode={game.rotationRule.mode}
        boardViewMode={boardViewMode}
        discSkinId={discSkinId}
        showGuides={showGuides}
        animationSpeed={game.animationSpeed}
        onChangeGameMode={game.setGameMode}
        onChangeCpuDifficulty={game.setCpuDifficulty}
        onChangePlayerColor={game.setPlayerColor}
        onChangeRotationMode={game.setRotationMode}
        onChangeBoardViewMode={setBoardViewMode}
        onChangeDiscSkin={setDiscSkinId}
        onToggleGuides={() => setShowGuides((prev) => !prev)}
        onChangeAnimationSpeed={game.setAnimationSpeed}
        onClose={() => setIsSettingsOpen(false)}
      />

      {/* 勝敗決定時の演出オーバーレイ（終局時にタイマーなしで確実に表示） */}
      {screen === 'game' &&
        game.phase === 'gameOver' &&
        game.winner &&
        !dismissedVictoryOverlay && (
          <VictoryOverlay
            winner={game.winner}
            counts={game.counts}
            totalMoves={game.history.length}
            gameMode={game.gameMode}
            playerColor={game.playerColor}
            discSkin={discSkin}
            onRematch={handleRematch}
            onInspectBoard={() => setDismissedVictoryOverlay(true)}
            onBackToTitle={handleBackToTitle}
          />
        )}
    </div>
  );
}
export default App;
