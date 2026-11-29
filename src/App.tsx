import { useState, type CSSProperties } from 'react';
import { BoardView } from './components/Board';
import { ControlPanel } from './components/ControlPanel';
import { useReversiGame } from './hooks/useReversiGame';
import { DEFAULT_THEME } from './theme/theme';

export function App() {
  const game = useReversiGame();
  const [showGuides, setShowGuides] = useState(true);

  const colorName = (c: 'black' | 'white') => DEFAULT_THEME.discLabels[c];

  const renderStatusBanner = () => {
    if (game.phase === 'gameOver') {
      const resultText =
        game.winner === 'draw'
          ? '引き分け！'
          : `${colorName(game.winner!)}の勝利！（黒 ${game.counts.black} - 白 ${game.counts.white}）`;
      return (
        <div className="status-banner status-banner--gameover" role="status">
          <span>{resultText}</span>
          <span className="status-badge">終局</span>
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
    <div className="app-shell" style={DEFAULT_THEME.cssVars as CSSProperties}>
      <header className="app-header">
        <h1 className="app-title">回転オセロ</h1>
        <p className="app-subtitle">
          1手ごとに外周3リングが交互に90°回転するリバーシ
        </p>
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
          onReset={game.resetGame}
          onChangeGameMode={game.setGameMode}
          onChangeCpuDifficulty={game.setCpuDifficulty}
          onChangePlayerColor={game.setPlayerColor}
          onToggleGuides={() => setShowGuides((prev) => !prev)}
        />
      </main>
    </div>
  );
}
export default App;
