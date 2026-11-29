import { useEffect, useState, type CSSProperties } from 'react';
import { BoardView } from './components/Board';
import { ControlPanel } from './components/ControlPanel';
import { HowToPlayModal } from './components/HowToPlayModal';
import { OpeningScreen } from './components/OpeningScreen';
import { SettingsModal } from './components/SettingsModal';
import { VictoryOverlay } from './components/VictoryOverlay';
import { useReversiGame } from './hooks/useReversiGame';
import { DEFAULT_THEME } from './theme/theme';

type Screen = 'opening' | 'game';

export function App() {
  const game = useReversiGame();
  const [screen, setScreen] = useState<Screen>('opening');
  const [showGuides, setShowGuides] = useState(true);
  const [isHowToPlayOpen, setIsHowToPlayOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [showVictoryOverlay, setShowVictoryOverlay] = useState(false);

  const colorName = (c: 'black' | 'white') => DEFAULT_THEME.discLabels[c];

  // 終局後、少し余韻を残してから勝敗演出オーバーレイを表示する
  useEffect(() => {
    if (game.phase !== 'gameOver' || !game.winner) {
      setShowVictoryOverlay(false);
      return;
    }

    const id = window.setTimeout(() => {
      setShowVictoryOverlay(true);
    }, 450);

    return () => {
      window.clearTimeout(id);
    };
  }, [game.phase, game.winner]);

  const handleStartGame = () => {
    game.resetGame();
    setShowVictoryOverlay(false);
    setScreen('game');
  };

  const handleBackToTitle = () => {
    setShowVictoryOverlay(false);
    setScreen('opening');
  };

  const handleRematch = () => {
    setShowVictoryOverlay(false);
    game.resetGame();
  };

  const themeStyle = {
    ...DEFAULT_THEME.cssVars,
    '--ring-rotate-duration': `${game.rotateTiming.singleMs}ms`,
    '--ring-rotate-stagger': `${game.rotateTiming.staggerMs}ms`,
  } as CSSProperties;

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
            onClick={() => setShowVictoryOverlay(true)}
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
    if (game.phase === 'rotating') phaseLabel = '盤面90°回転中...';

    return (
      <div
        className={`status-banner ${game.phase === 'rotating' ? 'status-banner--rotating' : ''}`}
        role="status"
      >
        <span className="status-turn-indicator">
          <span className={`status-disc-icon status-disc-icon--${game.currentTurn}`} />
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
          onStart={handleStartGame}
          onOpenHowToPlay={() => setIsHowToPlayOpen(true)}
          onOpenSettings={() => setIsSettingsOpen(true)}
        />
      ) : (
        <div className="app-shell">
          <header className="app-header">
            <div>
              <h1 className="app-title">回るリバーシ</h1>
              <p className="app-subtitle">
                1手ごとに外周3リングが交互に90°回転するリバーシ
              </p>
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
              <BoardView
                board={game.board}
                validMoves={game.validMoves}
                lastPlaced={game.lastPlaced}
                lastFlipped={game.lastFlipped}
                rotationRule={game.rotationRule}
                isFlipping={game.phase === 'flipping'}
                isRotationAnimating={game.isRotationAnimating}
                showGuides={showGuides}
                onCellClick={game.playMove}
              />
            </section>

            <ControlPanel
              counts={game.counts}
              currentTurn={game.currentTurn}
              phase={game.phase}
              gameMode={game.gameMode}
              cpuDifficulty={game.cpuDifficulty}
              playerColor={game.playerColor}
              rotationRule={game.rotationRule}
              showGuides={showGuides}
              canUndo={game.canUndo}
              history={game.history}
              onUndo={game.undo}
              onReset={handleRematch}
              onChangeGameMode={game.setGameMode}
              onChangeCpuDifficulty={game.setCpuDifficulty}
              onChangePlayerColor={game.setPlayerColor}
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
        showGuides={showGuides}
        animationSpeed={game.animationSpeed}
        onChangeGameMode={game.setGameMode}
        onChangeCpuDifficulty={game.setCpuDifficulty}
        onChangePlayerColor={game.setPlayerColor}
        onToggleGuides={() => setShowGuides((prev) => !prev)}
        onChangeAnimationSpeed={game.setAnimationSpeed}
        onClose={() => setIsSettingsOpen(false)}
      />

      {/* 勝敗決定時の演出オーバーレイ */}
      {screen === 'game' && showVictoryOverlay && game.winner && (
        <VictoryOverlay
          winner={game.winner}
          counts={game.counts}
          totalMoves={game.history.length}
          gameMode={game.gameMode}
          playerColor={game.playerColor}
          onRematch={handleRematch}
          onInspectBoard={() => setShowVictoryOverlay(false)}
          onBackToTitle={handleBackToTitle}
        />
      )}
    </div>
  );
}
export default App;
