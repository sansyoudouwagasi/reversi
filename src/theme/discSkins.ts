import type { DiscColor } from '../game';

export type DiscSkinId = 'toy-3d' | 'classic-css';

/**
 * 駒のビジュアルスキン定義。
 * 将来 Blender で作成したキャラクター駒を追加する場合は、
 * public/assets/discs/<id>/black.png & white.png を配置し、ここにエントリを追加するだけで
 * 盤面・オープニング画面・勝利演出・設定画面のすべてに反映される。
 */
export interface DiscSkin {
  id: DiscSkinId;
  name: string;
  shortName: string;
  description: string;
  kind: 'image' | 'css';
  images?: Record<DiscColor, string>;
  /**
   * true にするとリング90°回転中も駒自身を逆回転させて常に正立（頭が上・照明方向一定）を保つ。
   * 立体駒やキャラクターデザインの駒に適している。
   */
  keepUpright: boolean;
  sizePercent: string;
}

export const DISC_SKINS: readonly DiscSkin[] = [
  {
    id: 'toy-3d',
    name: 'ぷっくり3D（Blender）',
    shortName: '3D駒',
    description: 'Blenderでレンダリングした丸みのある立体トイ風デザイン',
    kind: 'image',
    images: {
      black: '/assets/discs/toy-3d/black.png',
      white: '/assets/discs/toy-3d/white.png',
    },
    keepUpright: true,
    sizePercent: '88%',
  },
  {
    id: 'classic-css',
    name: 'シンプル2D',
    shortName: '2D駒',
    description: '軽量なフラットグラデーションデザイン',
    kind: 'css',
    keepUpright: false,
    sizePercent: '78%',
  },
] as const;

export const DEFAULT_DISC_SKIN_ID: DiscSkinId = 'classic-css';

export function getDiscSkin(id: DiscSkinId): DiscSkin {
  return DISC_SKINS.find((skin) => skin.id === id) ?? DISC_SKINS[0];
}
