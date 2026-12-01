r"""
回るリバーシ用 ぷっくりトイ／フィギュア風 3D駒 レンダリングスクリプト (Blender 4.x / 5.x 対応)

実行例:
  "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" --background --python blender/render_discs.py

出力:
  - public/assets/discs/toy-3d/black.png (512x512 透過PNG)
  - public/assets/discs/toy-3d/white.png (512x512 透過PNG)
  - blender/discs_studio.blend (後からキャラクターモデル差し替えに使えるスタジオファイル)
"""

import math
import os
import bpy
import bmesh
from mathutils import Vector

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT_ROOT = os.path.dirname(SCRIPT_DIR)
OUT_DIR = os.path.join(PROJECT_ROOT, "public", "assets", "discs", "toy-3d")
BLEND_OUT = os.path.join(SCRIPT_DIR, "discs_studio.blend")

os.makedirs(OUT_DIR, exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def configure_render(scene):
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = 64
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 8
    scene.cycles.diffuse_bounces = 4
    scene.cycles.glossy_bounces = 4

    scene.render.resolution_x = 512
    scene.render.resolution_y = 512
    scene.render.resolution_percentage = 100
    scene.render.film_transparent = True
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"
    scene.render.image_settings.color_depth = "8"

    try:
        scene.view_settings.view_transform = "AgX"
        scene.view_settings.look = "AgX - Punchy"
    except Exception:
        scene.view_settings.view_transform = "Filmic"
    scene.view_settings.exposure = 0.45


def setup_world(scene):
    world = bpy.data.worlds.new("StudioWorld")
    scene.world = world
    if world.node_tree is None:
        world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs["Color"].default_value = (0.38, 0.43, 0.50, 1.0)
        bg.inputs["Strength"].default_value = 0.65


def get_or_create_collection(name, parent):
    col = bpy.data.collections.new(name)
    parent.children.link(col)
    return col


def add_area_light(collection, name, location, target, energy, size, color):
    light_data = bpy.data.lights.new(name=name, type="AREA")
    light_data.energy = energy
    light_data.shape = "DISK"
    light_data.size = size
    light_data.color = color
    light_obj = bpy.data.objects.new(name=name, object_data=light_data)
    collection.objects.link(light_obj)
    light_obj.location = Vector(location)

    direction = Vector(target) - light_obj.location
    light_obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    return light_obj


def setup_studio(scene, studio_col):
    # カメラ: 真上から約20度の俯瞰チルトで、上面の丸み＋手前のぷっくり側面厚みを綺麗に写す
    cam_data = bpy.data.cameras.new("StudioCamera")
    cam_data.type = "ORTHO"
    cam_data.ortho_scale = 2.34
    cam_obj = bpy.data.objects.new("StudioCamera", cam_data)
    studio_col.objects.link(cam_obj)

    tilt_rad = math.radians(20.0)
    dist = 6.0
    cam_obj.location = Vector((0.0, -dist * math.sin(tilt_rad), dist * math.cos(tilt_rad)))
    direction = Vector((0.0, 0.0, 0.24)) - cam_obj.location
    cam_obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    scene.camera = cam_obj

    # 3点スタジオライティング（明るく爽やかなトイ／フィギュア光沢）
    add_area_light(
        studio_col,
        "KeyLight",
        location=(-2.5, -2.6, 4.6),
        target=(0.0, 0.0, 0.22),
        energy=290.0,
        size=2.4,
        color=(1.0, 0.98, 0.94),
    )
    add_area_light(
        studio_col,
        "FillLight",
        location=(3.2, -1.6, 3.0),
        target=(0.0, 0.0, 0.2),
        energy=125.0,
        size=3.0,
        color=(0.90, 0.95, 1.0),
    )
    add_area_light(
        studio_col,
        "RimLight",
        location=(0.5, 3.2, 2.5),
        target=(0.0, 0.0, 0.28),
        energy=175.0,
        size=2.2,
        color=(0.90, 0.97, 1.0),
    )


def set_input(bsdf, names, value):
    for n in names:
        if n in bsdf.inputs:
            bsdf.inputs[n].default_value = value
            return


def make_toy_material(name, base_color, roughness=0.25, coat=0.4, subsurface=0.08, metallic=0.0):
    mat = bpy.data.materials.new(name=name)
    if mat.node_tree is None:
        mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    if bsdf:
        set_input(bsdf, ["Base Color"], (*base_color, 1.0))
        set_input(bsdf, ["Roughness"], roughness)
        set_input(bsdf, ["Metallic"], metallic)
        set_input(bsdf, ["Coat Weight", "Clearcoat"], coat)
        set_input(bsdf, ["Coat Roughness", "Clearcoat Roughness"], 0.16)
        set_input(bsdf, ["Subsurface Weight", "Subsurface"], subsurface)
        set_input(bsdf, ["Specular IOR Level", "Specular"], 0.58)
    return mat


def create_plump_disc(collection, name, top_mat, bottom_mat, rim_mat):
    """
    ぷっくり丸みのあるトイ風2層リバーシ駒をプロファイル回転体(Spin)で生成。
    """
    mesh = bpy.data.meshes.new(name + "_Mesh")
    obj = bpy.data.objects.new(name, mesh)
    collection.objects.link(obj)

    obj.data.materials.append(top_mat)     # slot 0: メイン面
    obj.data.materials.append(bottom_mat)  # slot 1: 裏側層
    obj.data.materials.append(rim_mat)     # slot 2: 外周アクセントリング

    # 少し厚みを増してぷっくり感・おもちゃ感を強調 (高さ 0.00 〜 0.58)
    profile = [
        (0.00, 0.00),
        (0.70, 0.00),
        (0.86, 0.03),
        (0.96, 0.10),
        (1.01, 0.20),  # 下層エッジ
        (1.02, 0.27),  # 中心ベルト下
        (1.02, 0.33),  # 中心ベルト上
        (1.00, 0.42),  # 上層エッジ
        (0.95, 0.51),  # ぷっくり丸み肩
        (0.84, 0.575), # 上面ピーク
        (0.70, 0.59),  # 上面最頂部
        (0.55, 0.568), # やさしいくぼみ開始
        (0.36, 0.542),
        (0.16, 0.535),
        (0.00, 0.533), # 中央中心
    ]

    bm = bmesh.new()
    verts = [bm.verts.new((r, 0.0, z)) for (r, z) in profile]
    edges = []
    for i in range(len(verts) - 1):
        edges.append(bm.edges.new((verts[i], verts[i + 1])))

    bmesh.ops.spin(
        bm,
        geom=verts + edges,
        cent=(0.0, 0.0, 0.0),
        axis=(0.0, 0.0, 1.0),
        angle=math.tau,
        steps=72,
        use_merge=True,
    )
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.0005)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)

    for face in bm.faces:
        avg_z = sum(v.co.z for v in face.verts) / len(face.verts)
        avg_r = sum(math.hypot(v.co.x, v.co.y) for v in face.verts) / len(face.verts)
        if avg_z < 0.24:
            face.material_index = 1
        elif 0.24 <= avg_z <= 0.34 and avg_r > 0.94:
            face.material_index = 2
        else:
            face.material_index = 0
        face.smooth = True

    bm.to_mesh(mesh)
    bm.free()

    subsurf = obj.modifiers.new(name="Subsurf", type="SUBSURF")
    subsurf.levels = 2
    subsurf.render_levels = 2

    # 上面のやさしいアクセントリング
    bpy.ops.mesh.primitive_torus_add(
        major_radius=0.68,
        minor_radius=0.018,
        major_segments=64,
        minor_segments=16,
        location=(0.0, 0.0, 0.583),
    )
    ring_obj = bpy.context.active_object
    ring_obj.name = name + "_AccentRing"
    for c in list(ring_obj.users_collection):
        c.objects.unlink(ring_obj)
    collection.objects.link(ring_obj)
    ring_obj.data.materials.append(rim_mat)
    for poly in ring_obj.data.polygons:
        poly.use_smooth = True
    ring_obj.parent = obj

    return obj


def main():
    clear_scene()
    scene = bpy.context.scene
    configure_render(scene)
    setup_world(scene)

    studio_col = get_or_create_collection("Studio", scene.collection)
    black_col = get_or_create_collection("Disc_Black", scene.collection)
    white_col = get_or_create_collection("Disc_White", scene.collection)

    setup_studio(scene, studio_col)

    # 締まったチャコールブラック × 明るく温かみのあるミルキーホワイト
    mat_black = make_toy_material(
        "ToyBlack",
        base_color=(0.024, 0.030, 0.048),
        roughness=0.25,
        coat=0.45,
        subsurface=0.02,
    )
    mat_white = make_toy_material(
        "ToyWhite",
        base_color=(0.98, 0.96, 0.92),
        roughness=0.22,
        coat=0.42,
        subsurface=0.12,
    )
    mat_rim_cool = make_toy_material(
        "RimCool",
        base_color=(0.28, 0.62, 0.86),
        roughness=0.24,
        coat=0.48,
        subsurface=0.0,
        metallic=0.32,
    )
    mat_rim_warm = make_toy_material(
        "RimWarm",
        base_color=(0.90, 0.72, 0.36),
        roughness=0.26,
        coat=0.48,
        subsurface=0.0,
        metallic=0.32,
    )

    create_plump_disc(black_col, "PlumpDisc_Black", mat_black, mat_white, mat_rim_cool)
    create_plump_disc(white_col, "PlumpDisc_White", mat_white, mat_black, mat_rim_warm)

    # 黒駒をレンダリング
    black_col.hide_render = False
    black_col.hide_viewport = False
    white_col.hide_render = True
    white_col.hide_viewport = True
    scene.render.filepath = os.path.join(OUT_DIR, "black.png")
    bpy.ops.render.render(write_still=True)

    # 白駒をレンダリング
    black_col.hide_render = True
    black_col.hide_viewport = True
    white_col.hide_render = False
    white_col.hide_viewport = False
    scene.render.filepath = os.path.join(OUT_DIR, "white.png")
    bpy.ops.render.render(write_still=True)

    # 将来Blenderで開いたときに作業しやすいよう表示を戻して .blend を保存
    black_col.hide_render = False
    black_col.hide_viewport = False
    white_col.hide_render = False
    white_col.hide_viewport = False
    bpy.ops.wm.save_as_mainfile(filepath=BLEND_OUT)
    print("DONE:", OUT_DIR, BLEND_OUT)


if __name__ == "__main__":
    main()
