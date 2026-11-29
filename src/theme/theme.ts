import type { RingIndex } from '../game';

/**
 * 将来的な盤面・駒ビジュアルのカスタマイズに備えたテーマ定義型
 */
export interface BoardTheme {
  id: string;
  name: string;
  discLabels: {
    black: string;
    white: string;
  };
  cssVars: Record<string, string>;
}

export const DEFAULT_THEME: BoardTheme = {
  id: 'emerald-rings',
  name: 'クラシック・リング',
  discLabels: {
    black: '黒',
    white: '白',
  },
  cssVars: {
    '--bg-app': '#0f172a',
    '--bg-panel': '#1e293b',
    '--bg-panel-subtle': '#273549',
    '--border-panel': '#334155',
    '--text-primary': '#f8fafc',
    '--text-secondary': '#94a3b8',
    '--accent-primary': '#38bdf8',
    '--accent-cw': '#38bdf8',
    '--accent-ccw': '#f472b6',
    '--accent-fixed': '#fbbf24',

    '--board-frame-bg': '#0b2219',
    '--board-frame-border': '#1e4637',
    '--board-grid-line': 'rgba(15, 23, 42, 0.42)',

    // リングごとにわずかに明度差を付け、回転の枠を直感的に視認できるようにする
    '--ring-0-bg': '#156247',
    '--ring-1-bg': '#197354',
    '--ring-2-bg': '#1d8461',
    '--ring-3-bg': '#145840',

    '--ring-0-border': 'rgba(56, 189, 248, 0.55)',
    '--ring-1-border': 'rgba(244, 114, 182, 0.55)',
    '--ring-2-border': 'rgba(56, 189, 248, 0.55)',
    '--ring-3-border': 'rgba(251, 191, 36, 0.65)',

    '--disc-black-top': '#334155',
    '--disc-black-bottom': '#090d16',
    '--disc-black-rim': '#475569',

    '--disc-white-top': '#ffffff',
    '--disc-white-bottom': '#cbd5e1',
    '--disc-white-rim': '#94a3b8',

    '--valid-move-dot': 'rgba(250, 204, 21, 0.72)',
    '--valid-move-hover': 'rgba(250, 204, 21, 0.22)',
    '--last-move-ring': '#fbbf24',
  },
};

export const RING_NAMES: Record<RingIndex, string> = {
  0: '外周枠 (1・8行 / A・H列)',
  1: '2周目 (2・7行 / B・G列)',
  2: '3周目 (3・6行 / C・F列)',
  3: '中央2×2 (D4〜E5)',
};
