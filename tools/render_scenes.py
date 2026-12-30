"""Blank product scenes for Form Lab mockups. Run: blender -b -P render_scenes.py -- <scene> <out folder> [width]"""
import bpy, sys, json, math
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view as w2c
name, out = sys.argv[sys.argv.index('--') + 1:][:2]; WPX = int((sys.argv[sys.argv.index('--') + 1:] + ['1600'])[2])
bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene
def mat(n, col, rough=.6, noise=0, scale=40, metal=0, bump=0):
    m = bpy.data.materials.new(n); m.use_nodes = True; t = m.node_tree; b = t.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    if noise or bump:
        c = t.nodes.new('ShaderNodeTexCoord'); x = t.nodes.new('ShaderNodeTexNoise'); x.inputs['Scale'].default_value = scale; x.inputs['Detail'].default_value = 10; t.links.new(c.outputs['Object'], x.inputs['Vector'])
        if noise:
            r = t.nodes.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position = .3; r.color_ramp.elements[1].position = .7; r.color_ramp.elements[0].color = (*[v * (1 - noise) for v in col], 1); r.color_ramp.elements[1].color = (*[min(1, v * (1 + noise)) for v in col], 1); t.links.new(x.outputs['Fac'], r.inputs['Fac']); t.links.new(r.outputs['Color'], b.inputs['Base Color'])
        if bump:
            u = t.nodes.new('ShaderNodeBump'); u.inputs['Strength'].default_value = bump; u.inputs['Distance'].default_value = .02; t.links.new(x.outputs['Fac'], u.inputs['Height']); t.links.new(u.outputs['Normal'], b.inputs['Normal'])
    return m
def box(sz, loc, m, bev=.01, rot=(0, 0, 0), seg=4):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot); o = bpy.context.object; o.scale = sz; bpy.ops.object.transform_apply(location=False, rotation=False, scale=True); o.data.materials.append(m)
    if bev: d = o.modifiers.new('b', 'BEVEL'); d.width = bev; d.segments = seg
    bpy.ops.object.shade_smooth(); 
    try: o.data.use_auto_smooth = True
    except Exception: pass
    return o
def cam(loc, look, lens=70, fstop=0):
    c = bpy.data.cameras.new('c'); o = bpy.data.objects.new('c', c); S.collection.objects.link(o); o.location = loc; o.rotation_euler = (Vector(look) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); c.lens = lens; S.camera = o
    if fstop: c.dof.use_dof = True; c.dof.focus_distance = (Vector(look) - Vector(loc)).length; c.dof.aperture_fstop = fstop
def sun(rot, e, ang=2): l = bpy.data.lights.new('s', 'SUN'); l.energy = e; l.angle = math.radians(ang); o = bpy.data.objects.new('s', l); o.rotation_euler = [math.radians(v) for v in rot]; S.collection.objects.link(o)
def area(loc, look, sz, e): l = bpy.data.lights.new('a', 'AREA'); l.size = sz; l.energy = e; o = bpy.data.objects.new('a', l); o.location = loc; o.rotation_euler = (Vector(look) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); S.collection.objects.link(o)
def world(v, blue=1.03): w = bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (v / blue ** .5, v, v * blue, 1)
white = mat('white', (.86, .86, .85), .55, .015, 90, bump=.04); conc = mat('conc', (.12, .12, .122), .8, .22, 9, bump=.3); dark = mat('dark', (.025, .025, .028), .35)
quads = []; q = lambda o, pts: [o.matrix_world @ Vector(p) for p in pts]
if name == 'cards':
    world(.16); box((40, 40, .2), (0, 0, -.1), conc, 0); sun((46, 34, 0), 4.6, 1)
    for i in range(9): box((3.5, 2, .035), (1.55 + .012 * (i % 3), 1.0 + .01 * (i % 2), .02 + i * .038), white, .004, (0, 0, math.radians(14 + (i % 3) * .5)))
    a = box((3.5, 2, .035), (-1.55, -1.4, .02), white, .004, (0, 0, math.radians(14))); black = mat('ink', (.035, .035, .04), .5, .05, 90)
    bpy.context.view_layer.update(); f = [(-1.75, 1, .018), (1.75, 1, .018), (1.75, -1, .018), (-1.75, -1, .018)]
    quads = [(q(a, f), 1.75)]; cam((0, -5.2, 10.2), (.15, .05, 0), 42)
if name == 'box':
    world(.2); box((60, 60, .2), (0, 0, -.1), mat('grey', (.13, .13, .135), .8, .05, 30), 0); sun((52, 8, 40), 4.6, 2)
    a = box((5, 3.4, 1.5), (0, 0, .75), white, .03, (0, 0, math.radians(-24))); bpy.context.view_layer.update()
    quads = [(q(a, [(-2.5, 1.7, .75), (2.5, 1.7, .75), (2.5, -1.7, .75), (-2.5, -1.7, .75)]), 5 / 3.4)]; cam((0, -9.5, 10.5), (0, .05, .6), 52)
if name == 'wall':
    world(.34, 1.35); plaster = mat('pl', (.74, .73, .71), .9, .03, 2.5, bump=.35); box((16, .4, 6.4), (0, 0, 3.2), plaster, 0); box((60, 20, .2), (0, -9, -.1), mat('pave', (.17, .17, .17), .85, .2, 6, bump=.2), 0); box((16.6, .9, .22), (0, -.1, 6.5), dark, .01)
    for s in (-1, 1):
        box((.12, .5, 6.4), (s * 8.05, 0, 3.2), dark, .01); g = mat('glass', (.05, .06, .07), .06); box((7, .05, 6.4), (s * 11.6, .1, 3.2), g, 0)
        for k in range(3): box((.09, .16, 6.4), (s * (9.7 + k * 1.9), 0, 3.2), dark, .005)
    sun((56, 0, -48), 4.8, .8); quads = [([Vector((-5, -.2, 5.3)), Vector((5, -.2, 5.3)), Vector((5, -.2, 1.5)), Vector((-5, -.2, 1.5))], 10 / 3.8)]; cam((-2.6, -21, 1.8), (0, 0, 3.1), 38)
if name == 'laptop':
    world(.32); box((60, 60, .2), (0, 0, -.1), mat('desk', (.42, .41, .4), .45, .04, 18), 0); alu = mat('alu', (.045, .047, .052), .38, metal=.6); key = mat('key', (.012, .012, .013), .5)
    b = box((6.2, 4.3, .16), (0, 0, .1), alu, .07); 
    for r in range(5):
        for k in range(13): box((.36, .33, .03), (-2.58 + k * .43, 1.35 - r * .41, .185), key, .02, seg=2)
    box((2.3, 1.35, .008), (0, -1.35, .182), mat('pad', (.06, .062, .067), .3, metal=.5), .003)
    t = math.radians(18); L = bpy.data.objects.new('hinge', None); S.collection.objects.link(L); L.location = (0, 2.1, .16); L.rotation_euler = (-t, 0, 0)
    s = box((6.2, .1, 4.1), (0, 0, 2.05), alu, .05); s.parent = L; e = bpy.data.materials.new('scr'); e.use_nodes = True; n = e.node_tree.nodes['Principled BSDF']; n.inputs['Base Color'].default_value = (.8, .8, .8, 1); n.inputs['Roughness'].default_value = .25
    gl = box((6.0, .01, 3.9), (0, -.052, 2.06), key, .004); gl.parent = L; p = box((5.76, .012, 3.6), (0, -.058, 2.1), e, 0); p.parent = L; bpy.context.view_layer.update()
    quads = [(q(p, [(-2.88, -.007, 1.8), (2.88, -.007, 1.8), (2.88, -.007, -1.8), (-2.88, -.007, -1.8)]), 1.6)]; area((-7, -5, 9), (0, 0, 1), 4, 2200); cam((-5.2, -12.5, 5.2), (.1, .3, 1.6), 54)
if name == 'sign':
    world(.42, 1.5); box((80, 80, .2), (0, 0, -.1), mat('gr', (.13, .115, .095), .95, .4, 7, bump=.9), 0); box((40, .5, 7), (3, 7, 3.5), conc, 0); st = mat('steel', (.25, .26, .27), .45, .05, 9, metal=.8)
    for x in (-2.7, 2.7): box((.16, .16, 5.2), (x, .16, 2.6), st, .01)
    a = box((7, .1, 3.5), (0, 0, 3.35), white, .015); bpy.context.view_layer.update(); sun((54, 0, 42), 4.8, .8)
    quads = [(q(a, [(-3.5, -.051, 1.75), (3.5, -.051, 1.75), (3.5, -.051, -1.75), (-3.5, -.051, -1.75)]), 2)]; cam((4.2, -14.5, 2.1), (0, 0, 2.95), 48, 1.2)
r = S.render; r.engine = 'CYCLES'; S.cycles.device = 'CPU'; S.cycles.samples = 200 if WPX > 800 else 40; S.cycles.use_denoising = False; S.cycles.max_bounces = 5
r.resolution_x = WPX; r.resolution_y = int(WPX * 2 / 3); r.resolution_percentage = 100; r.threads_mode = 'FIXED'; r.threads = 3; r.image_settings.file_format = 'JPEG'; r.image_settings.quality = 88; r.filepath = f'{out}/{name}.jpg'
try: S.view_settings.view_transform = 'AgX'
except Exception: S.view_settings.view_transform = 'Filmic'
S.view_settings.exposure = .25
try: S.view_settings.look = 'AgX - Medium High Contrast'
except Exception: pass
bpy.context.view_layer.update()
js = [{'q': [[round(w2c(S, S.camera, p).x, 5), round(1 - w2c(S, S.camera, p).y, 5)] for p in pts], 'ar': round(ar, 4)} for pts, ar in quads]
json.dump(js, open(f'{out}/{name}.json', 'w')); bpy.ops.render.render(write_still=True)
