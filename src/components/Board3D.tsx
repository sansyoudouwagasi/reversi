import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import {
  BOARD_SIZE,
  COLUMN_LABELS,
  RING_INDICES,
  ROW_LABELS,
  getRingIndex,
  type Board,
  type DiscColor,
  type Position,
  type RingIndex,
  type RotationDirection,
  type RotationRuleConfig,
  type SelectableRingIndex,
  type SelectableRotationDirection,
} from '../game';

export type CameraPreset = 'angled' | 'low' | 'top';

const CAMERA_PRESETS: Record<
  CameraPreset,
  { label: string; pos: [number, number, number]; target: [number, number, number] }
> = {
  angled: { label: '斜め3D', pos: [0, 13.0, 10.2], target: [0, -0.1, 0.2] },
  low: { label: '低い斜め', pos: [0, 9.4, 14.4], target: [0, -0.05, 0.25] },
  top: { label: '真上', pos: [0, 15.8, 0.9], target: [0, 0, 0] },
};

/**
 * コンテナのアスペクト比が縦長(aspect < 1)のとき、水平視野が狭くなって左右が切れないよう
 * カメラ距離を自動補正した目標座標を返す。
 */
function getFittedCameraPos(
  preset: CameraPreset,
  aspect: number,
): THREE.Vector3 {
  const spec = CAMERA_PRESETS[preset];
  const target = new THREE.Vector3(...spec.target);
  const basePos = new THREE.Vector3(...spec.pos);
  const offset = basePos.sub(target);
  const scale = aspect < 1 ? 1 / Math.max(aspect, 0.65) : 1;
  return target.clone().add(offset.multiplyScalar(scale));
}

const RING_BASE_COLORS: Record<RingIndex, number> = {
  0: 0x155d44,
  1: 0x1a6e51,
  2: 0x20805e,
  3: 0x124f3a,
};

const RING_EDGE_COLORS: Record<RingIndex, number> = {
  0: 0x38bdf8,
  1: 0xf472b6,
  2: 0x38bdf8,
  3: 0xfbbf24,
};

const DISC_REST_Y = 0.145; // タイル上面(0.07) + 駒半厚(0.074)

interface Board3DProps {
  board: Board;
  validMoves: Position[];
  lastPlaced: Position | null;
  lastFlipped: Position[];
  rotationRule: RotationRuleConfig;
  activeRingDirections: Record<RingIndex, RotationDirection>;
  rotateTiming: { singleMs: number; staggerMs: number };
  isFlipping: boolean;
  isRotationAnimating: boolean;
  isSelectingRing: boolean;
  highlightedRing: SelectableRingIndex | null;
  highlightedDirection: SelectableRotationDirection | null;
  showGuides: boolean;
  onCellClick: (row: number, col: number) => void;
  onSelectRing: (ring: SelectableRingIndex) => void;
  onHoverRing: (ring: SelectableRingIndex | null) => void;
}

interface DiscSlot {
  wrapper: THREE.Group;
  model: THREE.Object3D;
  color: DiscColor | null;
  row: number;
  col: number;
  ring: RingIndex;
}

interface FlipAnimState {
  startTime: number;
  durationMs: number;
  placedKey: string | null;
  flippedKeys: Set<string>;
}

interface RotateAnimState {
  startTime: number;
  singleMs: number;
  staggerMs: number;
  targetRadians: Record<RingIndex, number>;
}

function cellKey(row: number, col: number): string {
  return `${row},${col}`;
}

function easeOutCubic(t: number): number {
  return 1 - (1 - t) ** 3;
}

function easeInOutQuad(t: number): number {
  return t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
}

/**
 * 座標ラベル（A〜H / 1〜8）をシャープな CanvasTexture として生成する
 */
function createLabelPlane(text: string): THREE.Mesh {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 128, 128);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '700 72px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 64, 68);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.42), mat);
  mesh.rotation.x = -Math.PI / 2;
  return mesh;
}

/**
 * 回転ガイド用の矢印テクスチャ（右向き基準）を生成する
 */
function createArrowTexture(colorHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 256, 96);
    ctx.strokeStyle = colorHex;
    ctx.fillStyle = colorHex;
    ctx.lineWidth = 18;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    ctx.beginPath();
    ctx.moveTo(28, 48);
    ctx.lineTo(192, 48);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(234, 48);
    ctx.lineTo(176, 18);
    ctx.lineTo(176, 78);
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * GLB 読み込み前のフォールバック用マット2層リバーシ駒メッシュを生成する
 */
function createFallbackDisc(): THREE.Group {
  const group = new THREE.Group();
  const topGeo = new THREE.CylinderGeometry(0.395, 0.4, 0.072, 48);
  const botGeo = new THREE.CylinderGeometry(0.4, 0.395, 0.072, 48);
  const blackMat = new THREE.MeshStandardMaterial({
    color: 0x1c2028,
    roughness: 0.78,
    metalness: 0.0,
  });
  const whiteMat = new THREE.MeshStandardMaterial({
    color: 0xeceae2,
    roughness: 0.75,
    metalness: 0.0,
  });
  const topMesh = new THREE.Mesh(topGeo, blackMat);
  topMesh.position.y = 0.036;
  topMesh.castShadow = true;
  topMesh.receiveShadow = true;

  const botMesh = new THREE.Mesh(botGeo, whiteMat);
  botMesh.position.y = -0.036;
  botMesh.castShadow = true;
  botMesh.receiveShadow = true;

  group.add(topMesh, botMesh);
  return group;
}

export function Board3D({
  board,
  validMoves,
  lastPlaced,
  lastFlipped,
  rotationRule,
  activeRingDirections,
  rotateTiming,
  isFlipping,
  isRotationAnimating,
  isSelectingRing,
  highlightedRing,
  highlightedDirection,
  showGuides,
  onCellClick,
  onSelectRing,
  onHoverRing,
}: Board3DProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('angled');
  const cameraPresetRef = useRef<CameraPreset>('angled');
  cameraPresetRef.current = cameraPreset;

  // 最新 props をイベントハンドラやアニメループから安全に参照するための ref
  const propsRef = useRef({
    board,
    validMoves,
    lastPlaced,
    lastFlipped,
    rotationRule,
    activeRingDirections,
    rotateTiming,
    isFlipping,
    isRotationAnimating,
    isSelectingRing,
    highlightedRing,
    highlightedDirection,
    showGuides,
    onCellClick,
    onSelectRing,
    onHoverRing,
  });
  propsRef.current = {
    board,
    validMoves,
    lastPlaced,
    lastFlipped,
    rotationRule,
    activeRingDirections,
    rotateTiming,
    isFlipping,
    isRotationAnimating,
    isSelectingRing,
    highlightedRing,
    highlightedDirection,
    showGuides,
    onCellClick,
    onSelectRing,
    onHoverRing,
  };

  // Three.js の内部オブジェクト参照
  const sceneObjectsRef = useRef<{
    ringGroups: Record<RingIndex, THREE.Group>;
    tileMeshes: THREE.Mesh[];
    tileMatByKey: Map<string, THREE.MeshStandardMaterial>;
    validMarkersByKey: Map<string, THREE.Mesh>;
    lastMoveFrame: THREE.Mesh;
    discSlots: Map<string, DiscSlot>;
    discTemplate: THREE.Object3D;
    guideGroup: THREE.Group;
    arrowTexCw: THREE.CanvasTexture;
    arrowTexCcw: THREE.CanvasTexture;
    camera: THREE.PerspectiveCamera;
    controls: OrbitControls;
    cameraGoal: {
      pos: THREE.Vector3;
      target: THREE.Vector3;
      active: boolean;
    };
    flipAnim: FlipAnimState | null;
    rotateAnim: RotateAnimState | null;
    hoveredCellKey: string | null;
    rebuildDiscVisuals: () => void;
    rebuildGuides: () => void;
  } | null>(null);

  // シーンの初期化（マウント時に1回だけ実行）
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const scene = new THREE.Scene();

    const width = container.clientWidth || 520;
    const height = container.clientHeight || 520;
    const initialAspect = width / height;

    const camera = new THREE.PerspectiveCamera(40, initialAspect, 0.1, 100);
    const initialPreset = CAMERA_PRESETS.angled;
    const fittedInitPos = getFittedCameraPos('angled', initialAspect);
    camera.position.copy(fittedInitPos);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(renderer.domElement);

    // OrbitControls: 左クリックは着手・選択に譲り、右ドラッグ／中ドラッグ／2本指で角度微調整
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...initialPreset.target);
    controls.enablePan = false;
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.minDistance = 9.0;
    controls.maxDistance = 26.0;
    controls.minPolarAngle = 0.06;
    controls.maxPolarAngle = Math.PI * 0.44;
    controls.mouseButtons = {
      LEFT: null as unknown as THREE.MOUSE,
      MIDDLE: THREE.MOUSE.DOLLY,
      RIGHT: THREE.MOUSE.ROTATE,
    };
    controls.update();

    const cameraGoal = {
      pos: fittedInitPos.clone(),
      target: new THREE.Vector3(...initialPreset.target),
      active: false,
    };

    // ユーザーが手動で右ドラッグし始めたらプリセット補間を解除
    const handleControlStart = () => {
      cameraGoal.active = false;
    };
    controls.addEventListener('start', handleControlStart);

    // マット質感の立体陰影を引き立てる3点スタジオライティング
    const hemiLight = new THREE.HemisphereLight(0xf8fafc, 0x103326, 0.85);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfffaf0, 1.55);
    keyLight.position.set(-4.8, 10.5, 5.4);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 26;
    keyLight.shadow.camera.left = -5.8;
    keyLight.shadow.camera.right = 5.8;
    keyLight.shadow.camera.top = 5.8;
    keyLight.shadow.camera.bottom = -5.8;
    keyLight.shadow.bias = -0.0004;
    keyLight.shadow.radius = 3;
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xdbeafe, 0.55);
    fillLight.position.set(6.5, 6.0, 2.5);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xe0f2fe, 0.65);
    rimLight.position.set(1.0, 5.2, -7.5);
    scene.add(rimLight);

    // 盤面の立体外枠台座
    const frameGroup = new THREE.Group();
    scene.add(frameGroup);

    const baseFrameGeo = new THREE.BoxGeometry(9.2, 0.42, 9.2);
    const baseFrameMat = new THREE.MeshStandardMaterial({
      color: 0x0b251c,
      roughness: 0.72,
      metalness: 0.08,
    });
    const baseFrame = new THREE.Mesh(baseFrameGeo, baseFrameMat);
    baseFrame.position.y = -0.22;
    baseFrame.receiveShadow = true;
    frameGroup.add(baseFrame);

    // 外枠上縁のアクセントベゼル（4本）
    const bezelMat = new THREE.MeshStandardMaterial({
      color: 0x1a4636,
      roughness: 0.62,
      metalness: 0.12,
    });
    const bezelLong = new THREE.BoxGeometry(9.24, 0.14, 0.56);
    const bezelSide = new THREE.BoxGeometry(0.56, 0.14, 8.12);
    for (const zPos of [-4.34, 4.34]) {
      const bar = new THREE.Mesh(bezelLong, bezelMat);
      bar.position.set(0, 0.03, zPos);
      bar.receiveShadow = true;
      frameGroup.add(bar);
    }
    for (const xPos of [-4.34, 4.34]) {
      const bar = new THREE.Mesh(bezelSide, bezelMat);
      bar.position.set(xPos, 0.03, 0);
      bar.receiveShadow = true;
      frameGroup.add(bar);
    }

    // 座標ラベル A〜H（奥辺）と 1〜8（左辺）
    for (let i = 0; i < BOARD_SIZE; i += 1) {
      const colLabel = createLabelPlane(COLUMN_LABELS[i]);
      colLabel.position.set(i - 3.5, 0.105, -4.34);
      frameGroup.add(colLabel);

      const rowLabel = createLabelPlane(ROW_LABELS[i]);
      rowLabel.position.set(-4.34, 0.105, i - 3.5);
      frameGroup.add(rowLabel);
    }

    // 4つの同心リンググループ
    const ringGroups: Record<RingIndex, THREE.Group> = {
      0: new THREE.Group(),
      1: new THREE.Group(),
      2: new THREE.Group(),
      3: new THREE.Group(),
    };
    for (const ring of RING_INDICES) {
      scene.add(ringGroups[ring]);
    }

    const tileGeo = new THREE.BoxGeometry(0.952, 0.14, 0.952);
    const validMarkerGeo = new THREE.RingGeometry(0.14, 0.24, 32);
    const validMarkerMat = new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      transparent: true,
      opacity: 0.82,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    const tileMeshes: THREE.Mesh[] = [];
    const tileMatByKey = new Map<string, THREE.MeshStandardMaterial>();
    const validMarkersByKey = new Map<string, THREE.Mesh>();
    const discSlots = new Map<string, DiscSlot>();
    let discTemplate: THREE.Object3D = createFallbackDisc();

    // 64マスの立体タイルと合法手マーカーを所属リンググループへ配置
    for (let row = 0; row < BOARD_SIZE; row += 1) {
      for (let col = 0; col < BOARD_SIZE; col += 1) {
        const ring = getRingIndex(row, col);
        const key = cellKey(row, col);
        const x = col - 3.5;
        const z = row - 3.5;

        const tileMat = new THREE.MeshStandardMaterial({
          color: RING_BASE_COLORS[ring],
          roughness: 0.86,
          metalness: 0.02,
          emissive: new THREE.Color(0x000000),
          emissiveIntensity: 0,
        });
        const tile = new THREE.Mesh(tileGeo, tileMat);
        tile.position.set(x, 0, z);
        tile.receiveShadow = true;
        tile.userData = { row, col, ring };
        ringGroups[ring].add(tile);
        tileMeshes.push(tile);
        tileMatByKey.set(key, tileMat);

        // 合法手マーカー（タイルのすぐ上）
        const marker = new THREE.Mesh(validMarkerGeo, validMarkerMat);
        marker.rotation.x = -Math.PI / 2;
        marker.position.set(x, 0.076, z);
        marker.visible = false;
        ringGroups[ring].add(marker);
        validMarkersByKey.set(key, marker);
      }
    }

    // 各リング外周の細い立体枠ライン（どの枠が一体で回るかを直感的に視認できるように）
    for (const ring of RING_INDICES) {
      const halfSpan = 4.0 - ring;
      const borderMat = new THREE.MeshBasicMaterial({
        color: RING_EDGE_COLORS[ring],
        transparent: true,
        opacity: ring === 3 ? 0.55 : 0.42,
      });
      const thickness = 0.032;
      const length = halfSpan * 2;
      const hBarGeo = new THREE.BoxGeometry(length, 0.012, thickness);
      const vBarGeo = new THREE.BoxGeometry(thickness, 0.012, length);
      for (const s of [-1, 1]) {
        const hBar = new THREE.Mesh(hBarGeo, borderMat);
        hBar.position.set(0, 0.072, s * (halfSpan - thickness * 0.5));
        ringGroups[ring].add(hBar);

        const vBar = new THREE.Mesh(vBarGeo, borderMat);
        vBar.position.set(s * (halfSpan - thickness * 0.5), 0.072, 0);
        ringGroups[ring].add(vBar);
      }
    }

    // 直前の着手セルを示すゴールド枠（タイル内縁にぴったり収まるサイズ）
    const lastMoveShape = new THREE.RingGeometry(0.56, 0.64, 4);
    const lastMoveMat = new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const lastMoveFrame = new THREE.Mesh(lastMoveShape, lastMoveMat);
    lastMoveFrame.rotation.x = -Math.PI / 2;
    lastMoveFrame.rotation.z = Math.PI / 4;
    lastMoveFrame.visible = false;
    scene.add(lastMoveFrame);

    // 回転方向ガイド矢印グループ
    const guideGroup = new THREE.Group();
    guideGroup.position.y = 0.165;
    scene.add(guideGroup);
    const arrowTexCw = createArrowTexture('#38bdf8');
    const arrowTexCcw = createArrowTexture('#f472b6');

    const rebuildDiscVisuals = () => {
      const current = propsRef.current;

      // 不要になった駒を削除し、新規・既存駒を同期
      for (let row = 0; row < BOARD_SIZE; row += 1) {
        for (let col = 0; col < BOARD_SIZE; col += 1) {
          const key = cellKey(row, col);
          const color = current.board[row][col];
          const ring = getRingIndex(row, col);
          const existing = discSlots.get(key);

          if (!color) {
            if (existing) {
              ringGroups[existing.ring].remove(existing.wrapper);
              discSlots.delete(key);
            }
            continue;
          }

          if (!existing) {
            const wrapper = new THREE.Group();
            wrapper.position.set(col - 3.5, DISC_REST_Y, row - 3.5);
            const model = discTemplate.clone(true);
            model.rotation.x = color === 'black' ? 0 : Math.PI;
            wrapper.add(model);
            ringGroups[ring].add(wrapper);
            discSlots.set(key, { wrapper, model, color, row, col, ring });
          } else {
            existing.color = color;
            existing.wrapper.position.set(col - 3.5, DISC_REST_Y, row - 3.5);
            // フリップアニメ対象外なら即座に正しい面へセット
            const isCurrentlyFlipped =
              current.isFlipping &&
              current.lastFlipped.some((p) => p.row === row && p.col === col);
            if (!isCurrentlyFlipped) {
              existing.model.rotation.x = color === 'black' ? 0 : Math.PI;
            }
          }
        }
      }
    };

    const rebuildGuides = () => {
      while (guideGroup.children.length > 0) {
        const child = guideGroup.children[0];
        guideGroup.remove(child);
        if (child instanceof THREE.Mesh) {
          child.geometry.dispose();
          if (child.material instanceof THREE.Material) {
            child.material.dispose();
          }
        }
      }

      const current = propsRef.current;
      if (!current.showGuides) return;

      const dirs = { ...current.rotationRule.ringDirections };
      if (current.highlightedRing !== null && current.highlightedDirection !== null) {
        dirs[current.highlightedRing] = current.highlightedDirection;
      }

      const arrowGeo = new THREE.PlaneGeometry(1.15, 0.42);
      for (const ring of [0, 1, 2] as const) {
        const dir = dirs[ring];
        if (dir === 'none') continue;
        const offset = 3.5 - ring;
        const isEmphasized =
          current.highlightedRing !== null && current.highlightedRing === ring;
        const isDimmed =
          current.highlightedRing !== null && current.highlightedRing !== ring;
        const opacity = isEmphasized ? 0.96 : isDimmed ? 0.18 : 0.72;

        const mat = new THREE.MeshBasicMaterial({
          map: dir === 'cw' ? arrowTexCw : arrowTexCcw,
          transparent: true,
          opacity,
          depthWrite: false,
        });

        // 4辺の中央に配置 (PlaneGeometry の +X が右向き)
        const specs: [number, number, number][] =
          dir === 'cw'
            ? [
                [0, -offset, 0], // 奥辺: 右向き (+X)
                [offset, 0, -Math.PI / 2], // 右辺: 手前向き (+Z)
                [0, offset, Math.PI], // 手前辺: 左向き (-X)
                [-offset, 0, Math.PI / 2], // 左辺: 奥向き (-Z)
              ]
            : [
                [0, -offset, Math.PI], // 奥辺: 左向き (-X)
                [-offset, 0, -Math.PI / 2], // 左辺: 手前向き (+Z)
                [0, offset, 0], // 手前辺: 右向き (+X)
                [offset, 0, Math.PI / 2], // 右辺: 奥向き (-Z)
              ];

        for (const [ax, az, rotZ] of specs) {
          const mesh = new THREE.Mesh(arrowGeo.clone(), mat.clone());
          mesh.rotation.x = -Math.PI / 2;
          mesh.rotation.z = rotZ;
          mesh.position.set(ax, 0, az);
          guideGroup.add(mesh);
        }
      }
      arrowGeo.dispose();
    };

    // Blender 書き出し .glb モデルの読み込み
    const loader = new GLTFLoader();
    loader.load(
      '/assets/models/reversi_disc.glb',
      (gltf) => {
        const root = gltf.scene;
        root.traverse((obj) => {
          if (obj instanceof THREE.Mesh) {
            obj.castShadow = true;
            obj.receiveShadow = true;
          }
        });
        discTemplate = root;
        if (sceneObjectsRef.current) {
          sceneObjectsRef.current.discTemplate = root;
        }
        // すでに配置されているフォールバック駒を本物の Blender GLB モデルへ差し替え
        for (const slot of discSlots.values()) {
          const rotX = slot.model.rotation.x;
          slot.wrapper.remove(slot.model);
          const freshModel = root.clone(true);
          freshModel.rotation.x = rotX;
          slot.wrapper.add(freshModel);
          slot.model = freshModel;
        }
      },
      undefined,
      () => {
        // ロード失敗時はフォールバック駒をそのまま利用
      },
    );

    sceneObjectsRef.current = {
      ringGroups,
      tileMeshes,
      tileMatByKey,
      validMarkersByKey,
      lastMoveFrame,
      discSlots,
      discTemplate,
      guideGroup,
      arrowTexCw,
      arrowTexCcw,
      camera,
      controls,
      cameraGoal,
      flipAnim: null,
      rotateAnim: null,
      hoveredCellKey: null,
      rebuildDiscVisuals,
      rebuildGuides,
    };

    // 初期盤面を即時反映
    rebuildDiscVisuals();
    rebuildGuides();

    // Raycaster による64マス直接クリック＆ホバー検知
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();

    const pickTile = (clientX: number, clientY: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(tileMeshes, false);
      if (hits.length === 0) return null;
      return hits[0].object.userData as { row: number; col: number; ring: RingIndex };
    };

    const handlePointerMove = (e: PointerEvent) => {
      const hit = pickTile(e.clientX, e.clientY);
      const state = sceneObjectsRef.current;
      const current = propsRef.current;
      if (!state) return;

      if (!hit) {
        state.hoveredCellKey = null;
        if (current.isSelectingRing) {
          current.onHoverRing(null);
        }
        renderer.domElement.style.cursor = 'grab';
        return;
      }

      const key = cellKey(hit.row, hit.col);
      state.hoveredCellKey = key;

      if (current.isSelectingRing) {
        if (hit.ring !== 3) {
          current.onHoverRing(hit.ring as SelectableRingIndex);
          renderer.domElement.style.cursor = 'pointer';
        } else {
          current.onHoverRing(null);
          renderer.domElement.style.cursor = 'default';
        }
        return;
      }

      const isValid = current.validMoves.some((m) => m.row === hit.row && m.col === hit.col);
      renderer.domElement.style.cursor = isValid ? 'pointer' : 'grab';
    };

    const handlePointerLeave = () => {
      const state = sceneObjectsRef.current;
      if (state) state.hoveredCellKey = null;
      if (propsRef.current.isSelectingRing) {
        propsRef.current.onHoverRing(null);
      }
    };

    let pointerDownPos: { x: number; y: number } | null = null;
    const handlePointerDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const handlePointerUp = (e: PointerEvent) => {
      if (e.button !== 0 || !pointerDownPos) return;
      const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      pointerDownPos = null;
      if (dist > 8) return; // ドラッグと区別

      const hit = pickTile(e.clientX, e.clientY);
      if (!hit) return;

      const current = propsRef.current;
      if (current.isSelectingRing) {
        if (hit.ring !== 3) {
          current.onSelectRing(hit.ring as SelectableRingIndex);
        }
        return;
      }
      current.onCellClick(hit.row, hit.col);
    };

    renderer.domElement.addEventListener('pointermove', handlePointerMove);
    renderer.domElement.addEventListener('pointerleave', handlePointerLeave);
    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointerup', handlePointerUp);

    // ResizeObserver でレスポンシブ追従（アスペクト比変化時に盤面全体が収まるよう再フィット）
    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const w = Math.max(entry.contentRect.width, 1);
      const h = Math.max(entry.contentRect.height, 1);
      const nextAspect = w / h;
      camera.aspect = nextAspect;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);

      const fitted = getFittedCameraPos(cameraPresetRef.current, nextAspect);
      const spec = CAMERA_PRESETS[cameraPresetRef.current];
      camera.position.copy(fitted);
      controls.target.set(...spec.target);
      cameraGoal.pos.copy(fitted);
      cameraGoal.target.set(...spec.target);
      cameraGoal.active = false;
      controls.update();
    });
    resizeObserver.observe(container);

    // 60fps メインアニメーションループ
    let rafId = 0;
    const animate = (now: number) => {
      rafId = window.requestAnimationFrame(animate);
      const state = sceneObjectsRef.current;
      const current = propsRef.current;
      if (!state) return;

      // 1. カメラプリセットへのスムーズ補間
      if (state.cameraGoal.active) {
        camera.position.lerp(state.cameraGoal.pos, 0.12);
        controls.target.lerp(state.cameraGoal.target, 0.12);
        if (
          camera.position.distanceTo(state.cameraGoal.pos) < 0.015 &&
          controls.target.distanceTo(state.cameraGoal.target) < 0.015
        ) {
          camera.position.copy(state.cameraGoal.pos);
          controls.target.copy(state.cameraGoal.target);
          state.cameraGoal.active = false;
        }
      }
      controls.update();

      // 2. 合法手マーカーの呼吸アニメーション＆タイルホバー／リングハイライト
      const pulse = 0.92 + Math.sin(now * 0.0055) * 0.12;
      const validSet = new Set(current.validMoves.map((m) => cellKey(m.row, m.col)));

      for (let row = 0; row < BOARD_SIZE; row += 1) {
        for (let col = 0; col < BOARD_SIZE; col += 1) {
          const key = cellKey(row, col);
          const ring = getRingIndex(row, col);
          const marker = state.validMarkersByKey.get(key);
          const tileMat = state.tileMatByKey.get(key);

          const isValid = validSet.has(key);
          const isHoveredCell = state.hoveredCellKey === key;
          const isRingHighlighted =
            current.highlightedRing !== null && current.highlightedRing === ring;

          if (marker) {
            marker.visible = isValid;
            if (isValid) {
              const s = isHoveredCell ? 1.24 : pulse;
              marker.scale.set(s, s, 1);
            }
          }

          if (tileMat) {
            if (isRingHighlighted) {
              tileMat.emissive.setHex(
                current.highlightedDirection === 'ccw'
                  ? 0xf472b6
                  : current.highlightedDirection === 'cw'
                    ? 0x38bdf8
                    : RING_EDGE_COLORS[ring],
              );
              tileMat.emissiveIntensity = 0.34;
            } else if (isValid && isHoveredCell) {
              tileMat.emissive.setHex(0xfacc15);
              tileMat.emissiveIntensity = 0.28;
            } else {
              tileMat.emissive.setHex(0x000000);
              tileMat.emissiveIntensity = 0;
            }
          }
        }
      }

      // 選択ハイライト中のリングをほんの少し浮かせる立体演出
      for (const ring of RING_INDICES) {
        const targetY =
          current.highlightedRing !== null &&
          current.highlightedRing === ring &&
          !current.isRotationAnimating
            ? 0.055
            : 0;
        state.ringGroups[ring].position.y +=
          (targetY - state.ringGroups[ring].position.y) * 0.18;
      }

      // 3. 駒の配置ドロップ＆180°宙返りフリップアニメーション
      if (state.flipAnim) {
        const elapsed = now - state.flipAnim.startTime;
        const t = Math.min(elapsed / state.flipAnim.durationMs, 1);

        if (state.flipAnim.placedKey) {
          const slot = state.discSlots.get(state.flipAnim.placedKey);
          if (slot) {
            const dropEase = easeOutCubic(Math.min(t * 1.4, 1));
            slot.wrapper.position.y = DISC_REST_Y + (1 - dropEase) * 0.65;
          }
        }

        for (const flipKey of state.flipAnim.flippedKeys) {
          const slot = state.discSlots.get(flipKey);
          if (!slot || !slot.color) continue;
          const flipEase = easeInOutQuad(t);
          // 前の色から現在の色へ 180度宙返り (black=0, white=PI)
          const startRot = slot.color === 'black' ? Math.PI : 0;
          const endRot = slot.color === 'black' ? 0 : Math.PI;
          slot.model.rotation.x = startRot + (endRot - startRot) * flipEase;
          slot.wrapper.position.y = DISC_REST_Y + Math.sin(t * Math.PI) * 0.58;
        }

        if (t >= 1) {
          state.flipAnim = null;
        }
      }

      // 4. 大外から内側への時間差（スタガー）90°リング回転アニメーション
      if (state.rotateAnim) {
        const elapsed = now - state.rotateAnim.startTime;
        for (const ring of RING_INDICES) {
          const targetRad = state.rotateAnim.targetRadians[ring];
          if (targetRad === 0) {
            state.ringGroups[ring].rotation.y = 0;
            continue;
          }
          const delay = ring * state.rotateAnim.staggerMs;
          const localT = Math.max(0, Math.min((elapsed - delay) / state.rotateAnim.singleMs, 1));
          state.ringGroups[ring].rotation.y = targetRad * easeOutCubic(localT);
        }
      }

      // 5. 直前着手ハイライト枠（回転中は非表示にして回転確定後に新座標へ点灯）
      if (current.lastPlaced && !current.isRotationAnimating) {
        state.lastMoveFrame.visible = true;
        state.lastMoveFrame.position.set(
          current.lastPlaced.col - 3.5,
          0.078,
          current.lastPlaced.row - 3.5,
        );
      } else {
        state.lastMoveFrame.visible = false;
      }

      renderer.render(scene, camera);
    };

    rafId = window.requestAnimationFrame(animate);

    return () => {
      window.cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      controls.removeEventListener('start', handleControlStart);
      controls.dispose();
      renderer.domElement.removeEventListener('pointermove', handlePointerMove);
      renderer.domElement.removeEventListener('pointerleave', handlePointerLeave);
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointerup', handlePointerUp);
      arrowTexCw.dispose();
      arrowTexCcw.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      sceneObjectsRef.current = null;
    };
  }, []);

  // 盤面データ変化時に3D駒を同期
  useEffect(() => {
    const state = sceneObjectsRef.current;
    if (!state) return;
    state.rebuildDiscVisuals();
  }, [board]);

  // フリップ演出開始トリガー
  useEffect(() => {
    const state = sceneObjectsRef.current;
    if (!state) return;
    if (isFlipping) {
      state.flipAnim = {
        startTime: performance.now(),
        durationMs: Math.max(220, rotateTiming.singleMs * 0.68),
        placedKey: lastPlaced ? cellKey(lastPlaced.row, lastPlaced.col) : null,
        flippedKeys: new Set(lastFlipped.map((p) => cellKey(p.row, p.col))),
      };
    } else {
      state.flipAnim = null;
      // 全ての駒の高さを確実に静止位置へ揃える
      for (const slot of state.discSlots.values()) {
        slot.wrapper.position.y = DISC_REST_Y;
        if (slot.color) {
          slot.model.rotation.x = slot.color === 'black' ? 0 : Math.PI;
        }
      }
    }
  }, [isFlipping, lastFlipped, lastPlaced, rotateTiming.singleMs]);

  // 90°リング回転アニメーション開始＆完了リセット
  useEffect(() => {
    const state = sceneObjectsRef.current;
    if (!state) return;

    if (isRotationAnimating) {
      // Three.js +Y 軸回転: 時計回り(CW) = -PI/2, 反時計回り(CCW) = +PI/2
      const quarterRad = (Math.PI / 2) * rotationRule.quarterTurns;
      const targetRadians: Record<RingIndex, number> = { 0: 0, 1: 0, 2: 0, 3: 0 };
      for (const ring of RING_INDICES) {
        const dir = activeRingDirections[ring];
        targetRadians[ring] = dir === 'cw' ? -quarterRad : dir === 'ccw' ? quarterRad : 0;
      }
      state.rotateAnim = {
        startTime: performance.now(),
        singleMs: rotateTiming.singleMs,
        staggerMs: rotateTiming.staggerMs,
        targetRadians,
      };
    } else {
      state.rotateAnim = null;
      for (const ring of RING_INDICES) {
        state.ringGroups[ring].rotation.y = 0;
      }
      state.rebuildDiscVisuals();
    }
  }, [
    activeRingDirections,
    isRotationAnimating,
    rotateTiming.singleMs,
    rotateTiming.staggerMs,
    rotationRule.quarterTurns,
  ]);

  // ガイド矢印の再構築
  useEffect(() => {
    sceneObjectsRef.current?.rebuildGuides();
  }, [highlightedDirection, highlightedRing, rotationRule.ringDirections, showGuides]);

  const handleSelectPreset = (preset: CameraPreset) => {
    setCameraPreset(preset);
    const state = sceneObjectsRef.current;
    if (!state) return;
    const spec = CAMERA_PRESETS[preset];
    const fitted = getFittedCameraPos(preset, state.camera.aspect);
    state.cameraGoal.pos.copy(fitted);
    state.cameraGoal.target.set(...spec.target);
    state.cameraGoal.active = true;
  };

  return (
    <div className="board-3d-frame">
      <div className="board-3d-toolbar">
        <span className="board-3d-hint">右ドラッグで角度調整可</span>
        <div className="board-3d-camera-pills" role="group" aria-label="カメラ視点">
          {(['angled', 'low', 'top'] as const).map((preset) => (
            <button
              key={preset}
              type="button"
              className={`board-3d-cam-btn ${cameraPreset === preset ? 'board-3d-cam-btn--active' : ''}`}
              onClick={() => handleSelectPreset(preset)}
            >
              {CAMERA_PRESETS[preset].label}
            </button>
          ))}
        </div>
      </div>

      <div
        ref={containerRef}
        className={`board-3d-canvas-wrap ${isSelectingRing ? 'board-3d-canvas-wrap--selecting' : ''}`}
        role="application"
        aria-label="回るリバーシ 3D盤面"
      />
    </div>
  );
}
