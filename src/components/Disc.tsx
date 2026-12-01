import type { CSSProperties } from 'react';
import type { DiscColor } from '../game';
import type { DiscSkin } from '../theme/discSkins';

interface DiscProps {
  color: DiscColor;
  skin: DiscSkin;
  isPlaced?: boolean;
  isFlipped?: boolean;
  /** 親リングの回転角（度）。skin.keepUpright が true のとき逆回転して正立を維持する */
  parentRingAngleDeg?: number;
  isParentRingAnimating?: boolean;
  ringIndex?: number;
}

/**
 * 駒のビジュアルコンポーネント。
 * - 画像スキン（Blender レンダリング駒や将来のキャラクター駒）と CSS スキンの両方を描画
 * - keepUpright が有効な場合、リング回転中も駒が常に上向き（照明方向・キャラの向き一定）を保つ
 */
export function Disc({
  color,
  skin,
  isPlaced = false,
  isFlipped = false,
  parentRingAngleDeg = 0,
  isParentRingAnimating = false,
  ringIndex = 0,
}: DiscProps) {
  const counterAngle = skin.keepUpright ? -parentRingAngleDeg : 0;

  const wrapperClass = [
    'disc-upright-wrap',
    isParentRingAnimating && skin.keepUpright ? 'disc-upright-wrap--animating' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const wrapperStyle = {
    width: skin.sizePercent,
    height: skin.sizePercent,
    transform: `rotate(${counterAngle}deg)`,
    '--ring-index': ringIndex,
  } as CSSProperties;

  if (skin.kind === 'image' && skin.images) {
    const imgClass = [
      'disc-image',
      isPlaced ? 'disc--placed' : '',
      isFlipped ? 'disc--flipped' : '',
    ]
      .filter(Boolean)
      .join(' ');

    return (
      <span className={wrapperClass} style={wrapperStyle} aria-hidden="true">
        <img
          src={skin.images[color]}
          alt=""
          className={imgClass}
          draggable={false}
        />
      </span>
    );
  }

  const classNames = [
    'disc',
    `disc--${color}`,
    isPlaced ? 'disc--placed' : '',
    isFlipped ? 'disc--flipped' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <span className={wrapperClass} style={wrapperStyle} aria-hidden="true">
      <span className={classNames} />
    </span>
  );
}
