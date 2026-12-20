import bpy
import os
import numpy as np

INPUT_DIR = "./raw_models"
OUTPUT_DIR = "./reports/jungle-optimized"
TARGET_TRIANGLES = 8000
TEX_SIZE = 1024
AO_SAMPLES = 32

os.makedirs(OUTPUT_DIR, exist_ok=True)


def ensure_uv_map(obj: bpy.types.Object) -> None:
    if obj.type != "MESH":
        return
    if len(obj.data.uv_layers) == 0:
        bpy.ops.object.select_all(action="DESELECT")
        obj.select_set(True)
        bpy.context.view_layer.objects.active = obj
        bpy.ops.object.mode_set(mode="EDIT")
        bpy.ops.mesh.select_all(action="SELECT")
        bpy.ops.uv.smart_project(island_margin=0.03)
        bpy.ops.object.mode_set(mode="OBJECT")


def decimate_mesh(obj: bpy.types.Object, max_tris: int) -> None:
    if obj.type != "MESH":
        return
    tri_count = sum(len(p.vertices) - 2 for p in obj.data.polygons)
    if tri_count > max_tris and not obj.find_armature() and not obj.data.shape_keys:
        ratio = max_tris / float(tri_count)
        mod = obj.modifiers.new(name="DecimateBudget", type="DECIMATE")
        mod.ratio = ratio
        bpy.context.view_layer.objects.active = obj
        bpy.ops.object.modifier_apply(modifier=mod.name)


def bake_ao_image(obj: bpy.types.Object, img_name: str) -> bpy.types.Image:
    ao_img = bpy.data.images.new(name=img_name, width=TEX_SIZE, height=TEX_SIZE)
    ao_img.colorspace_settings.name = "Non-Color"

    if not obj.data.materials:
        mat = bpy.data.materials.new(name=f"{obj.name}_Mat")
        mat.use_nodes = True
        obj.data.materials.append(mat)

    mat = obj.data.materials[0]
    mat.use_nodes = True
    nodes = mat.node_tree.nodes

    # Create temporary image texture node for Cycles bake target
    bake_node = nodes.new(type="ShaderNodeTexImage")
    bake_node.image = ao_img
    nodes.active = bake_node

    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj

    bpy.context.scene.render.engine = "CYCLES"
    bpy.context.scene.cycles.device = "CPU"
    bpy.context.scene.cycles.samples = AO_SAMPLES
    bpy.context.scene.cycles.use_denoising = True

    bpy.ops.object.bake(type="AO", margin=4)
    nodes.remove(bake_node)
    return ao_img


def pack_orm_texture(
    ao_img: bpy.types.Image,
    roughness_val: float = 0.65,
    metallic_val: float = 0.05,
    orm_name: str = "Packed_ORM",
) -> bpy.types.Image:
    # Read AO pixels (RGBA float array)
    ao_pixels = np.array(ao_img.pixels[:], dtype=np.float32).reshape(
        (TEX_SIZE, TEX_SIZE, 4)
    )
    orm_pixels = np.ones((TEX_SIZE, TEX_SIZE, 4), dtype=np.float32)

    # glTF 2.0 ORM standard: R = Occlusion, G = Roughness, B = Metallic
    orm_pixels[:, :, 0] = ao_pixels[:, :, 0]
    orm_pixels[:, :, 1] = roughness_val
    orm_pixels[:, :, 2] = metallic_val
    orm_pixels[:, :, 3] = 1.0

    orm_img = bpy.data.images.new(name=orm_name, width=TEX_SIZE, height=TEX_SIZE)
    orm_img.colorspace_settings.name = "Non-Color"
    orm_img.pixels[:] = orm_pixels.ravel()
    orm_img.pack()
    return orm_img


def attach_orm_to_principled(obj: bpy.types.Object, orm_img: bpy.types.Image) -> None:
    mat = obj.data.materials[0]
    nodes = mat.node_tree.nodes
    links = mat.node_tree.links

    principled = next(
        (n for n in nodes if n.type == "BSDF_PRINCIPLED"), None
    )
    if principled is None:
        return

    orm_node = nodes.new(type="ShaderNodeTexImage")
    orm_node.image = orm_img

    sep_node = nodes.new(type="ShaderNodeSeparateColor")
    links.new(orm_node.outputs["Color"], sep_node.inputs["Color"])

    # The glTF exporter needs an explicit Occlusion socket for the red channel.
    group = bpy.data.node_groups.get("glTF Material Output")
    if not group:
        group = bpy.data.node_groups.new("glTF Material Output", "ShaderNodeTree")
        group.interface.new_socket(name="Occlusion", in_out="INPUT", socket_type="NodeSocketFloat")
    output = nodes.new("ShaderNodeGroup")
    output.node_tree = group
    links.new(sep_node.outputs["Red"], output.inputs["Occlusion"])
    links.new(sep_node.outputs["Green"], principled.inputs["Roughness"])
    links.new(sep_node.outputs["Blue"], principled.inputs["Metallic"])


def process_all_models() -> None:
    if not os.path.isdir(INPUT_DIR):
        print(f"Input directory not found: {INPUT_DIR}")
        return

    for filename in os.listdir(INPUT_DIR):
        if not filename.lower().endswith((".glb", ".gltf", ".fbx", ".obj")):
            continue

        bpy.ops.wm.read_factory_settings(use_empty=True)
        in_path = os.path.join(INPUT_DIR, filename)
        ext = os.path.splitext(filename)[1].lower()

        if ext == ".fbx":
            bpy.ops.import_scene.fbx(filepath=in_path)
        elif ext == ".obj":
            bpy.ops.wm.obj_import(filepath=in_path)
        else:
            bpy.ops.import_scene.gltf(filepath=in_path)

        for image in bpy.data.images:
            if max(image.size) > TEX_SIZE:
                ratio = TEX_SIZE / max(image.size)
                image.scale(*(max(1, round(n * ratio)) for n in image.size))
                image.pack()
        for obj in list(bpy.context.scene.objects):
            if obj.type != "MESH":
                continue
            decimate_mesh(obj, TARGET_TRIANGLES)
            if obj.find_armature() or obj.data.shape_keys or len(obj.data.materials) > 1:
                continue
            if obj.active_material:
                obj.data.materials[0] = obj.active_material.copy()
            ensure_uv_map(obj)
            ao_img = bake_ao_image(obj, f"{obj.name}_AO")
            orm_img = pack_orm_texture(ao_img, orm_name=f"{obj.name}_ORM")
            attach_orm_to_principled(obj, orm_img)

        out_name = os.path.splitext(filename)[0] + ".glb"
        out_path = os.path.join(OUTPUT_DIR, out_name)
        bpy.ops.export_scene.gltf(
            filepath=out_path,
            export_format="GLB",
            export_draco_mesh_compression_enable=True,
            export_draco_mesh_compression_level=6,
            export_animations=True,
        )
        print(f"Baked AO + Packed ORM -> {out_path}")


if __name__ == "__main__":
    process_all_models()

