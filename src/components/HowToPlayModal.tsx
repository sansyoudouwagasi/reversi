interface HowToPlayModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function HowToPlayModal({ isOpen, onClose }: HowToPlayModalProps) {
  if (!isOpen) return null;

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="howto-modal-title"
      onClick={onClose}
    >
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 id="howto-modal-title" className="modal-title">
            遊び方・ルール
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
          <div className="howto-diagram">
            <svg viewBox="0 0 240 240" className="howto-svg" aria-hidden="true">
              {/* 外周 Ring 0 (CW) */}
              <rect x="12" y="12" width="216" height="216" rx="14" fill="rgba(56,189,248,0.12)" stroke="#38bdf8" strokeWidth="3" />
              {/* 2周目 Ring 1 (CCW) */}
              <rect x="42" y="42" width="156" height="156" rx="10" fill="rgba(244,114,182,0.12)" stroke="#f472b6" strokeWidth="3" />
              {/* 3周目 Ring 2 (CW) */}
              <rect x="72" y="72" width="96" height="96" rx="8" fill="rgba(56,189,248,0.16)" stroke="#38bdf8" strokeWidth="3" />
              {/* 中央2x2 Ring 3 (固定) */}
              <rect x="100" y="100" width="40" height="40" rx="6" fill="rgba(251,191,36,0.18)" stroke="#fbbf24" strokeWidth="2.5" strokeDasharray="5 4" />
              <text x="120" y="125" textAnchor="middle" fill="#fde68a" fontSize="11" fontWeight="700">固定</text>

              {/* 矢印ラベル */}
              <text x="120" y="32" textAnchor="middle" fill="#7dd3fc" fontSize="13" fontWeight="700">↻ 時計回り 90°</text>
              <text x="120" y="62" textAnchor="middle" fill="#f9a8d4" fontSize="12" fontWeight="700">↺ 反時計回り 90°</text>
              <text x="120" y="92" textAnchor="middle" fill="#7dd3fc" fontSize="11" fontWeight="700">↻ 90°</text>
            </svg>
          </div>

          <ol className="howto-steps">
            <li>
              <strong>駒を置いてひっくり返す</strong>
              <p>通常のリバーシと同じように、相手の駒を自分の駒で挟めるマスへ置きます。</p>
            </li>
            <li>
              <strong>直後に盤面の3つの枠が90°回転！</strong>
              <p>
                駒が裏返った直後、次の手番へ移る前に盤面が回転します。
                <br />
                ・外周枠（1・8行 / A・H列）：<span className="text-cw">時計回り 90°</span>
                <br />
                ・2周目（2・7行 / B・G列）：<span className="text-ccw">反時計回り 90°</span>
                <br />
                ・3周目（3・6行 / C・F列）：<span className="text-cw">時計回り 90°</span>
                <br />
                ・中央2×2（D4〜E5）：<span className="text-fixed">固定（回転しない）</span>
              </p>
            </li>
            <li>
              <strong>選べる3つの回転モード</strong>
              <p>
                ・<strong>全枠回転</strong>：毎手、外周→2周目→3周目が順番に90°回転します。
                <br />
                ・<strong>1枠選択</strong>：駒を裏返した直後に、外周・2周目・3周目から回したい1枠を自分で選んで90°回転させます。
                <br />
                ・<strong>枠+方向選択</strong>：毎手、外周・2周目・3周目から回したい1枠と回転方向（時計回り ↻ / 反時計回り ↺）をその場で自由に選べます（中央2×2は常に固定）。
              </p>
            </li>
            <li>
              <strong>回転後のルールとパス</strong>
              <p>
                回転によって新たに挟まれた駒は<strong>裏返りません</strong>（配置移動のみ）。
                また、打てるマスがなく<strong>パスになった場合は盤面は回転せず</strong>相手の手番へ移ります。
              </p>
            </li>
          </ol>

          <div className="howto-tip">
            <strong>戦略ヒント：</strong> 四隅（A1・H1・H8・A8）は外周が90°回転しても常に別の四隅へ移動するため、強力な拠点として維持できます。
          </div>
        </div>

        <div className="modal-footer">
          <button type="button" className="btn btn--primary" onClick={onClose}>
            閉じる
          </button>
        </div>
      </div>
    </div>
  );
}
