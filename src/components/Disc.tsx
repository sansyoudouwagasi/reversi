import type { DiscColor } from '../game';

interface DiscProps {
  color: DiscColor;
  isPlaced?: boolean;
  isFlipped?: boolean;
}

/**
 * 駒のビジュアルコンポーネント。
 * 将来的な駒デザイン差し替え時はこのコンポーネントとテーマ変数を中心に更新する。
 */
export function Disc({ color, isPlaced = false, isFlipped = false }: DiscProps) {
  const classNames = [
    'disc',
    `disc--${color}`,
    isPlaced ? 'disc--placed' : '',
    isFlipped ? 'disc--flipped' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return <span className={classNames} aria-hidden="true" />;
}
