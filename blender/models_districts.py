# Речі й об'єкти районів: передмістя, центр, порт, зимове містечко, полігон.
from lib import *


def gable(m, w, d, y, h, color, over=0.15):
    """Двосхилий дах: гребінь уздовж z."""
    for s in (-1, 1):
        L = math.hypot(w / 2 + over, h)
        a = math.atan2(h, w / 2 + over)
        m.box(L, 0.1, d + over * 2, s * (w / 4 + over / 2), y + h / 2, 0, color, rz=-s * a)


def build_suburb():
    m = Model("bike")
    for z in (-0.6, 0.6):
        m.wheel(0.36, 0.07, 0, 0.36, z, DARK, seg=10)
        m.wheel(0.24, 0.08, 0, 0.36, z, WHITE, seg=10)
    m.box(0.08, 0.08, 0.95, 0, 0.75, 0.05, RED)
    m.box(0.07, 0.62, 0.07, 0, 0.6, -0.32, RED, rx=0.15)
    m.box(0.07, 0.75, 0.07, 0, 0.68, 0.55, RED, rx=-0.25)
    m.box(0.07, 0.07, 0.8, 0, 0.52, 0.12, RED, rx=-0.6)
    m.box(0.6, 0.07, 0.07, 0, 1.08, 0.44, DARK)
    m.box(0.22, 0.08, 0.36, 0, 0.96, -0.38, DARK)
    m.box(0.42, 0.28, 0.3, 0, 0.92, 0.8, WOOD)  # кошик

    m = Model("doghouse")
    m.box(1.2, 0.95, 1.3, 0, 0.5, 0, WOOD)
    gable(m, 1.2, 1.3, 0.95, 0.5, RED)
    m.box(0.8, 0.22, 1.28, 0, 1.05, 0, WOOD)
    m.box(0.4, 0.2, 1.28, 0, 1.24, 0, WOOD)
    m.box(0.58, 0.6, 0.06, 0, 0.36, 0.64, DARK)
    m.box(0.5, 0.14, 0.06, 0, 0.82, 0.66, CREAM)

    m = Model("sofa")
    m.box(2.1, 0.36, 0.95, 0, 0.38, 0, PINK, bevel=0.07)
    m.box(2.1, 0.75, 0.28, 0, 0.75, -0.4, PINK, bevel=0.08)
    for s in (-1, 1):
        m.box(0.28, 0.5, 0.95, s * 1.0, 0.62, 0, PINK, bevel=0.08)
        m.box(0.82, 0.18, 0.68, s * 0.43, 0.62, 0.1, CREAM, bevel=0.06)
        for z in (-0.35, 0.35):
            m.cyl(0.06, 0.22, s * 0.9, 0.1, z, BROWN, seg=6)

    m = Model("mower")
    m.box(0.9, 0.16, 1.3, 0, 0.32, 0, DARK, bevel=0.04)
    m.box(0.62, 0.4, 0.7, 0, 0.62, 0.4, RED, bevel=0.08)
    m.box(0.5, 0.12, 0.45, 0, 0.6, -0.3, DARK)
    m.box(0.5, 0.45, 0.1, 0, 0.85, -0.5, DARK, rx=0.2)
    m.cyl(0.18, 0.05, 0, 1.0, 0.06, DARK, seg=8, rx=0.6)
    for s in (-1, 1):
        m.wheel(0.2, 0.18, s * 0.46, 0.2, 0.5, DARK, seg=8)
        m.wheel(0.3, 0.22, s * 0.5, 0.3, -0.4, DARK, seg=8)
        m.box(0.12, 0.1, 0.04, s * 0.18, 0.7, 0.76, LIGHT)

    m = Model("cow")
    m.box(0.9, 0.85, 1.6, 0, 1.0, 0, WHITE, bevel=0.1)
    m.box(0.92, 0.4, 0.5, 0.01, 1.2, 0.3, DARK, bevel=0.06)
    m.box(0.92, 0.45, 0.4, -0.01, 0.95, -0.45, DARK, bevel=0.06)
    m.box(0.55, 0.55, 0.6, 0, 1.45, 1.0, WHITE, bevel=0.07)
    m.box(0.45, 0.28, 0.2, 0, 1.32, 1.34, PINK, bevel=0.05)
    for s in (-1, 1):
        for z in (-0.6, 0.6):
            m.box(0.2, 0.62, 0.2, s * 0.3, 0.31, z, WHITE)
            m.box(0.22, 0.14, 0.22, s * 0.3, 0.07, z, DARK)
        m.box(0.26, 0.12, 0.08, s * 0.38, 1.62, 0.95, DARK)
        m.box(0.07, 0.18, 0.07, s * 0.18, 1.8, 0.95, CREAM)
        m.box(0.07, 0.1, 0.03, s * 0.14, 1.55, 1.31, DARK)
    m.cyl(0.17, 0.14, 0, 0.54, -0.35, PINK, seg=6)


def build_city(build_car):
    build_car("taxi", YELLOW)
    m = models["taxi"]
    m.box(0.7, 0.24, 0.3, 0, 1.6, -0.1, WHITE, bevel=0.04)
    for s in (-1, 1):
        for k in range(6):
            m.box(0.02, 0.12, 0.2, s * 0.955, 0.72 + (k % 2) * 0.12, -1.0 + k * 0.4, DARK)

    m = Model("bus")
    m.box(2.3, 2.2, 8.4, 0, 1.6, 0, RED, bevel=0.14)
    m.box(2.34, 0.8, 7.4, 0, 1.95, -0.1, GLASS)
    m.box(2.36, 0.12, 8.2, 0, 1.3, 0, WHITE)
    m.box(1.9, 1.0, 0.06, 0, 1.85, 4.2, GLASS)
    m.box(1.5, 0.3, 0.06, 0, 2.5, 4.2, DARK)
    for k in range(7):
        m.box(2.36, 0.82, 0.1, 0, 1.95, -3.2 + k * 1.06, RED)
    for s in (-1, 1):
        m.box(0.36, 0.22, 0.06, s * 0.8, 0.95, 4.2, LIGHT)
        m.box(0.3, 0.22, 0.06, s * 0.85, 1.0, -4.2, YELLOW)
        for z in (2.7, -2.5):
            m.wheel(0.48, 0.34, s * 1.0, 0.48, z, DARK)
            m.wheel(0.25, 0.36, s * 1.0, 0.48, z, STEEL, seg=6)
    m.box(1.2, 0.2, 1.4, 0, 2.78, -1.5, WHITE, bevel=0.05)

    m = Model("potty")
    m.box(1.15, 2.0, 1.15, 0, 1.1, 0, BLUE, bevel=0.05)
    m.box(1.25, 0.16, 1.25, 0, 0.08, 0, DARK)
    m.box(1.22, 0.16, 1.22, 0, 2.16, 0, WHITE, bevel=0.05)
    m.box(0.8, 1.65, 0.05, 0, 1.05, 0.58, ICE)
    m.box(0.1, 0.1, 0.08, 0.28, 1.05, 0.62, DARK)
    m.box(0.3, 0.3, 0.04, 0, 1.55, 0.62, WHITE)
    m.cyl(0.07, 0.4, 0.4, 2.4, -0.4, STEEL, seg=6)

    m = Model("hotdog")
    m.box(1.1, 0.8, 1.8, 0, 0.8, 0, RED, bevel=0.05)
    m.box(1.14, 0.14, 1.84, 0, 1.0, 0, YELLOW)
    m.box(1.2, 0.08, 1.9, 0, 1.24, 0, STEEL)
    for s in (-1, 1):
        m.wheel(0.34, 0.12, s * 0.6, 0.34, 0.1, DARK)
        m.cyl(0.22, 1.5, s * 0.17, 1.62, 0, GOLD, seg=8, rx=math.pi / 2)
        m.ico(0.22, s * 0.17, 1.62, 0.75, GOLD)
        m.ico(0.22, s * 0.17, 1.62, -0.75, GOLD)
    m.cyl(0.18, 1.9, 0, 1.78, 0, RUST, seg=8, rx=math.pi / 2)
    m.ico(0.18, 0, 1.78, 0.95, RUST)
    m.ico(0.18, 0, 1.78, -0.95, RUST)
    for k in range(6):
        m.box(0.24, 0.07, 0.1, 0.05 * (1 if k % 2 else -1), 1.97, -0.7 + k * 0.28, YELLOW, ry=0.6 if k % 2 else -0.6)


def build_port():
    m = Model("boat")
    m.prism([(2.7, 1.5), (2.0, 0.75), (-2.3, 0.7), (-2.4, 1.5)], 1.2, WHITE)
    for s in (-1, 1):
        m.prism([(2.5, 1.5), (1.3, 0.95), (-2.35, 0.95), (-2.4, 1.5)], 0.42, WHITE, x=s * 0.72)
        m.box(0.08, 0.16, 4.0, s * 0.95, 1.5, -0.4, BLUE)
        m.wheel(0.3, 0.2, s * 0.85, 0.3, -0.6, DARK, seg=8)
    m.box(1.5, 0.06, 2.4, 0, 1.52, -1.0, WOOD)
    m.box(1.4, 0.75, 1.1, 0, 1.8, 0.4, WHITE, bevel=0.06)
    m.box(1.2, 0.45, 0.06, 0, 1.95, 0.96, GLASS)
    m.box(1.44, 0.35, 0.8, 0, 1.95, 0.35, GLASS)
    m.box(0.5, 0.9, 0.35, 0, 1.35, -2.55, DARK, bevel=0.06)
    m.box(0.7, 0.14, 4.0, 0, 0.42, 0, STEEL)
    m.cyl(0.03, 0.9, 0, 2.6, 0.2, STEEL, seg=5)
    m.box(0.02, 0.28, 0.45, 0, 2.85, -0.05, RED)

    m = Model("jetski")
    m.prism([(1.3, 0.7), (0.9, 0.25), (-1.2, 0.25), (-1.25, 0.7)], 0.8, TEAL)
    m.prism([(1.15, 0.7), (0.35, 1.05), (0.1, 0.7)], 0.55, WHITE)
    m.box(0.4, 0.22, 1.1, 0, 0.82, -0.6, DARK, bevel=0.05)
    m.box(0.8, 0.07, 0.07, 0, 1.12, 0.3, DARK)
    for s in (-1, 1):
        m.box(0.06, 0.1, 1.9, s * 0.41, 0.55, 0, ORANGE)

    for nm, c in (("container_red", RED), ("container_blue", BLUE), ("container_orange", ORANGE)):
        m = Model(nm)
        m.box(2.3, 2.3, 5.8, 0, 1.3, 0, c)
        for k in range(9):
            for s in (-1, 1):
                m.box(0.08, 2.0, 0.28, s * 1.17, 1.3, -2.5 + k * 0.625, c)
            m.box(2.0, 0.06, 0.28, 0, 2.47, -2.5 + k * 0.625, c)
        for s in (-1, 1):
            for z in (-2.85, 2.85):
                m.box(0.2, 2.4, 0.2, s * 1.1, 1.3, z, DARK)
            m.box(0.05, 2.0, 0.06, s * 0.3, 1.3, -2.93, STEEL)
        m.box(2.36, 0.14, 5.9, 0, 0.16, 0, DARK)
        m.box(1.0, 0.5, 0.04, 0, 1.6, 2.92, WHITE)

    m = Model("icevan")
    m.box(2.0, 1.75, 3.1, 0, 1.35, -0.5, CREAM, bevel=0.08)
    m.prism([(2.2, 0.45), (2.2, 1.1), (1.75, 1.25), (1.15, 2.1), (1.0, 2.1), (1.0, 0.45)], 1.96, PINK)
    slope_glass(m, (1.75, 1.25), (1.15, 2.1), 1.6, GLASS)
    m.box(2.04, 0.3, 3.14, 0, 0.75, -0.5, PINK)
    m.box(0.06, 0.8, 1.6, 1.01, 1.55, -0.6, DARK)
    for k in range(5):
        m.box(0.6, 0.05, 0.34, 1.25, 2.05, -1.28 + k * 0.34, PINK if k % 2 else WHITE, rz=0.35)
    m.cyl(0.06, 1.0, 0, 2.75, -0.6, GOLD, seg=8, r2=0.42)
    m.ico(0.5, 0, 3.4, -0.6, PINK, sub=2)
    m.ico(0.34, 0.1, 3.85, -0.6, WHITE, sub=1)
    m.ico(0.13, 0.1, 4.2, -0.6, RED, sub=1)
    for s in (-1, 1):
        m.box(0.36, 0.2, 0.05, s * 0.7, 0.85, 2.2, LIGHT)
        for z in (1.3, -1.3):
            m.wheel(0.38, 0.3, s * 0.88, 0.38, z, DARK)
            m.wheel(0.18, 0.32, s * 0.88, 0.38, z, WHITE, seg=6)

    m = Model("duck")
    m.ico(1.4, 0, 1.15, 0, YELLOW, sub=2, sy=0.8)
    m.ico(0.6, 0, 1.6, -1.15, YELLOW, sub=1, sy=0.8)
    m.ico(0.85, 0, 2.55, 0.55, YELLOW, sub=2)
    m.box(0.75, 0.16, 0.65, 0, 2.5, 1.45, ORANGE, bevel=0.06)
    m.box(0.65, 0.12, 0.5, 0, 2.34, 1.38, RED, bevel=0.05)
    for s in (-1, 1):
        m.ico(0.16, s * 0.4, 2.85, 1.2, DARK, sub=1)
        m.ico(0.7, s * 1.05, 1.35, -0.15, GOLD, sub=1, sy=0.6)


def build_winter():
    m = Model("snowman")
    m.ico(0.85, 0, 0.75, 0, SNOW, sub=2, sy=0.9)
    m.ico(0.6, 0, 1.75, 0, SNOW, sub=2)
    m.ico(0.42, 0, 2.5, 0, SNOW, sub=2)
    m.cyl(0.09, 0.5, 0, 2.5, 0.6, ORANGE, seg=6, r2=0.01, rx=math.pi / 2)
    m.cyl(0.44, 0.06, 0, 2.82, 0, DARK, seg=10)
    m.cyl(0.3, 0.45, 0, 3.05, 0, DARK, seg=10)
    m.cyl(0.31, 0.1, 0, 2.9, 0, RED, seg=10)
    m.cyl(0.5, 0.16, 0, 2.15, 0, RED, seg=10)
    m.box(0.18, 0.5, 0.08, 0.25, 1.9, 0.52, RED)
    for s in (-1, 1):
        m.ico(0.06, s * 0.16, 2.62, 0.37, DARK)
        m.box(0.8, 0.06, 0.06, s * 0.85, 1.95, 0, BROWN, rz=s * 0.5)
    for k in range(3):
        m.ico(0.07, 0, 1.5 + k * 0.22, 0.58, DARK)

    m = Model("snowmobile")
    m.prism([(1.35, 0.45), (1.1, 0.85), (0.35, 1.1), (-0.1, 0.75), (-1.3, 0.75), (-1.35, 0.4)], 0.75, PURPLE)
    m.box(0.45, 0.2, 1.1, 0, 0.88, -0.6, DARK, bevel=0.05)
    m.box(0.5, 0.4, 0.06, 0, 1.2, 0.4, GLASS, rx=-0.5)
    m.box(0.8, 0.07, 0.07, 0, 1.15, 0.15, DARK)
    m.box(0.45, 0.35, 1.7, 0, 0.25, -0.5, DARK, bevel=0.08)
    for s in (-1, 1):
        m.box(0.16, 0.06, 1.3, s * 0.48, 0.08, 0.95, ORANGE)
        m.box(0.06, 0.4, 0.06, s * 0.45, 0.3, 0.9, STEEL)
    m.box(0.3, 0.14, 0.05, 0, 0.75, 1.24, LIGHT)

    m = Model("sled")
    for s in (-1, 1):
        m.box(0.08, 0.1, 2.0, s * 0.4, 0.05, 0, RED)
        m.box(0.08, 0.5, 0.1, s * 0.4, 0.25, 1.05, RED, rx=-0.5)
        for z in (-0.6, 0.5):
            m.box(0.06, 0.35, 0.06, s * 0.4, 0.25, z, RED)
    for k in range(4):
        m.box(0.22, 0.06, 1.8, -0.36 + k * 0.24, 0.45, 0, WOOD)
    m.box(0.7, 0.6, 0.6, 0, 0.78, -0.35, GREEN, bevel=0.03)  # подарунки
    m.box(0.72, 0.62, 0.12, 0, 0.78, -0.35, YELLOW)
    m.box(0.5, 0.4, 0.5, 0.05, 0.68, 0.4, RED, bevel=0.03)
    m.box(0.52, 0.42, 0.1, 0.05, 0.68, 0.4, WHITE)

    m = Model("snowcat")
    m.box(1.9, 0.7, 3.4, 0, 1.0, 0, RED, bevel=0.06)
    m.box(1.7, 1.15, 1.5, 0, 1.85, 0.7, RED, bevel=0.08)
    m.box(1.5, 0.75, 0.06, 0, 1.95, 1.46, GLASS)
    m.box(1.74, 0.7, 1.1, 0, 1.95, 0.7, GLASS)
    m.box(1.7, 0.4, 1.5, 0, 1.45, -0.85, DARK)
    for s in (-1, 1):
        m.box(0.65, 0.75, 3.7, s * 1.2, 0.42, 0, DARK, bevel=0.16)
        for z in (-1.2, -0.4, 0.4, 1.2):
            m.wheel(0.26, 0.7, s * 1.2, 0.42, z, STEEL, seg=8)
        m.box(0.2, 0.2, 0.1, s * 0.6, 2.5, 1.3, LIGHT)
    m.box(3.2, 0.75, 0.16, 0, 0.5, 2.35, YELLOW, rx=-0.2)
    m.box(0.5, 0.18, 0.4, 0, 2.5, 0.5, ORANGE, bevel=0.04)

    m = Model("igloo")
    m.ico(1.65, 0, 0.1, 0, ICE, sub=2, sy=1.05)
    m.box(1.2, 1.1, 1.0, 0, 0.55, 1.6, ICE, bevel=0.15)
    m.box(0.7, 0.75, 0.06, 0, 0.45, 2.1, DARK)
    for k in range(7):
        a = k / 7 * math.tau
        m.box(0.5, 0.3, 0.1, math.sin(a) * 1.5, 0.6, math.cos(a) * 1.5, SNOW, ry=a)


def build_desert():
    m = Model("tank")
    m.box(2.0, 0.75, 4.2, 0, 1.0, 0, OLIVE, bevel=0.12)
    m.cyl(1.05, 0.65, 0, 1.7, -0.25, OLIVE2, seg=10, r2=0.8)
    m.cyl(0.14, 2.9, 0, 1.75, 2.0, OLIVE2, seg=8, rx=math.pi / 2)
    m.cyl(0.2, 0.4, 0, 1.75, 3.4, DARK, seg=8, rx=math.pi / 2)
    m.cyl(0.35, 0.16, 0.25, 2.08, -0.4, DARK, seg=8)
    for s in (-1, 1):
        m.box(0.65, 0.85, 4.7, s * 1.25, 0.46, 0, DARK, bevel=0.2)
        m.box(0.7, 0.1, 4.5, s * 1.25, 0.95, 0, OLIVE2)
        for z in (-1.6, -0.8, 0, 0.8, 1.6):
            m.wheel(0.3, 0.7, s * 1.25, 0.42, z, GREY, seg=8)
        m.box(0.02, 0.3, 0.3, s * 1.02, 1.1, -0.8, WHITE)

    m = Model("jet")
    m.cyl(0.7, 5.4, 0, 1.5, 0, STEEL, seg=10, rx=math.pi / 2)
    m.cyl(0.7, 1.8, 0, 1.5, 3.6, RED, seg=10, r2=0.05, rx=math.pi / 2)
    m.cyl(0.55, 0.7, 0, 1.5, -3.0, DARK, seg=10, rx=math.pi / 2)
    m.ico(0.55, 0, 2.05, 1.4, GLASS, sub=1, sy=0.8)
    for s in (-1, 1):
        m.box(2.4, 0.12, 1.5, s * 1.65, 1.4, -0.5, STEEL, ry=s * 0.35)
        m.box(0.14, 0.2, 1.8, s * 2.8, 1.4, -0.9, RED)
        m.box(1.0, 0.1, 0.8, s * 0.9, 1.5, -2.5, RED, ry=s * 0.35)
        m.wheel(0.26, 0.16, s * 0.6, 0.26, -0.8, DARK, seg=8)
        m.box(0.08, 0.7, 0.08, s * 0.6, 0.6, -0.8, STEEL)
        m.box(0.5, 0.04, 0.5, s * 1.9, 1.48, -0.5, WHITE)
    m.box(0.14, 1.4, 1.1, 0, 2.6, -2.4, RED, rx=-0.35)
    m.wheel(0.24, 0.16, 0, 0.24, 2.2, DARK, seg=8)
    m.box(0.08, 0.7, 0.08, 0, 0.6, 2.2, STEEL)

    m = Model("rocket")
    m.box(1.6, 0.3, 6.0, 0, 0.7, 0, DARK)
    for z in (2.1, -1.2, -2.2):
        for s in (-1, 1):
            m.wheel(0.4, 0.3, s * 0.8, 0.4, z, DARK, seg=8)
    m.cyl(0.8, 5.0, 0, 1.75, -0.2, WHITE, seg=12, rx=math.pi / 2)
    m.cyl(0.8, 1.9, 0, 1.75, 3.25, RED, seg=12, r2=0.06, rx=math.pi / 2)
    m.cyl(0.82, 0.4, 0, 1.75, 1.4, RED, seg=12, rx=math.pi / 2)
    m.cyl(0.82, 0.3, 0, 1.75, -1.6, RED, seg=12, rx=math.pi / 2)
    m.cyl(0.65, 0.6, 0, 1.75, -2.95, DARK, seg=12, r2=0.4, rx=math.pi / 2)
    m.ico(0.3, 0, 2.5, 0.4, GLASS, sub=1)
    for k in range(4):
        a = k / 4 * math.tau + math.pi / 4
        m.box(0.12, 0.9, 1.2, math.sin(a) * 1.05, 1.75 + math.cos(a) * 1.05, -2.3, RED, rz=-a)
    for z in (1.0, -1.0):
        m.box(1.9, 0.5, 0.3, 0, 1.1, z, YELLOW)

    m = Model("ufo")
    m.cyl(2.2, 0.5, 0, 1.55, 0, STEEL, seg=16, r2=1.3)
    m.cyl(1.2, 0.45, 0, 1.08, 0, GREY, seg=16, r2=2.2)
    m.ico(1.05, 0, 1.85, 0, MINT, sub=2, sy=0.95)
    for k in range(8):
        a = k / 8 * math.tau
        m.ico(0.2, math.sin(a) * 1.9, 1.55, math.cos(a) * 1.9, LIGHT if k % 2 else TEAL, sub=1)
    for k in range(3):
        a = k / 3 * math.tau
        m.cyl(0.07, 1.0, math.sin(a) * 1.1, 0.5, math.cos(a) * 1.1, STEEL, seg=6)
        m.cyl(0.2, 0.08, math.sin(a) * 1.1, 0.04, math.cos(a) * 1.1, DARK, seg=8)


def build_props2():
    m = Model("mailbox")
    m.box(0.1, 1.0, 0.1, 0, 0.5, 0, WOOD)
    m.box(0.36, 0.36, 0.6, 0, 1.1, 0, BLUE, bevel=0.08)
    m.box(0.04, 0.25, 0.12, 0.2, 1.3, 0.1, RED)

    m = Model("palm")
    for k in range(5):
        m.cyl(0.2 - k * 0.02, 0.85, 0.04 * k * k, 0.4 + k * 0.78, 0, BROWN if k % 2 else WOOD, seg=6, r2=0.17 - k * 0.02, rz=0.08 * k)
    for k in range(7):
        a = k / 7 * math.tau
        x, z = math.sin(a), math.cos(a)
        m.box(0.5, 0.07, 1.4, 0.7 + x * 0.65, 4.0, z * 0.65, GREEN, ry=a, rx=0.1)
        m.box(0.42, 0.07, 1.1, 0.7 + x * 1.7, 3.65, z * 1.7, GREEN2, ry=a, rx=0.65)
    for k in range(3):
        m.ico(0.16, 0.7 + math.sin(k * 2.1) * 0.22, 3.75, math.cos(k * 2.1) * 0.22, BROWN)

    m = Model("umbrella")
    m.cyl(0.05, 2.3, 0, 1.15, 0, WHITE, seg=6)
    for k in range(8):
        a = (k + 0.5) / 8 * math.tau
        m.box(0.86, 0.06, 1.15, math.sin(a) * 0.55, 2.25, math.cos(a) * 0.55, RED if k % 2 else WHITE, ry=a, rx=0.4)
    m.box(0.7, 0.08, 1.7, 0.95, 0.25, 0, TEAL)
    m.box(0.7, 0.08, 0.7, 0.95, 0.45, -0.75, TEAL, rx=0.7)

    m = Model("crate")
    m.box(1.0, 1.0, 1.0, 0, 0.5, 0, WOOD)
    for s in (-1, 1):
        for y in (0.08, 0.92):
            m.box(1.06, 0.14, 0.08, 0, y, s * 0.5, BROWN)
            m.box(0.08, 0.14, 1.06, s * 0.5, y, 0, BROWN)
        m.box(0.12, 1.15, 0.05, 0, 0.5, s * 0.51, BROWN, rz=0.75)

    m = Model("pine")
    m.cyl(0.18, 0.9, 0, 0.45, 0, BROWN, seg=6)
    for r, y, h in ((1.35, 1.35, 1.5), (1.05, 2.3, 1.35), (0.7, 3.2, 1.2)):
        m.cyl(r, h, 0, y, 0, GREEN, seg=7, r2=r * 0.25)
        m.cyl(r * 0.76, h * 0.62, 0, y + h * 0.27, 0, SNOW, seg=7, r2=r * 0.18)
    m.cyl(0.35, 0.7, 0, 4.0, 0, SNOW, seg=7, r2=0.02)

    m = Model("candy")
    for k in range(7):
        m.cyl(0.13, 0.36, 0, 0.18 + k * 0.34, 0, RED if k % 2 else WHITE, seg=8)
    for k in range(5):
        a = k / 4 * math.pi
        m.cyl(0.13, 0.36, 0, 2.5 + math.sin(a) * 0.4, 0.4 - math.cos(a) * 0.4, WHITE if k % 2 else RED, seg=8, rx=a)

    m = Model("cactus")
    m.cyl(0.3, 2.6, 0, 1.3, 0, GREEN, seg=8, r2=0.26)
    m.ico(0.27, 0, 2.6, 0, GREEN)
    for s, y in ((-1, 1.2), (1, 1.55)):
        m.cyl(0.18, 0.6, s * 0.45, y, 0, GREEN, seg=7, rz=math.pi / 2)
        m.cyl(0.18, 0.9, s * 0.7, y + 0.4, 0, GREEN2, seg=7, r2=0.15)
        m.ico(0.15, s * 0.7, y + 0.85, 0, GREEN2)
    m.ico(0.14, 0.05, 2.88, 0, PINK)

    m = Model("barrel")
    m.cyl(0.42, 1.15, 0, 0.58, 0, RED, seg=10)
    for y in (0.1, 0.58, 1.08):
        m.cyl(0.46, 0.08, 0, y, 0, DARK, seg=10)
    m.box(0.45, 0.35, 0.04, 0, 0.82, 0.42, YELLOW)
    m.box(0.45, 0.35, 0.04, 0, 0.82, -0.42, YELLOW)

    for nm, c, c2 in (("ped_a", RED, BLUE), ("ped_b", TEAL, DARK), ("ped_c", YELLOW, PURPLE), ("ped_d", PINK, GREY)):
        m = Model(nm)
        m.box(0.5, 0.62, 0.32, 0, 1.0, 0, c, bevel=0.06)
        m.ico(0.27, 0, 1.6, 0, SKIN, sub=1)
        m.box(0.46, 0.18, 0.46, 0, 1.8, -0.03, DARK if c == YELLOW else BROWN, bevel=0.05)
        for s in (-1, 1):
            m.box(0.19, 0.7, 0.24, s * 0.13, 0.35, 0, c2)
            m.box(0.13, 0.55, 0.16, s * 0.34, 1.0, 0.05, SKIN, rx=-0.3)


def build_districts(build_car):
    build_suburb()
    build_city(build_car)
    build_port()
    build_winter()
    build_desert()
    build_props2()
