# Генерує всі моделі «Буксира» в Blender і експортує один GLB.
#
#   D:\Blender\blender.exe -b --factory-startup --python blender/build_models.py -- src/assets/buksyr.glb [preview.png]
#
# Розміри й координати в скрипті — як у грі (three.js): x — вправо, y — вгору, z — вперед.
# Переклад у Blender: (x, y, z) → (x, −z, y); експорт glTF повертає назад.
# Кожна модель — Empty з дочірніми мешами; гра зливає їх в одну геометрію з кольорами матеріалів у вершинах.
# Один стиль на все: пласкі кольори з однієї палітри, без текстур, трохи скошені краї на великих формах.

import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
from models_districts import build_districts
from models_vehicles import build_vehicles
from models_yard import build_yard


# ---------------------------------------------------------------- речі для хвоста
def build_car(name, col):
    m = Model(name)
    body = [(2.12, 0.32), (2.14, 0.78), (1.15, 0.92), (0.55, 1.45), (-0.95, 1.48), (-1.65, 0.98),
            (-2.12, 0.92), (-2.14, 0.32)]
    m.prism(body, 1.88, col)
    m.prism([(0.95, 0.99), (0.56, 1.37), (-0.9, 1.39), (-1.44, 1.0)], 1.92, GLASS)
    slope_glass(m, (1.15, 0.92), (0.55, 1.45), 1.6, GLASS)
    slope_glass(m, (-0.95, 1.48), (-1.65, 0.98), 1.6, GLASS)
    m.box(1.96, 0.2, 0.14, 0, 0.38, 2.15, DARK)
    m.box(1.96, 0.2, 0.14, 0, 0.38, -2.15, DARK)
    for s in (-1, 1):
        m.box(0.4, 0.16, 0.05, s * 0.6, 0.66, 2.14, LIGHT)
        m.box(0.36, 0.16, 0.05, s * 0.6, 0.7, -2.15, RED)
        for z in (1.35, -1.35):
            m.wheel(0.36, 0.28, s * 0.86, 0.36, z, DARK)
            m.wheel(0.18, 0.3, s * 0.86, 0.36, z, STEEL, seg=6)


def build_cart(name, col):
    m = Model(name)
    y0, h, w, d, t = 0.55, 0.55, 0.8, 1.1, 0.05
    m.box(w, t, d, 0, y0, 0, col)  # дно
    m.box(t, h, d, -w / 2, y0 + h / 2, 0, col)
    m.box(t, h, d, w / 2, y0 + h / 2, 0, col)
    m.box(w, h, t, 0, y0 + h / 2, d / 2, col)
    m.box(w, h, t, 0, y0 + h / 2, -d / 2, col)
    for k in (-0.25, 0.0, 0.25):  # «дріт» на боках
        m.box(w + 0.02, 0.03, 0.03, 0, y0 + h * 0.5 + k * 0.6, 0, STEEL)
    m.box(0.92, 0.08, 0.08, 0, 1.2, -0.66, DARK)  # ручка
    m.box(0.05, 0.3, 0.05, -0.42, 1.05, -0.62, STEEL)
    m.box(0.05, 0.3, 0.05, 0.42, 1.05, -0.62, STEEL)
    m.box(0.66, 0.04, 0.95, 0, 0.22, 0, STEEL)  # нижня полиця
    for s in (-1, 1):
        for z in (-0.45, 0.45):
            m.box(0.04, 0.42, 0.04, s * 0.32, 0.36, z, STEEL)
            m.wheel(0.1, 0.07, s * 0.32, 0.1, z, DARK, seg=6)


def build_bath():
    m = Model("bath")
    m.box(0.95, 0.5, 1.8, 0, 0.56, 0, WHITE, bevel=0.12)
    m.box(0.74, 0.02, 1.52, 0, 0.82, 0, WATER)
    m.cyl(0.05, 0.3, 0, 0.92, -0.78, STEEL, seg=6)
    m.box(0.06, 0.06, 0.2, 0, 1.06, -0.7, STEEL)
    for s in (-1, 1):
        for z in (-0.68, 0.68):
            m.cyl(0.08, 0.3, s * 0.36, 0.15, z, GOLD, seg=6, r2=0.05)


def build_kiosk(name, col):
    m = Model(name)
    m.box(2.1, 2.0, 2.1, 0, 1.0, 0, col, bevel=0.05)
    m.box(1.6, 0.85, 0.06, 0, 1.35, 1.06, DARK)  # вікно продажу
    m.box(1.9, 0.1, 0.32, 0, 0.92, 1.18, WHITE)  # прилавок
    m.box(2.3, 0.2, 2.3, 0, 2.1, 0, WHITE, bevel=0.05)  # дах
    m.box(1.5, 0.45, 0.12, 0, 2.48, 0.75, YELLOW, bevel=0.03)  # вивіска
    for i in range(6):  # смугастий тент
        x = -1.15 + 0.23 + i * 0.38
        m.box(0.38, 0.06, 0.85, x, 1.94, 1.45, col if i % 2 else WHITE, rx=0.35)


# ---------------------------------------------------------------- об'єкти міста
def build_props():
    m = Model("lamp")
    m.cyl(0.15, 0.3, 0, 0.15, 0, DARK, seg=6, r2=0.1)
    m.cyl(0.07, 4.4, 0, 2.4, 0, DARK, seg=6)
    m.box(0.08, 0.08, 0.9, 0, 4.56, 0.42, DARK)
    m.box(0.36, 0.2, 0.52, 0, 4.48, 0.86, DARK, bevel=0.03)
    m.box(0.28, 0.05, 0.42, 0, 4.36, 0.86, LIGHT)

    m = Model("bench")
    for z in (-0.12, 0.05, 0.22):
        m.box(1.8, 0.07, 0.15, 0, 0.48, z, WOOD)
    for y in (0.7, 0.88):
        m.box(1.8, 0.13, 0.05, 0, y, -0.25, WOOD)
    for s in (-1, 1):
        m.box(0.07, 0.48, 0.5, s * 0.75, 0.24, 0.0, DARK)
        m.box(0.07, 0.5, 0.06, s * 0.75, 0.72, -0.26, DARK)

    m = Model("hydrant")
    m.cyl(0.2, 0.6, 0, 0.32, 0, RED, seg=8)
    m.cyl(0.26, 0.08, 0, 0.04, 0, RED, seg=8)
    m.cyl(0.25, 0.08, 0, 0.64, 0, RED, seg=8)
    m.cyl(0.17, 0.18, 0, 0.75, 0, RED, seg=8, r2=0.06)
    m.box(0.56, 0.13, 0.13, 0, 0.42, 0, STEEL)
    m.box(0.13, 0.13, 0.4, 0, 0.42, 0, RED)

    m = Model("bin")
    m.cyl(0.3, 0.8, 0, 0.4, 0, TEAL, seg=8, r2=0.35)
    m.cyl(0.38, 0.08, 0, 0.84, 0, DARK, seg=8)
    m.cyl(0.351, 0.08, 0, 0.6, 0, WHITE, seg=8, r2=0.355)

    m = Model("tree")
    m.cyl(0.2, 1.8, 0, 0.9, 0, BROWN, seg=6, r2=0.13)
    m.ico(1.45, 0, 2.8, 0, GREEN, sub=1, sy=0.9)
    m.ico(0.95, 0.5, 3.7, 0.2, GREEN2, sub=1)
    m.ico(0.85, -0.6, 3.25, -0.35, GREEN2, sub=1)

    m = Model("fence")
    for x in (-0.95, 0.0, 0.95):
        m.box(0.1, 1.0, 0.1, x, 0.5, 0, WHITE)
    for y in (0.38, 0.78):
        m.box(2.0, 0.1, 0.06, 0, y, 0, WHITE)

    m = Model("cone")
    m.box(0.55, 0.06, 0.55, 0, 0.03, 0, ORANGE)
    m.cyl(0.26, 0.7, 0, 0.4, 0, ORANGE, seg=8, r2=0.04)
    m.cyl(0.152, 0.1, 0, 0.45, 0, WHITE, seg=8, r2=0.12)


build_vehicles()
for nm, c in (("car_red", RED), ("car_blue", BLUE), ("car_teal", TEAL), ("car_white", WHITE), ("car_orange", ORANGE)):
    build_car(nm, c)
for nm, c in (("cart_red", RED), ("cart_blue", BLUE)):
    build_cart(nm, c)
build_bath()
for nm, c in (("kiosk_teal", TEAL), ("kiosk_pink", PINK), ("kiosk_mint", MINT)):
    build_kiosk(nm, c)
build_props()
build_districts(build_car)
build_yard()

# ---------------------------------------------------------------- експорт
os.makedirs(os.path.dirname(OUT), exist_ok=True)
# Частини моделі → один меш (матеріал = примітив); нормалі пласкі, гра рахує їх сама — так GLB утричі менший
for r in roots:
    bpy.ops.object.select_all(action="DESELECT")
    kids = list(r.children)
    for o in kids:
        o.select_set(True)
    bpy.context.view_layer.objects.active = kids[0]
    if len(kids) > 1:
        bpy.ops.object.join()
bpy.ops.object.select_all(action="SELECT")
bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", use_selection=True, export_apply=True, export_normals=False, export_texcoords=False)
print("EXPORTED", OUT, os.path.getsize(OUT), "bytes")

# ---------------------------------------------------------------- прев'ю-аркуш (усі моделі рядами)
if PREVIEW:
    cols = 10
    for i, r in enumerate(roots):
        r.location = ((i % cols) * 9, -(i // cols) * 9, 0)
    sc = bpy.context.scene
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    coll.objects.link(cam)
    cam.data.type = "ORTHO"
    cam.data.ortho_scale = 104
    cam.location = (40 + 60, -32 - 60, 62)
    cam.data.clip_end = 400
    cam.rotation_euler = (math.radians(55), 0, math.radians(45))
    sc.camera = cam
    sc.render.engine = "BLENDER_WORKBENCH"
    sc.display.shading.light = "STUDIO"
    sc.display.shading.color_type = "MATERIAL"
    sc.display.shading.show_shadows = True
    sc.render.resolution_x = 2400
    sc.render.resolution_y = 1500
    sc.render.filepath = PREVIEW
    bpy.ops.render.render(write_still=True)
    print("PREVIEW", PREVIEW)
