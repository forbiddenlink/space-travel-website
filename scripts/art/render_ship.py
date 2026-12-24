"""Render the ship page stills from the GLB models in public/models/technology.

Usage: blender -b -P scripts/art/render_ship.py -- <repo> <out dir> <launch-vehicle|spaceport|space-capsule> [width] [samples]
"""
import math
import sys

import bpy
from mathutils import Vector

REPO, OUT, NAME = sys.argv[sys.argv.index("--") + 1 :][:3]
REST = sys.argv[sys.argv.index("--") + 4 :]
WIDTH = int(REST[0]) if REST else 1600
SAMPLES = int(REST[1]) if len(REST) > 1 else 64

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = "CYCLES"
prefs = bpy.context.preferences.addons["cycles"].preferences
try:
    prefs.compute_device_type = "METAL"
    prefs.get_devices()
    for d in prefs.devices:
        d.use = True
    scene.cycles.device = "GPU"
except TypeError:
    pass
scene.cycles.samples = SAMPLES
scene.cycles.use_denoising = True
scene.render.film_transparent = True
scene.render.image_settings.color_mode = "RGBA"
scene.render.resolution_x = WIDTH
scene.render.resolution_y = int(WIDTH * 0.75)
scene.view_settings.view_transform = "AgX"
scene.view_settings.look = "AgX - Medium High Contrast"
scene.world = bpy.data.worlds.new("w")
scene.world.use_nodes = True
scene.world.node_tree.nodes["Background"].inputs[0].default_value = (0.03, 0.05, 0.11, 1)
scene.world.node_tree.nodes["Background"].inputs[1].default_value = 1.0

bpy.ops.import_scene.gltf(filepath=f"{REPO}/public/models/technology/{NAME}.glb")
pts = [o.matrix_world @ Vector(c) for o in scene.objects if o.type == "MESH" for c in o.bound_box]
lo = Vector([min(p[i] for p in pts) for i in range(3)])
hi = Vector([max(p[i] for p in pts) for i in range(3)])
mid, size = (lo + hi) / 2, max(hi - lo)
print("SIZE", hi - lo)


def light(direction, energy, colour, angle):
    l = bpy.data.lights.new("l", "SUN")
    l.energy, l.color, l.angle = energy, colour, math.radians(angle)
    o = bpy.data.objects.new("l", l)
    o.rotation_euler = Vector(direction).to_track_quat("Z", "Y").to_euler()
    scene.collection.objects.link(o)


light((-0.9, -0.5, 0.45), 5, (1, 0.72, 0.5), 2)
light((0.8, 0.6, 0.3), 1.6, (0.5, 0.65, 1), 8)

yaw, pitch, roll, dist, lens = {
    "launch-vehicle": (-28, 4, 64, 1.55, 55),
    "spaceport": (-35, 12, 0, 2.35, 50),
    "space-capsule": (-30, 10, 0, 1.75, 55),
}[NAME]
if NAME == "spaceport":
    mid.z -= size * 0.08  # leaves room for the near edge of the ground
cam = bpy.data.cameras.new("c")
cam.lens = lens
cam.clip_end = 10000
o = bpy.data.objects.new("c", cam)
d = Vector((math.sin(math.radians(yaw)) * math.cos(math.radians(pitch)), -math.cos(math.radians(yaw)) * math.cos(math.radians(pitch)), math.sin(math.radians(pitch))))
o.location = mid + d * size * dist
o.rotation_euler = (mid - o.location).to_track_quat("-Z", "Y").to_euler()
o.rotation_euler.rotate_axis("Z", math.radians(roll))
scene.collection.objects.link(o)
scene.camera = o
scene.render.filepath = f"{OUT}/{NAME}.png"
bpy.ops.render.render(write_still=True)
