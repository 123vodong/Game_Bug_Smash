"""Build the Mop lab asset in a clean Blender 4.2 background process."""

import math
from pathlib import Path

import bpy
from mathutils import Matrix

OUT = Path(__file__).resolve().parent / "assets"
OUT.mkdir(exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.scene.render.fps = 30
bpy.context.preferences.filepaths.save_version = 0

def material(name, color, metal=0):
    result = bpy.data.materials.new(name)
    result.diffuse_color = (*color, 1)
    result.use_nodes = True
    shader = result.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Base Color"].default_value = result.diffuse_color
    shader.inputs["Metallic"].default_value = metal
    shader.inputs["Roughness"].default_value = .62
    return result

green = material("Pine workwear", (.034, .26, .17))
gold = material("Ochre apron", (.95, .53, .09))
cream = material("Cotton", (.9, .82, .61))
skin = material("Warm skin", (.66, .33, .19))
ink = material("Boots and stitching", (.042, .055, .077))
steel = material("Galvanized bucket", (.22, .41, .49), .62)
water = material("Soap water", (.04, .63, .76))
wood = material("Sealed ash handle", (.36, .19, .076))

data = bpy.data.armatures.new("Mop Skeleton")
rig = bpy.data.objects.new("Mop Rig", data)
bpy.context.collection.objects.link(rig)
bpy.context.view_layer.objects.active = rig
rig.select_set(True)
bpy.ops.object.mode_set(mode="EDIT")
for name, start, end, parent in [
    ("Body", (0, 0, .67), (0, 0, 1.23), None),
    ("Head", (0, -.02, 1.28), (0, -.02, 1.61), "Body"),
    ("Arm.L", (.43, 0, 1.11), (.64, -.15, .78), "Body"),
    ("Arm.R", (-.43, 0, 1.11), (-.65, -.2, .8), "Body"),
    ("Leg.L", (.20, 0, .59), (.20, 0, .15), None),
    ("Leg.R", (-.20, 0, .59), (-.20, 0, .15), None),
]:
    bone = data.edit_bones.new(name)
    bone.head, bone.tail = start, end
    if parent:
        bone.parent = data.edit_bones[parent]
bpy.ops.object.mode_set(mode="OBJECT")

def part(name, loc, scale, mat, bone, shape="sphere", rotation=(0, 0, 0), parent=None):
    if shape == "sphere":
        bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=12, location=loc)
    elif shape == "cylinder":
        bpy.ops.mesh.primitive_cylinder_add(vertices=24, location=loc)
    else:
        bpy.ops.mesh.primitive_cube_add(size=2, location=loc)
    obj = bpy.context.object
    obj.name = name
    obj.scale = scale
    obj.rotation_euler = rotation
    obj.data.materials.append(mat)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if shape == "box":
        bevel = obj.modifiers.new("Rounded workwear edges", "BEVEL")
        bevel.width = min(.06, min(scale) * .45)
        bevel.segments = 3
        bpy.ops.object.modifier_apply(modifier=bevel.name)
        obj.modifiers.new("Face normals", "WEIGHTED_NORMAL")
    for polygon in obj.data.polygons:
        polygon.use_smooth = True
    matrix = obj.matrix_world.copy()
    if parent:
        obj.parent = parent
    else:
        obj.parent = rig
        obj.parent_type = "BONE"
        obj.parent_bone = bone
    obj.matrix_world = matrix
    return obj

def tool(name):
    obj = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(obj)
    obj.parent = rig
    obj.parent_type = "BONE"
    obj.parent_bone = "Arm.L"
    bpy.context.view_layer.update()
    obj.matrix_world = Matrix.Identity(4)
    return obj

part("Jacket", (0, 0, .93), (.46, .31, .46), green, "Body")
part("Apron bib", (0, -.283, .94), (.30, .075, .31), gold, "Body", "box")
part("Apron skirt", (0, -.245, .64), (.37, .11, .24), gold, "Body", "box")
part("Utility pocket", (.09, -.358, .67), (.17, .025, .105), cream, "Body", "box")
for x in [-.16, .16]:
    part("Apron fastener", (x, -.349, 1.13), (.042, .018, .042), steel, "Body")
part("Face", (0, -.04, 1.51), (.365, .30, .325), skin, "Head")
part("Bandana cap", (0, -.008, 1.71), (.379, .304, .159), green, "Head")
part("Bandana edge", (0, -.047, 1.66), (.381, .302, .044), cream, "Head")
part("Bandana knot", (-.34, .08, 1.68), (.12, .075, .07), green, "Head")
part("Bandana tail", (-.43, .08, 1.60), (.108, .044, .04), green, "Head", rotation=(0, -.56, 0))
part("Nose", (0, -.337, 1.49), (.068, .06, .06), skin, "Head")
part("Mouth", (0, -.321, 1.395), (.075, .019, .023), ink, "Head")
for x in [-.134, .134]:
    part("Eye white", (x, -.312, 1.54), (.053, .036, .067), cream, "Head")
    part("Pupil", (x + .012, -.345, 1.54), (.023, .015, .038), ink, "Head")
    part("Brow", (x, -.301, 1.621), (.064, .018, .013), ink, "Head")
for side, sign in [("L", 1), ("R", -1)]:
    part("Sleeve " + side, (sign * .50, -.04, 1.00), (.155, .14, .23), green, "Arm." + side,
         rotation=(-.28, sign * -.38, 0))
    part("Glove " + side, (sign * .65, -.145, .80), (.117, .102, .109), cream, "Arm." + side)
    part("Trouser " + side, (sign * .20, 0, .41), (.15, .15, .24), ink, "Leg." + side)
    part("Boot " + side, (sign * .20, -.075, .15), (.17, .235, .13), ink, "Leg." + side, "box")
    part("Boot sole " + side, (sign * .20, -.081, .052), (.174, .24, .042), steel, "Leg." + side, "box")

mop = tool("Tool_Mop")
part("Ash pole", (.68, -.2, .76), (.038, .038, .71), wood, None, "cylinder", (0, -.20, 0), mop)
part("Grip", (.596, -.2, 1.17), (.064, .064, .20), green, None, "cylinder", (0, -.2, 0), mop)
part("Mop head", (.81, -.20, .17), (.28, .12, .058), steel, None, "box", parent=mop)
for i in range(8):
    part("Cotton strand", (.59 + i * .061, -.21 + (i % 3) * .034, .082),
         (.043, .098, .079), cream, None, parent=mop)
bucket = tool("Tool_Bucket")
part("Bucket", (.72, -.20, .56), (.244, .244, .235), steel, None, "cylinder", parent=bucket)
part("Bucket rim", (.72, -.20, .799), (.262, .262, .036), cream, None, "cylinder", parent=bucket)
part("Water surface", (.72, -.20, .825), (.224, .224, .015), water, None, "cylinder", parent=bucket)
for x in [.47, .97]:
    part("Bucket handle tab", (x, -.2, .765), (.036, .036, .096), ink, None, parent=bucket)

def action(name, frames):
    a = bpy.data.actions.new(name)
    a.use_fake_user = True
    rig.animation_data_create()
    rig.animation_data.action = a
    for frame, rotations in frames:
        for p in rig.pose.bones:
            p.rotation_mode = "XYZ"
            p.rotation_euler = tuple(math.radians(v) for v in rotations.get(p.name, (0, 0, 0)))
            p.keyframe_insert(data_path="rotation_euler", frame=frame, group=p.name)
    return a

idle = action("Mop_Idle", [(0, {}), (12, {"Body": (5, 0, 0), "Head": (-5, 0, 4)}), (24, {})])
walk = action("Mop_Walk", [(0, {"Leg.L": (-22, 0, 0), "Leg.R": (22, 0, 0)}), (9, {"Leg.L": (22, 0, 0), "Leg.R": (-22, 0, 0)}), (18, {"Leg.L": (-22, 0, 0), "Leg.R": (22, 0, 0)})])
sweep = action("Mop_Sweep", [(0, {"Body": (-6, -12, 0), "Arm.L": (22, 0, -24)}), (3, {"Body": (-8, -24, 0), "Arm.L": (28, -15, -38)}),
    (5, {"Body": (12, 32, 0), "Arm.L": (-38, 34, 57), "Head": (-12, -10, 0), "Arm.R": (18, 0, -20)}),
    (10, {"Body": (7, 20, 0), "Arm.L": (-24, 19, 25)}), (17, {})])
toss = action("Mop_Toss", [(0, {"Body": (-5, -8, 0), "Arm.L": (26, 0, -9)}),
    (3, {"Body": (10, 12, 0), "Arm.L": (-84, -8, 12), "Head": (-15, 0, 0)}),
    (7, {"Body": (6, 5, 0), "Arm.L": (-51, 2, 6)}), (16, {})])
switch = action("Mop_Switch", [(0, {}), (5, {"Body": (13, -38, 0), "Arm.L": (37, -10, -23)}),
    (10, {"Body": (-9, 45, 0), "Arm.R": (-32, 18, 36)}), (17, {})])
slide = action("Mop_Slide", [(0, {"Body": (7, 0, 0)}),
    (5, {"Body": (27, 0, 7), "Arm.L": (24, 15, 22), "Leg.L": (-31, 0, 3), "Leg.R": (24, 0, -4)}),
    (12, {"Body": (16, 0, 5), "Arm.L": (14, 18, 12), "Leg.L": (-18, 0, 0), "Leg.R": (12, 0, 0)}), (21, {})])
bubble = action("Mop_Bubble", [(0, {}), (6, {"Arm.L": (22, 0, -19), "Body": (-7, -8, 0)}),
    (12, {"Arm.L": (-57, 12, 22), "Body": (9, 12, 0)}), (22, {})])
spin = action("Mop_Spin", [(0, {}), (5, {"Arm.L": (-48, 15, 61), "Body": (7, -19, 0)}),
    (13, {"Arm.L": (-57, 19, 71), "Body": (-4, 28, 0), "Leg.R": (11, 0, 0)}), (25, {})])
flood = action("Mop_Flood", [(0, {"Arm.L": (31, 0, 12), "Body": (-8, -8, 0)}),
    (6, {"Arm.L": (-105, -12, 8), "Body": (-16, 10, 0)}),
    (11, {"Arm.L": (-72, 14, 15), "Body": (24, 8, 0)}), (23, {})])
rig.animation_data.action = None
for clip in (idle, walk, sweep, toss, switch, slide, bubble, spin, flood):
    track = rig.animation_data.nla_tracks.new()
    track.name = clip.name
    track.strips.new(clip.name, 0, clip)
    track.mute = True
bpy.context.scene.frame_set(0)
bpy.ops.wm.save_as_mainfile(filepath=str(OUT / "mop.blend"))
bpy.ops.export_scene.gltf(filepath=str(OUT.parents[3] / "src" / "three" / "assets" / "skill-presentation" / "mop.glb"), export_format="GLB",
                          export_animations=True, export_animation_mode="ACTIONS")
