# Спільне для всіх моделей: палітра, матеріали, клас Model.
import bpy
import bmesh
import math
import os
import sys
from mathutils import Matrix

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.abspath(argv[0]) if argv else os.path.join(HERE, "..", "src", "assets", "buksyr.glb")
PREVIEW = os.path.abspath(argv[1]) if len(argv) > 1 else None

for o in list(bpy.data.objects):
    bpy.data.objects.remove(o, do_unlink=True)
coll = bpy.context.scene.collection

# ---------------------------------------------------------------- палітра (та сама, що в src/palette.ts)
YELLOW = 0xF6C33B
ORANGE = 0xF08A3C
RED = 0xE5533D
BLUE = 0x3D7FD9
TEAL = 0x3FB6B2
MINT = 0x8FD6A5
PINK = 0xF29BB5
CREAM = 0xF6ECD9
WHITE = 0xF7F7F2
DARK = 0x2C3238
STEEL = 0x9AA3AD
GLASS = 0x6FB7D9
WATER = 0x9FD8EE
WOOD = 0xB07A46
BROWN = 0x7A5232
GREEN = 0x5FAE4E
GREEN2 = 0x7CC45E
LIGHT = 0xFFF1B0
GOLD = 0xD9A521
PURPLE = 0x8E5BD0
SKIN = 0xF2C094
OLIVE = 0x7F8F4A
OLIVE2 = 0x66743A
ICE = 0xCFEAF5
SNOW = 0xFAFDFF
GREY = 0x6C757E
RUST = 0xC06A3A


def lin(h):
    c = [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255]
    return [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c]


_mats = {}


def M(h):
    if h in _mats:
        return _mats[h]
    m = bpy.data.materials.new(f"c{h:06x}")
    c = lin(h)
    try:
        m.use_nodes = True
    except Exception:
        pass
    bsdf = m.node_tree.nodes.get("Principled BSDF") if m.node_tree else None
    if bsdf:
        bsdf.inputs["Base Color"].default_value = (*c, 1.0)
        bsdf.inputs["Roughness"].default_value = 0.8
    m.diffuse_color = (*c, 1.0)
    _mats[h] = m
    return m


# ---------------------------------------------------------------- перетворення (координати гри → Blender)
def T(x, y, z):
    return Matrix.Translation((x, -z, y))


def RY(a):  # поворот навколо «вгору»
    return Matrix.Rotation(a, 4, "Z")


def RX(a):  # нахил уперед-назад (вісь x гри)
    return Matrix.Rotation(a, 4, "X")


def RZ(a):  # крен (вісь z гри = −Y Blender)
    return Matrix.Rotation(-a, 4, "Y")


roots = []
models = {}


class Model:
    def __init__(self, name):
        e = bpy.data.objects.new(name, None)
        coll.objects.link(e)
        self.root = e
        self.name = name
        self.n = 0
        roots.append(e)
        models[name] = self

    def _put(self, bm, color, mat):
        bmesh.ops.transform(bm, matrix=mat, verts=bm.verts)
        me = bpy.data.meshes.new(f"{self.name}_{self.n}")
        self.n += 1
        bm.normal_update()
        bm.to_mesh(me)
        bm.free()
        me.materials.append(M(color))
        o = bpy.data.objects.new(me.name, me)
        coll.objects.link(o)
        o.parent = self.root
        return self

    @staticmethod
    def _rot(ry, rx, rz):
        return RY(ry) @ RX(rx) @ RZ(rz)

    def box(self, w, h, d, x, y, z, color, ry=0.0, rx=0.0, rz=0.0, bevel=0.0):
        bm = bmesh.new()
        bmesh.ops.create_cube(bm, size=1.0)
        bmesh.ops.transform(bm, matrix=Matrix.Diagonal((w, d, h, 1)), verts=bm.verts)
        if bevel:
            bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, segments=1, affect="EDGES")
        return self._put(bm, color, T(x, y, z) @ self._rot(ry, rx, rz))

    def cyl(self, r, h, x, y, z, color, seg=8, r2=None, ry=0.0, rx=0.0, rz=0.0):
        """Циліндр/конус уздовж «вгору», центр у (x, y, z)."""
        bm = bmesh.new()
        bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=seg, radius1=r,
                              radius2=r if r2 is None else r2, depth=h)
        return self._put(bm, color, T(x, y, z) @ self._rot(ry, rx, rz))

    def wheel(self, r, w, x, y, z, color, seg=10):
        bm = bmesh.new()
        bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=seg, radius1=r, radius2=r, depth=w)
        return self._put(bm, color, T(x, y, z) @ Matrix.Rotation(math.pi / 2, 4, "Y"))

    def ico(self, r, x, y, z, color, sub=1, sy=1.0):
        bm = bmesh.new()
        bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=r)
        bmesh.ops.transform(bm, matrix=Matrix.Diagonal((1, 1, sy, 1)), verts=bm.verts)
        return self._put(bm, color, T(x, y, z))

    def prism(self, pts, w, color, x=0.0):
        """Бічний профіль [(z, y), ...] (проти годинникової, якщо дивитися справа), видавлений по ширині w."""
        bm = bmesh.new()
        vs = [bm.verts.new((x - w / 2, -z, y)) for (z, y) in pts]
        f = bm.faces.new(vs)
        r = bmesh.ops.extrude_face_region(bm, geom=[f])
        nv = [e for e in r["geom"] if isinstance(e, bmesh.types.BMVert)]
        bmesh.ops.translate(bm, vec=(w, 0, 0), verts=nv)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
        return self._put(bm, color, Matrix())


def slope_glass(m, a, b, width, color, out=0.025, thick=0.04, inset=0.08):
    """Тонка пластина скла на похилій грані профілю між точками a=(z,y) і b=(z,y)."""
    (z0, y0), (z1, y1) = a, b
    dz, dy = z1 - z0, y1 - y0
    ln = math.hypot(dz, dy)
    nz, ny = dy / ln, -dz / ln  # нормаль назовні (профіль іде за годинниковою стрілкою зверху)
    if nz * (z0 + z1) < 0:
        nz, ny = -nz, -ny
    cz, cy = (z0 + z1) / 2 + nz * out, (y0 + y1) / 2 + ny * out
    ang = math.atan2(dz, dy)  # відхилення від вертикалі
    m.box(width, ln - inset, thick, 0, cy, cz, color, rx=ang)
