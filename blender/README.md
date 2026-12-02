# Blender 3D 駒アセット制作ガイド（回るリバーシ）

このフォルダには、ゲームの 3D 駒を Blender で制作・書き出しするためのファイルが入っています。

## リアルタイム 3D 表示（`.glb`）ファイル
- `export_reversi_disc.py`: 平たい本物風マット質感の 2 層リバーシ駒を生成し、`public/assets/models/reversi_disc.glb` へ書き出すスクリプト
- `reversi_disc_3d.blend`: 上記駒の `.blend` ソースファイル（編集・差し替えベース）
- `preview_disc_3d.png`: 斜め俯瞰の確認用レンダリング画像

### 将来、キャラクターデザインの 3D 駒（`.glb`）へ差し替える手順
1. Blender で `blender/reversi_disc_3d.blend` を開きます（または新規作成）。
2. モデルを以下の基準で配置します：
   - **サイズ目安**: 直径 `0.80`（X/Y `-0.40 〜 +0.40`）、厚み中心 `Z = 0`
   - **面と向き**: `+Z` 側が黒面（表）、`-Z` 側が白面（裏）
3. `ファイル > エクスポート > glTF 2.0 (.glb/.gltf)` で `Y Up` を有効にして `public/assets/models/reversi_disc.glb` を上書き書き出しすると、ブラウザのリアルタイム 3D 盤面へ即座に反映されます。

## 2D 表示向け画像アセット（任意）
- `render_discs.py` / `discs_studio.blend`: 2D 盤面モード用の透過 PNG 駒（`public/assets/discs/toy-3d/`）のスタジオファイル
