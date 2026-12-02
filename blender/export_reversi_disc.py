r"""
回るリバーシ用 リアルタイム3D表示向け 本物風マット質感リバーシ駒 (.glb) 生成スクリプト
(Blender 4.x / 5.x 対応)

実行例:
  "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" --background --python blender/export_reversi_disc.py

出力:
  - public/assets/models/reversi_disc.glb (Three.js用 リアルタイム3Dモデル / Y-up: 上面=黒, 下面=白)
  - blender/reversi_disc_3d.blend (後から編集・キャラクター差し替えに使える .blend)
  - blender/preview_disc_3d.png (斜め俯瞰の確認用プレビュー画像)
"""

import math
import os
import bpy
import bmesh
from mathutils import Vector

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT_ROOT = os.path.dirname(SCRIPT_DIR)
MODEL_DIR = os.path.join(PROJECT_ROOT, "public", "assets", "models")
GLB_OUT = os.path.join(MODEL_DIR, "reversi_disc.glb")
BLEND_OUT = os.path.join(SCRIPT_DIR, "reversi_disc_3d.blend")
PREVIEW_OUT = os.path.join(SCRIPT_DIR, "preview_disc_3d.png")

os.makedirs(MODEL_DIR, exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def set_input(bsdf, names, value):
    for n in names:
        if n in bsdf.inputs:
            bsdf.inputs[n].default_value = value
            return


def make_matte_material(name, base_color, roughness=0.76, specular=0.26):
    mat = bpy.data.materials.new(name=name)
    if mat.node_tree is None:
        mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    if bsdf:
        set_input(bsdf, ["Base Color"], (*base_color, 1.0))
        set_input(bsdf, ["Roughness"], roughness)
        set_input(bsdf, ["Metallic"], 0.0)
        set_input(bsdf, ["Coat Weight", "Clearcoat"], 0.0)
        set_input(bsdf, ["Specular IOR Level", "Specular"], specular)
    return mat


def create_authentic_reversi_disc(collection):
    """
    本物のリバーシ駒に近い平たい2層円盤を生成する。
    - 直径: 0.80 (半径 0.40)
    - 全高: 0.148 (z = -0.074 〜 +0.074, 中心原点 Z=0 で反転軸がちょうど中央になる)
    - 上半分 (z >= 0): マットブラック
    - 下半分 (z <  0): マットホワイト
    - 特徴: 端の小さな面取り + 上下面のごく浅い本物らしい皿状の凹み + 中央張り合わせの微細シーム
    """
    mat_black = make_matte_material("MatteBlack", (0.015, 0.017, 0.022), roughness=0.78, specular=0.22)
    mat_white = make_matte_material("MatteWhite", (0.91, 0.90, 0.87), roughness=0.75, specular=0.20)

    mesh = bpy.data.meshes.new("ReversiDiscMesh")
    obj = bpy.data.objects.new("ReversiDisc", mesh)
    collection.objects.link(obj)
    obj.data.materials.append(mat_black)  # slot 0: 上面 (黒)
    obj.data.materials.append(mat_white)  # slot 1: 下面 (白)

    # 上半分プロファイル (r, z >= 0): 中央から外周リムへ
    upper = [
        (0.000, 0.064),  # 中央の浅いくぼみ底
        (0.180, 0.065),
        (0.285, 0.068),
        (0.325, 0.074),  # 外周リム上端
        (0.365, 0.074),  # 平らなリム肩
        (0.388, 0.068),  # 小さな面取り
        (0.398, 0.056),  # 側面開始
        (0.400, 0.030),  # ストレート側面
        (0.399, 0.005),  # 中央張り合わせシーム上
        (0.393, 0.000),  # 微細な張り合わせ溝 (Z=0)
    ]

    # 下半分は上下対称（Z反転、下端中心まで）
    lower = [(r, -z) for (r, z) in reversed(upper[:-1])]
    profile = lower + upper  # 下端中心 -> 側面 -> 上端中心

    bm = bmesh.new()
    verts = [bm.verts.new((r, 0.0, z)) for (r, z) in profile]
    edges = [bm.edges.new((verts[i], verts[i + 1])) for i in range(len(verts) - 1)]

    bmesh.ops.spin(
        bm,
        geom=verts + edges,
        cent=(0.0, 0.0, 0.0),
        axis=(0.0, 0.0, 1.0),
        angle=math.tau,
        steps=64,
        use_merge=True,
    )
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.0002)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)

    for face in bm.faces:
        avg_z = sum(v.co.z for v in face.verts) / len(face.verts)
        face.material_index = 0 if avg_z >= 0.0 else 1
        face.smooth = True

    bm.to_mesh(mesh)
    bm.free()

    return obj


def export_glb(disc_obj):
    bpy.ops.object.select_all(action="DESELECT")
    disc_obj.select_set(True)
    bpy.context.view_layer.objects.active = disc_obj

    bpy.ops.export_scene.gltf(
        filepath=GLB_OUT,
        export_format="GLB",
        use_selection=True,
        export_apply=True,
        export_yup=True,
        export_materials="EXPORT",
    )


def render_preview(scene, disc_obj):
    # プレビュー用に白面を上にした複製を横に並べて斜めから確認撮影する
    preview_col = bpy.data.collections.new("PreviewOnly")
    scene.collection.children.link(preview_col)

    disc_black_up = disc_obj.copy()
    disc_black_up.data = disc_obj.data
    disc_black_up.location = Vector((-0.48, 0.0, 0.074))
    preview_col.objects.link(disc_black_up)

    disc_white_up = disc_obj.copy()
    disc_white_up.data = disc_obj.data
    disc_white_up.location = Vector((0.48, 0.0, 0.074))
    disc_white_up.rotation_euler = (math.pi, 0.0, 0.0)
    preview_col.objects.link(disc_white_up)

    # 元オブジェクト（原点）はプレビュー時のみ非表示
    disc_obj.hide_render = True

    # 緑マット盤面風の仮床
    bpy.ops.mesh.primitive_plane_add(size=4.0, location=(0.0, 0.0, 0.0))
    floor = bpy.context.active_object
    for c in list(floor.users_collection):
        c.objects.unlink(floor)
    preview_col.objects.link(floor)
    floor_mat = make_matte_material("PreviewBoard", (0.06, 0.25, 0.16), roughness=0.82, specular=0.18)
    floor.data.materials.append(floor_mat)

    # 斜め俯瞰カメラ (仰角約38度で厚みをしっかり確認)
    cam_data = bpy.data.cameras.new("PreviewCamera")
    cam_data.lens = 55
    cam_obj = bpy.data.objects.new("PreviewCamera", cam_data)
    preview_col.objects.link(cam_obj)
    cam_obj.location = Vector((0.0, -1.85, 1.38))
    direction = Vector((0.0, 0.0, 0.06)) - cam_obj.location
    cam_obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    scene.camera = cam_obj

    # 柔らかいスタジオライト
    for name, loc, energy, size, col in [
        ("Key", (-1.8, -2.0, 2.8), 160.0, 1.8, (1.0, 0.98, 0.95)),
        ("Fill", (2.2, -1.0, 1.8), 70.0, 2.2, (0.88, 0.94, 1.0)),
        ("Rim", (0.2, 2.4, 1.6), 95.0, 1.8, (0.92, 0.96, 1.0)),
    ]:
        ld = bpy.data.lights.new(name=name, type="AREA")
        ld.energy = energy
        ld.size = size
        ld.color = col
        lo = bpy.data.objects.new(name=name, object_data=ld)
        preview_col.objects.link(lo)
        lo.location = Vector(loc)
        lo.rotation_euler = (Vector((0.0, 0.0, 0.05)) - lo.location).to_track_quat("-Z", "Y").to_euler()

    world = bpy.data.worlds.new("PreviewWorld")
    scene.world = world
    if world.node_tree is None:
        world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs["Color"].default_value = (0.16, 0.20, 0.26, 1.0)
        bg.inputs["Strength"].default_value = 0.55

    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = 48
    scene.cycles.use_denoising = True
    scene.render.resolution_x = 640
    scene.render.resolution_y = 400
    scene.render.image_settings.file_format = "PNG"
    try:
        scene.view_settings.view_transform = "AgX"
    except Exception:
        scene.view_settings.view_transform = "Filmic"
    scene.view_settings.exposure = 0.25

    scene.render.filepath = PREVIEW_OUT
    bpy.ops.render.render(write_still=True)

    # プレビュー用オブジェクトを削除してクリーンな .blend を保存できるようにする
    for obj in list(preview_col.objects):
        bpy.data.objects.remove(obj, do_unlink=True)
    bpy.data.collections.remove(preview_col)
    disc_obj.hide_render = False


def main():
    clear_scene()
    scene = bpy.context.scene
    disc_obj = create_authentic_reversi_disc(scene.collection)

    # まずクリーンな単体モデルを .glb 書き出し
    export_glb(disc_obj)

    # 確認用の斜めプレビュー画像をレンダリング
    render_preview(scene, disc_obj)

    # .blend 保存
    bpy.ops.wm.save_as_mainfile(filepath=BLEND_OUT)
    print("EXPORTED:", GLB_OUT, BLEND_OUT, PREVIEW_OUT)


if __name__ == "__main__":
    main()
