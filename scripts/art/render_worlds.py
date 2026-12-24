"""Render the world images used by the site (hero stills and cut-out globes) with Blender Cycles.

Usage: blender -b -P scripts/art/render_worlds.py -- <texture dir> <out dir> <shot> [width] [samples]
Shots: hero-moon hero-mars hero-europa hero-titan, tall-<world>, globe-<world>, globe-earth
Textures: Solar System Scope 8k maps (CC BY 4.0) and the public-domain Europa map in public/textures.
Output has a transparent sky; scripts/art/finish.py adds the background and stars.
"""
import math
import sys

import bpy
from mathutils import Vector

TEX, OUT, SHOT = sys.argv[sys.argv.index("--") + 1 :][:3]
REST = sys.argv[sys.argv.index("--") + 4 :]
WIDTH = int(REST[0]) if REST else 2400
SAMPLES = int(REST[1]) if len(REST) > 1 else 96
KIND, WORLD = SHOT.split("-")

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
scene.render.image_settings.file_format = "PNG"
scene.render.image_settings.color_mode = "RGBA"
scene.render.image_settings.color_depth = "16"
scene.view_settings.view_transform = "AgX"
scene.view_settings.look = "AgX - Medium High Contrast"
scene.world = bpy.data.worlds.new("w")
scene.world.color = (0, 0, 0)
ratio = {"hero": 9 / 16, "tall": 1.5, "globe": 1.0}[KIND]
scene.render.resolution_x = WIDTH
scene.render.resolution_y = int(WIDTH * ratio)


def mat(name):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    return m, nt, out


def image(nt, file, color=True):
    n = nt.nodes.new("ShaderNodeTexImage")
    n.image = bpy.data.images.load(f"{TEX}/{file}")
    if not color:
        n.image.colorspace_settings.name = "Non-Color"
    n.interpolation = "Cubic"
    return n


def sphere(name, r, loc=(0, 0, 0), rot=(0, 0, 0), material=None, scale=(1, 1, 1)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=512, ring_count=256, radius=r, location=loc, rotation=[math.radians(a) for a in rot])
    o = bpy.context.object
    o.name = name
    o.scale = scale
    bpy.ops.object.shade_smooth()
    if material:
        o.data.materials.append(material)
    return o


def ground(name, file, bump=0.02, strength=0.8, gain=1.0, sat=1.0, grit=90, grit_amt=0.25, contrast=0.0, tint=None):
    """Rocky or icy surface: colour map, the same map as relief, plus fine procedural grit."""
    m, nt, out = mat(name)
    tex = image(nt, file)
    hsv = nt.nodes.new("ShaderNodeHueSaturation")
    hsv.inputs["Saturation"].default_value = sat
    hsv.inputs["Value"].default_value = gain
    bc = nt.nodes.new("ShaderNodeBrightContrast")
    bc.inputs["Contrast"].default_value = contrast
    nt.links.new(tex.outputs["Color"], bc.inputs["Color"])
    nt.links.new(bc.outputs[0], hsv.inputs["Color"])
    coord = nt.nodes.new("ShaderNodeTexCoord")
    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = grit
    noise.inputs["Detail"].default_value = 12
    noise.inputs["Roughness"].default_value = 0.7
    nt.links.new(coord.outputs["Object"], noise.inputs["Vector"])
    b1 = nt.nodes.new("ShaderNodeBump")
    b1.inputs["Strength"].default_value = strength
    b1.inputs["Distance"].default_value = bump
    nt.links.new(tex.outputs["Color"], b1.inputs["Height"])
    b2 = nt.nodes.new("ShaderNodeBump")
    b2.inputs["Strength"].default_value = grit_amt
    b2.inputs["Distance"].default_value = bump * 0.4
    nt.links.new(noise.outputs[0], b2.inputs["Height"])
    nt.links.new(b1.outputs["Normal"], b2.inputs["Normal"])
    d = nt.nodes.new("ShaderNodeBsdfDiffuse")
    d.inputs["Roughness"].default_value = 1.0
    colour = hsv.outputs["Color"]
    if tint:
        mul = nt.nodes.new("ShaderNodeVectorMath")
        mul.operation = "MULTIPLY"
        mul.inputs[1].default_value = tint[:3]
        nt.links.new(colour, mul.inputs[0])
        colour = mul.outputs[0]
    nt.links.new(colour, d.inputs["Color"])
    nt.links.new(b2.outputs["Normal"], d.inputs["Normal"])
    nt.links.new(d.outputs[0], out.inputs["Surface"])
    return m


def air(name, colour, r_in, r_out, density, falloff=9.0, aniso=0.5, absorb=0.0):
    """Atmosphere shell: volume scatter that thins exponentially with height."""
    m, nt, out = mat(name)
    coord = nt.nodes.new("ShaderNodeTexCoord")
    ln = nt.nodes.new("ShaderNodeVectorMath")
    ln.operation = "LENGTH"
    nt.links.new(coord.outputs["Object"], ln.inputs[0])
    mr = nt.nodes.new("ShaderNodeMapRange")
    mr.inputs["From Min"].default_value = r_in
    mr.inputs["From Max"].default_value = r_out
    nt.links.new(ln.outputs["Value"], mr.inputs["Value"])
    mul = nt.nodes.new("ShaderNodeMath")
    mul.operation = "MULTIPLY"
    mul.inputs[1].default_value = -falloff
    nt.links.new(mr.outputs[0], mul.inputs[0])
    ex = nt.nodes.new("ShaderNodeMath")
    ex.operation = "EXPONENT"
    nt.links.new(mul.outputs[0], ex.inputs[0])
    dn = nt.nodes.new("ShaderNodeMath")
    dn.operation = "MULTIPLY"
    dn.inputs[1].default_value = density
    nt.links.new(ex.outputs[0], dn.inputs[0])
    sc = nt.nodes.new("ShaderNodeVolumeScatter")
    sc.inputs["Color"].default_value = (*colour, 1)
    sc.inputs["Anisotropy"].default_value = aniso
    nt.links.new(dn.outputs[0], sc.inputs["Density"])
    nt.links.new(sc.outputs[0], out.inputs["Volume"])
    return m


def sun(direction, energy, colour=(1, 0.96, 0.9), angle=0.5):
    """direction points from the scene toward the sun."""
    light = bpy.data.lights.new("sun", "SUN")
    light.energy = energy
    light.color = colour
    light.angle = math.radians(angle)
    o = bpy.data.objects.new("sun", light)
    o.rotation_euler = Vector(direction).to_track_quat("Z", "Y").to_euler()
    scene.collection.objects.link(o)


def camera(loc, look, lens=50, shift=(0, 0), roll=0):
    c = bpy.data.cameras.new("cam")
    c.lens = lens
    c.clip_end = 5000
    c.clip_start = 0.001
    c.shift_x, c.shift_y = shift
    if KIND == "tall":
        c.sensor_fit = "HORIZONTAL"
    o = bpy.data.objects.new("cam", c)
    o.location = loc
    q = (Vector(look) - Vector(loc)).to_track_quat("-Z", "Y")
    o.rotation_euler = q.to_euler()
    o.rotation_euler.rotate_axis("Z", math.radians(roll))
    scene.collection.objects.link(o)
    scene.camera = o


def earth(loc, r, rot):
    m, nt, out = mat("earth")
    day, cloud = image(nt, "8k_earth_daymap.jpg"), image(nt, "8k_earth_clouds.jpg")
    mix = nt.nodes.new("ShaderNodeMix")
    mix.data_type = "RGBA"
    nt.links.new(cloud.outputs["Color"], mix.inputs[0])
    nt.links.new(day.outputs["Color"], mix.inputs[6])
    mix.inputs[7].default_value = (0.95, 0.97, 1, 1)
    d = nt.nodes.new("ShaderNodeBsdfDiffuse")
    nt.links.new(mix.outputs[2], d.inputs["Color"])
    nt.links.new(d.outputs[0], out.inputs["Surface"])
    sphere("earth", r, loc, rot, m)
    sphere("earth-air", r * 1.025, loc, (0, 0, 0), air("ea", (0.25, 0.5, 1), r, r * 1.025, 9 / r, 4, 0.2))


def saturn(loc, r, tilt):
    m, nt, out = mat("saturn")
    t = image(nt, "8k_saturn.jpg")
    d = nt.nodes.new("ShaderNodeBsdfDiffuse")
    nt.links.new(t.outputs["Color"], d.inputs["Color"])
    nt.links.new(d.outputs[0], out.inputs["Surface"])
    sphere("saturn", r, loc, tilt, m, (1, 1, 0.902))
    # rings span 1.24 to 2.27 Saturn radii; the texture is a radial strip
    m, nt, out = mat("rings")
    strip = image(nt, "8k_saturn_ring_alpha.png")
    strip.extension = "CLIP"
    coord = nt.nodes.new("ShaderNodeTexCoord")
    ln = nt.nodes.new("ShaderNodeVectorMath")
    ln.operation = "LENGTH"
    mr = nt.nodes.new("ShaderNodeMapRange")
    mr.inputs["From Min"].default_value = r * 1.24
    mr.inputs["From Max"].default_value = r * 2.27
    comb = nt.nodes.new("ShaderNodeCombineXYZ")
    comb.inputs[1].default_value = 0.5
    nt.links.new(coord.outputs["Object"], ln.inputs[0])
    nt.links.new(ln.outputs["Value"], mr.inputs["Value"])
    nt.links.new(mr.outputs[0], comb.inputs[0])
    nt.links.new(comb.outputs[0], strip.inputs["Vector"])
    dif, tl, add, tr, mx = (nt.nodes.new(n) for n in ("ShaderNodeBsdfDiffuse", "ShaderNodeBsdfTranslucent", "ShaderNodeAddShader", "ShaderNodeBsdfTransparent", "ShaderNodeMixShader"))
    nt.links.new(strip.outputs["Color"], dif.inputs["Color"])
    nt.links.new(strip.outputs["Color"], tl.inputs["Color"])
    nt.links.new(dif.outputs[0], add.inputs[0])
    nt.links.new(tl.outputs[0], add.inputs[1])
    nt.links.new(strip.outputs["Alpha"], mx.inputs[0])
    nt.links.new(tr.outputs[0], mx.inputs[1])
    nt.links.new(add.outputs[0], mx.inputs[2])
    nt.links.new(mx.outputs[0], out.inputs["Surface"])
    bpy.ops.mesh.primitive_circle_add(vertices=512, radius=r * 2.3, fill_type="NGON", location=loc, rotation=[math.radians(a) for a in tilt])
    bpy.context.object.data.materials.append(m)


def moon(rot):
    sphere("moon", 1, (0, 0, 0), rot, ground("moon", "8k_moon.jpg", 0.004, 0.75, 1.15 if KIND == "globe" else 1.55, 0.5, 260, 0.1, 0.08 if KIND == "globe" else 0.3))


def mars(rot):
    sphere("mars", 1, (0, 0, 0), rot, ground("mars", "8k_mars.jpg", 0.005, 0.8, 1.1 if KIND == "globe" else 1.55, 0.74, 200, 0.12, 0.06, (1.0, 0.93, 0.72, 1)))
    sphere("mars-air", 1.03, (0, 0, 0), (0, 0, 0), air("ma", (0.95, 0.62, 0.42), 1, 1.03, 7, 4, 0.45))


def europa(rot):
    sphere("europa", 1, (0, 0, 0), rot, ground("europa", "europa.jpg", 0.004, 0.7, 1.35, 0.9, 120, 0.15, 0.12, (1.0, 0.93, 0.84, 1)))


def titan():
    # Visible light shows haze only: no surface detail, a soft limb and a detached blue-violet layer.
    m, nt, out = mat("titan")
    coord = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(coord.outputs["Object"], sep.inputs[0])
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].color = (0.72, 0.25, 0.04, 1)
    ramp.color_ramp.elements[1].color = (0.92, 0.4, 0.09, 1)
    mr = nt.nodes.new("ShaderNodeMapRange")
    mr.inputs["From Min"].default_value = -1
    nt.links.new(sep.outputs["Z"], mr.inputs["Value"])
    nt.links.new(mr.outputs[0], ramp.inputs[0])
    d = nt.nodes.new("ShaderNodeBsdfDiffuse")
    nt.links.new(ramp.outputs[0], d.inputs["Color"])
    nt.links.new(d.outputs[0], out.inputs["Surface"])
    sphere("titan", 1, material=m)
    sphere("haze", 1.06, material=air("th", (1.0, 0.45, 0.12), 1, 1.06, 7, 4, 0.3))
    sphere("haze2", 1.085, material=air("th2", (0.35, 0.42, 1.0), 1.0, 1.085, 0.35, 0.6, 0.3))


if KIND == "globe":
    {"moon": lambda: moon((0, 0, 90)), "mars": lambda: mars((0, 0, 0)), "europa": lambda: europa((0, 0, 60)), "titan": titan, "earth": lambda: earth((0, 0, 0), 1, (0, 0, 200)), "earthfull": lambda: earth((0, 0, 0), 1, (0, 0, 100))}[WORLD]()
    # earthfull is lit from the front; the Moon page draws the phase over it
    sun((0, -1, 0.05) if WORLD == "earthfull" else (-0.75, -0.85, 0.45), 4.2)
    camera((0, -9, 0), (0, 0, 0), 142)
elif WORLD == "moon":
    # Skimming the limb with Earth above it, sunlight raking across the craters
    moon((0, 35, 70))
    earth((12, 46, 7.4), 2.3, (20, 0, 150))
    sun((-0.9, -0.1, 0.3), 6.5)
    if KIND == "hero":
        camera((0, -1.12, 1.02), (0.0, 1.2, 0.86), 30)
    else:
        camera((0.35, -1.25, 1.12), (0.42, 1.2, 0.72), 26)
elif WORLD == "mars":
    mars((0, -12, 165))
    sun((-0.95, -0.55, 0.35), 4.6)
    if KIND == "hero":
        camera((0, -3.3, 0), (0, 0, 0), 50, (-0.24, 0.05), 0)
    else:
        camera((0, -3.3, 0), (0, 0, 0), 46, (-0.1, 0.42))
elif WORLD == "europa":
    europa((10, 0, 60))
    m, nt, out = mat("jupiter")
    t = image(nt, "8k_jupiter.jpg")
    d = nt.nodes.new("ShaderNodeBsdfDiffuse")
    nt.links.new(t.outputs["Color"], d.inputs["Color"])
    nt.links.new(d.outputs[0], out.inputs["Surface"])
    sun((-0.8, -0.5, 0.3), 4.4)
    if KIND == "hero":
        sphere("jupiter", 24, (-22, 150, 42), (0, 12, 60), m)
        camera((0, -4.2, 0.1), (0, 0, 0), 50, (-0.25, 0.12))
    else:
        sphere("jupiter", 26, (22, 150, 48), (0, 12, 60), m)
        camera((0, -4.2, 0.1), (0, 0, 0), 46, (-0.05, 0.5))
elif WORLD == "titan":
    titan()
    sun((0.9, -0.42, 0.3), 4.6)
    if KIND == "hero":
        saturn((-60, 175, 31), 11, (12, 14, 0))
        camera((0, -3.9, 0), (0, 0, 0), 50, (-0.27, 0.1))
    else:
        saturn((-24, 175, 66), 9, (12, 14, 0))
        camera((0, -3.9, 0), (0, 0, 0), 46, (-0.12, 0.45))

scene.render.filepath = f"{OUT}/{SHOT}.png"
bpy.ops.render.render(write_still=True)
