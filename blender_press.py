"""Pixel Press. Run with Alt+P in Blender, or from the command line.

blender -b --factory-startup --python-exit-code 1 -P blender_press.py -- config.json out.blend [frames]
Each level carries row-major sRGB colours from the browser, so no external
image, add-on, driver, Python package or network connection is required.
"""
import json
import math
import sys
from pathlib import Path

import bmesh
import bpy
from mathutils import Vector

CONFIG = None


def linear(hex_color):
    values = (v / 255 for v in bytes.fromhex(hex_color.lstrip("#")))
    return tuple(v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4
                 for v in values) + (1.0,)


def key(obj, prop, value, frame, index=-1):
    if index < 0:
        setattr(obj, prop, value)
    else:
        getattr(obj, prop)[index] = value
    obj.keyframe_insert(data_path=prop, index=index, frame=frame)


def interval(obj, first, last=None):
    """Keep inactive levels out of the viewport and the render."""
    for prop in ("hide_render", "hide_viewport"):
        if first > 1:
            key(obj, prop, True, first - 1)
        key(obj, prop, False, first)
        if last is not None:
            key(obj, prop, False, last)
            key(obj, prop, True, last + 1)


def paint(name, color, rough=.35, metal=0, coat=0, flat=False):
    m = bpy.data.materials.new(name)
    if bpy.app.version < (5, 0, 0):
        m.use_nodes = True
    m.diffuse_color = linear(color)
    nodes = m.node_tree.nodes
    surface = nodes.get("Principled BSDF")
    if flat:
        shader = nodes.new("ShaderNodeEmission")
        shader.inputs[0].default_value = m.diffuse_color
        shader.location = (-120, 0)
        m.node_tree.links.new(shader.outputs[0], nodes.get("Material Output").inputs[0])
        nodes.remove(surface)
    else:
        for k, v in (("Base Color", m.diffuse_color), ("Roughness", rough),
                     ("Metallic", metal), ("Coat Weight", coat), ("Coat Roughness", .14)):
            surface.inputs[k].default_value = v
    return m


def cubes_material(kind):
    props = {"jelly": (.24, .0, .38), "matte": (.62, .0, .02), "metal": (.27, .7, .18)}
    m = paint("Pixel • " + kind, "#fc7644", *props[kind])
    tree = m.node_tree
    shader = tree.nodes.get("Principled BSDF")
    color = tree.nodes.new("ShaderNodeAttribute")
    color.location = (-510, 270)
    color.attribute_type = 'INSTANCER'
    color.attribute_name = 'PixelColor'
    tree.links.new(color.outputs["Color"], shader.inputs["Base Color"])
    tree.links.new(color.outputs["Color"], shader.inputs["Emission Color"])
    shader.inputs["Emission Strength"].default_value = .12
    return m


def setup_render(s, c):
    r = s.render
    r.engine = "CYCLES"
    s.view_settings.view_transform = "Standard"
    r.resolution_x, r.resolution_y = int(c["width"]), int(c["height"])
    r.resolution_percentage = 100
    r.fps, r.fps_base = int(c["fps"]), 1.0
    s.frame_start, s.frame_end = 1, round(float(c["seconds"]) * r.fps)
    s.cycles.samples = 4
    s.cycles.max_bounces = 3
    s.cycles.diffuse_bounces = 1
    s.cycles.glossy_bounces = 2
    s.cycles.use_denoising = True
    s.cycles.use_animated_seed = False
    r.use_persistent_data = True
    r.film_transparent = False
    # In background mode these settings affect only this process.
    if bpy.app.background and sys.platform == 'darwin':
        prefs = bpy.context.preferences.addons["cycles"].preferences
        try:
            if any(d.type == "METAL" for d in prefs.get_devices_for_type("METAL")):
                prefs.compute_device_type = 'METAL'
                for d in prefs.devices:
                    d.use = d.type == 'METAL'
                s.cycles.device = 'GPU'
                if hasattr(s.cycles, 'denoising_use_gpu'):
                    s.cycles.denoising_use_gpu = True
                    s.cycles.denoising_prefilter = "FAST"
                    if bpy.app.version >= (5, 0, 0):
                        s.cycles.denoising_quality = "FAST"
        except (RuntimeError, ValueError, TypeError):
            s.cycles.device = 'CPU'
    r.filepath = "//PixelPress.mp4"
    if hasattr(r.image_settings, 'media_type'):
        r.image_settings.media_type = 'VIDEO'
    r.image_settings.file_format = "FFMPEG"
    r.ffmpeg.format = "MPEG4"
    r.ffmpeg.codec = "H264"
    r.ffmpeg.constant_rate_factor = "HIGH"
    r.ffmpeg.audio_codec = "AAC"


class Studio:
    def __init__(self, scene, config):
        self.scene, self.c = scene, config
        self.collections = {}
        self.ivory = paint("Porcelain enamel", "#eeece7", .27, .06, .23)
        self.chrome = paint("Chrome", "#e7edf7", .16, .95)
        self.steel = paint("Brushed aluminium", "#c5d0db", .29, .72)
        self.dark = paint("Graphite", "#202229", .36, .12)
        self.gold = paint("Safety yellow", "#ffc534", .37, .0)
        self.pixels = cubes_material(config["material"])
        self.samples = {}
        self.ram = self.obj("Head", "Hydraulic press")
        self.ratio = config["width"] / config["height"]

    def obj(self, group, name, data=None, pos=(0, 0, 0), parent=None):
        if group not in self.collections:
            self.collections[group] = bpy.data.collections.new(group)
            self.scene.collection.children.link(self.collections[group])
        o = bpy.data.objects.new(name, data)
        self.collections[group].objects.link(o)
        o.parent, o.location = parent, pos
        if data is None:
            o.empty_display_size = .25
        if group in ('Head', 'Overlay'):
            o.visible_shadow = False
        if group == 'Overlay':
            o.visible_glossy = o.visible_diffuse = False
        return o

    def mesh(self, group, name, bm, mat, pos, parent, radius=0, segments=4):
        if radius:
            bmesh.ops.bevel(bm, geom=list(bm.edges), offset=radius, segments=segments,
                            affect='EDGES', profile=.5, clamp_overlap=True)
        data = bpy.data.meshes.new(name)
        bm.to_mesh(data)
        bm.free()
        data.materials.append(mat)
        o = self.obj(group, name, data, pos, parent)
        if radius:
            for face in data.polygons:
                face.use_smooth = True
            o.modifiers.new("Flat faces", "WEIGHTED_NORMAL")
        return o

    def box(self, group, name, size, pos, mat, radius=.04, parent=None):
        bm = bmesh.new()
        bmesh.ops.create_cube(bm, size=1)
        bmesh.ops.scale(bm, vec=size, verts=bm.verts[:])
        return self.mesh(group, name, bm, mat, pos, parent, radius)

    def cylinder(self, group, name, radius, depth, pos, mat, bevel=.02, parent=None, count=64):
        bm = bmesh.new()
        bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=count,
                              radius1=radius, radius2=radius, depth=depth)
        return self.mesh(group, name, bm, mat, pos, parent, bevel, 3)

    def machine(self):
        # The lower steel surface is the world z=0 contact plane.
        self.box("Base", "Foot", (5.8, 5.8, .26), (0, 0, -1.15), self.dark, .095)
        self.box("Base", "Pedestal", (6.2, 6.2, .92), (0, 0, -.64), self.ivory, .13)
        self.box("Base", "Gasket", (6.05, 6.05, .08), (0, 0, -.165), self.dark, .024)
        self.box("Base", "Anvil", (6.14, 6.14, .14), (0, 0, -.07), self.steel, .05)
        for i in range(-4, 5):
            self.box("Base", "Vent", (.23, .065, .38), (i * .36, -3.085, -.64),
                     self.dark, .032)
        h = self.ram
        self.box("Head", "Pressure plate", (6.14, 6.14, .14), (0, 0, .07), self.steel, .05, h)
        self.box("Head", "Seal", (6.04, 6.04, .08), (0, 0, .165), self.dark, .023, h)
        self.box("Head", "Casing", (6.2, 6.2, .68), (0, 0, .52), self.ivory, .112, h)
        self.cylinder("Head", "Flange", 1.20, .14, (0, 0, .91), self.steel, .046, h)
        self.cylinder("Head", "Collar", .97, .23, (0, 0, 1.04), self.dark, .05, h)
        self.cylinder("Head", "Locking ring", .98, .10, (0, 0, 1.16), self.gold, .025, h)
        self.cylinder("Head", "Piston", .72, 15, (0, 0, 8.67), self.chrome, .023, h)
        self.box("Head", "Inset", (4.99, .056, .395), (0, -3.096, .52), self.steel, .025, h)
        self.box("Head", "Warning band", (4.9, .044, .32), (0, -3.11, .52), self.dark, .02, h)
        bm = bmesh.new()
        for i in range(10):
            x = i * .48 - 2.39
            bm.faces.new([bm.verts.new((x + dx, -3.134, .52 + dz))
                          for dx, dz in ((0, -.157), (.24, -.157), (.46, .157), (.22, .157))])
        self.mesh("Head", "Stripes", bm, self.gold, (0, 0, 0), h)
        for group, z, parent in (("Head", .52, h), ("Base", -.64, None)):
            for sign in (-1, 1):
                for radius, y, mat, count in ((.114, -3.10, self.dark, 24),
                                              (.092, -3.12, self.steel, 6),
                                              (.043, -3.14, self.dark, 6)):
                    screw = self.cylinder(group, "Bolt", radius, .033,
                                          (sign * 2.75, y, z), mat, .006, parent, count)
                    screw.rotation_euler.x = math.pi / 2

    def lighting(self):
        world = bpy.data.worlds.new("Softbox")
        self.scene.world = world
        if bpy.app.version < (5, 0, 0):
            world.use_nodes = True
        bg = world.node_tree.nodes.get('Background')
        bg.inputs[0].default_value = (.78, .85, .97, 1)
        bg.inputs[1].default_value = .51
        floor = paint("Cyclorama", self.c["background"], .78)
        self.box("Studio", "Backdrop", (125, 125, .1), (0, 0, -1.33), floor, 0)
        for name, pos, target, power, size, aspect, color in (
                ("Key", (-8, -9.5, 14), (0, 0, 1.6), 1020, 7.5, .76, (1, .94, .87)),
                ("Fill", (8, -6, 6), (0, 0, 1.4), 420, 6.5, .46, (.85, .93, 1)),
                ("Top light", (5, 9, 14), (0, 0, 1.7), 730, 7, .48, (1, 1, 1))):
            data = bpy.data.lights.new(name, "AREA")
            data.energy, data.shape, data.size, data.size_y = power, "RECTANGLE", size, size * aspect
            data.color = color
            light = self.obj("Studio", name, data, pos)
            light.rotation_euler = (Vector(target) - Vector(pos)).to_track_quat('-Z', 'Y').to_euler()

    def camera(self, reveal):
        data = bpy.data.cameras.new("Portrait")
        data.type = "ORTHO"
        rig = self.obj("Camera", "Orbit")
        camera = self.obj("Camera", "Portrait", data, (0, 0, 30), rig)
        self.scene.camera = camera
        self.overlay = self.obj("Overlay", "Counter", None, (0, 0, -3), camera)
        # Keep the counter pinned to the same part of the frame during the orbit.
        for f, elevation, yaw, z, width in (
                (1, 30, 13, 2.3, 8.5), (reveal, 30, 13, 2.3, 8.5),
                (reveal + self.c["fps"] * 1.14, 90, 0, 0, 6.6)):
            key(rig, "location", (0, 0, z), f)
            key(rig, "rotation_euler", (math.radians(90 - elevation), 0, math.radians(yaw)), f)
            height = max(width / self.ratio, 10 if elevation < 90 else 7.8)
            key(data, "ortho_scale", height * max(1, self.ratio), f)
            key(self.overlay, "scale", (height * self.ratio,) * 3, f)
        if self.c["labels"]:
            self.label_ink = paint("Lettering", "#ffffff", flat=True)
            self.label_bg = paint("Counter", "#202229", flat=True)
            self.box("Overlay", "Counter backing", (.32, .102, .07),
                     (0, .39 / self.ratio, 0), self.label_bg, .034, self.overlay)

        if self.c.get("captionMask"):
            self.caption()

    def caption(self):
        # The browser rasterizes the caption. Pack the texture so even fonts
        # absent from this workstation have an identical appearance.
        import base64
        from array import array
        w, h = 960, 112
        raw = base64.b64decode(self.c["captionMask"], validate=True)
        palette = [tuple(a + (1 - a) * i / 255 for a in linear("#202229")) for i in range(256)]
        pixels = array('f')
        for row in reversed(range(h)):
            for value in raw[row * w:(row + 1) * w]:
                pixels.extend(palette[value])
        image = bpy.data.images.new("Caption", w, h, alpha=False, float_buffer=True)
        image.pixels.foreach_set(pixels)
        image.update()
        image.pack()
        y = -.37 / self.ratio
        self.box("Overlay", "Title", (.68, .102, .07), (0, y, 0),
                 paint("Title backing", "#202229", flat=True), .034, self.overlay)
        mat = paint("Caption", "#ffffff", flat=True)
        nodes = mat.node_tree.nodes
        tex = nodes.new("ShaderNodeTexImage")
        tex.image = image
        coord = nodes.new("ShaderNodeTexCoord")
        mat.node_tree.links.new(coord.outputs["Generated"], tex.inputs[0])
        mat.node_tree.links.new(tex.outputs["Color"], nodes.get("Emission").inputs[0])
        bm = bmesh.new()
        bm.faces.new([bm.verts.new((x, z, 0)) for x, z in
                      ((-.3, -.035), (.3, -.035), (.3, .035), (-.3, .035))])
        self.mesh("Overlay", "Caption", bm, mat, (0, y, .04), self.overlay)

    def label(self, n, first, last):
        if not self.c["labels"]:
            return
        text = bpy.data.curves.new(f"{n} × {n}", "FONT")
        text.body = f"{n} × {n}"
        text.align_x = text.align_y = 'CENTER'
        text.size = .064 if n < 100 else .052
        text.offset = .00135
        text.materials.append(self.label_ink)
        label = self.obj("Overlay", text.body, text, (0, .39 / self.ratio, .04), self.overlay)
        interval(label, first, last)

    def prototype(self, n):
        # Share a small set of rounded mesh prototypes among all grids.
        segments = 7 if n <= 4 else 4 if n <= 16 else 2
        if segments not in self.samples:
            bm = bmesh.new()
            bmesh.ops.create_cube(bm, size=1.0)
            bmesh.ops.bevel(bm, geom=bm.edges[:], offset=.145, segments=segments,
                            profile=.5, affect='EDGES')
            # Rings around the middle let the free sides of the jelly bow
            # outward while both contact faces stay flat against the metal.
            if segments > 2:
                for z in (-.22, 0, .22):
                    bmesh.ops.bisect_plane(
                        bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:],
                        plane_co=(0, 0, z), plane_no=(0, 0, 1), dist=1e-6)
            bmesh.ops.translate(bm, vec=(0, 0, .5), verts=bm.verts[:])
            o = self.mesh("Templates", "Candy", bm, self.pixels, (0, 0, 0), None)
            for poly in o.data.polygons:
                poly.use_smooth = True
            normals = o.modifiers.new("Round edges", "WEIGHTED_NORMAL")
            normals.weight = 30
            if segments > 2:
                o.shape_key_add(name="Rest")
                flex = o.shape_key_add(name="Bulge")
                for v in flex.data:
                    taper = 1 - .20 * (2 * v.co.z - 1) ** 2
                    v.co.x *= taper
                    v.co.y *= taper
            o.hide_viewport = o.hide_render = True
            self.samples[segments] = o
        return self.samples[segments]

    def grid(self, level, first, last):
        n = level["n"]
        cell = 5.4 / n
        data = bpy.data.meshes.new(f"{n} × {n}")
        data.from_pydata([((x + .5 - n / 2) * cell, (n / 2 - y - .5) * cell, 0)
                          for y in range(n) for x in range(n)], [], [])
        colors = data.color_attributes.new(name="PixelColor", type="FLOAT_COLOR", domain="POINT")
        colors.data.foreach_set("color", [v for color in level["colors"] for v in linear(color)])
        obj = self.obj("Mosaics", data.name, data)
        interval(obj, first, last)
        tree = bpy.data.node_groups.new(f"Press {n} × {n}", "GeometryNodeTree")
        for io in ("INPUT", "OUTPUT"):
            tree.interface.new_socket(name="Geometry", in_out=io, socket_type="NodeSocketGeometry")
        socket_in = tree.nodes.new("NodeGroupInput")
        socket_in.location = (-520, 270)
        tile = tree.nodes.new("GeometryNodeObjectInfo")
        tile.location = (-520, -20)
        tile.inputs["Object"].default_value = self.prototype(n)
        instances = tree.nodes.new("GeometryNodeInstanceOnPoints")
        instances.location = (-180, 260)
        socket_out = tree.nodes.new("NodeGroupOutput")
        socket_out.location = (100, 260)
        tree.links.new(socket_in.outputs[0], instances.inputs["Points"])
        tree.links.new(tile.outputs["Geometry"], instances.inputs["Instance"])
        tree.links.new(instances.outputs["Instances"], socket_out.inputs[0])
        obj.modifiers.new("Tile the image", "NODES").node_group = tree
        return instances.inputs["Scale"]

    def animate(self):
        fps = self.c["fps"]
        levels = self.c["levels"]
        period = (self.scene.frame_end - 2 * fps) / len(levels)
        reveal = 1 + period * len(levels)
        self.camera(reveal)
        for i, level in enumerate(levels):
            start = 1 + i * period
            final = i == len(levels) - 1
            first = round(start)
            end = None if final else round(start + period) - 1
            n = level["n"]
            self.scene.timeline_markers.new(f"{n} × {n}", frame=first)
            self.label(n, first, end)
            size = self.grid(level, first, end)
            h = max(.9, 3 / n ** .7)
            strength = self.c["strength"]
            contact = h * (.78 - .59 * strength)
            template = self.prototype(n)
            if template.data.shape_keys:
                flex = template.data.shape_keys.key_blocks["Bulge"]
                for t, power in ((0, 0), (.4, 0), (.53, 1), (.56, 1), (.7, 0),
                                 (.78, .23), (.87, 0)):
                    key(flex, "value", power * (.3 + .7 * strength), start + t * period)
            # Paired contact keys flatten Blender's automatic tangents.
            # This keeps the platen flush with the cubes throughout the stroke.
            for time, z in ((0, 5.95), (.12, 5.95), (.398, h), (.40, h), (.53, contact),
                            (.56, contact), (.70, h * 1.16), (.702, h * 1.16),
                            (.81, 5.95), (.99, 5.95)):
                key(self.ram, "location", z, start + time * period, index=2)
            cell = 5.4 / n
            for time, width, height in (
                    (0, .87, h if i == 0 else .03 * h), (.11, .86, 1.055 * h),
                    (.18, .875, .98 * h), (.27, .87, h), (.40, .87, h),
                    (.53, .93 + .058 * strength, contact), (.56, .93 + .058 * strength, contact),
                    (.70, .83, 1.11 * h), (.78, .898, .94 * h), (.86, .86, 1.03 * h),
                    (.92, .87, h), (1, .87, h)):
                key(size, "default_value", (width * cell, width * cell, height), start + time * period)
            if final:
                # The piston is above the image by the time the lens points downwards.
                interval(self.ram, 1, round(reveal + .23 * fps))
                for part in self.ram.children:
                    interval(part, 1, round(reveal + .23 * fps))
                key(self.ram, "location", 16, reveal + .24 * fps, index=2)
                key(size, "default_value", (cell * .984, cell * .984, h), reveal + fps)


def build(config, audio_path=None):
    # A new scene preserves a user's open scene when run in the text editor.
    s = bpy.data.scenes.new("Pixel Press")
    bpy.context.window.scene = s
    setup_render(s, config)
    studio = Studio(s, config)
    studio.machine()
    studio.lighting()
    studio.animate()
    if audio_path and audio_path.is_file():
        editor = s.sequence_editor_create()
        strips = editor.strips if hasattr(editor, "strips") else editor.sequences
        audio = strips.new_sound("Press", str(audio_path), 1, 1)
        audio.sound.pack()
    s.frame_set(1)
    for screen in ([bpy.context.screen] if bpy.context.screen else []):
        for area in screen.areas:
            if area.type == "VIEW_3D":
                space = area.spaces.active
                space.region_3d.view_perspective = "CAMERA"
                space.overlay.show_overlays = False
                space.shading.type = 'MATERIAL'
                space.shading.use_scene_world = True
                space.shading.use_scene_lights = True
    return s


def render_frames(s, folder):
    folder.mkdir(parents=True, exist_ok=True)
    r = s.render
    if hasattr(r.image_settings, 'media_type'):
        r.image_settings.media_type = 'IMAGE'
    r.image_settings.file_format = "PNG"
    r.image_settings.color_mode = 'RGB'
    r.image_settings.compression = 12
    r.filepath = str(folder / "####")
    def progress(scene, *unused):
        print(f"FRAME_DONE {scene.frame_current}/{scene.frame_end}", flush=True)
    bpy.app.handlers.render_write.append(progress)
    try:
        bpy.ops.render.render(animation=True, scene=s.name)
    finally:
        bpy.app.handlers.render_write.remove(progress)


def main():
    args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv and CONFIG is None else []
    if CONFIG is None:
        source = Path(args[0]).resolve() if args else Path(__file__).with_name("config.json")
        config = json.loads(source.read_text("utf-8"))
        audio_path = source.with_name("sound.wav")
    else:
        config, audio_path = CONFIG, None
    s = build(config, audio_path)
    if len(args) >= 2:
        out = Path(args[1]).resolve()
        out.parent.mkdir(parents=True, exist_ok=True)
        bpy.ops.wm.save_as_mainfile(filepath=str(out), compress=True)
    if len(args) >= 3:
        render_frames(s, Path(args[2]).resolve())


if __name__ == "__main__":
    main()
