# Звалище: прес, магніт, кран, конвеєр, гараж, куб брухту і робот, якого будує гравець.
import random

from lib import *


def build_machines():
    m = Model("press")  # корпус; паща зверху, вихід праворуч (+x)
    m.box(5.0, 0.5, 5.0, 0, 0.25, 0, DARK)
    for s in (-1, 1):
        m.box(0.6, 4.2, 5.0, s * 2.2, 2.3, 0, ORANGE, bevel=0.08)
        m.box(0.7, 0.35, 5.1, s * 2.2, 4.45, 0, DARK)
    m.box(4.0, 4.2, 0.6, 0, 2.3, -2.2, ORANGE)
    m.box(4.0, 1.6, 0.6, 0, 1.0, 2.2, ORANGE)
    m.box(3.8, 0.4, 0.1, 0, 1.95, 2.45, DARK)
    for k in range(8):
        m.box(0.3, 0.62, 0.06, -1.85 + k * 0.53, 1.0, 2.52, DARK if k % 2 else YELLOW, rz=0.5)
    m.box(3.8, 0.4, 3.8, 0, 0.7, 0, GREY)
    for s in (-1, 1):  # розтруб
        m.box(0.3, 1.3, 5.2, s * 2.75, 5.05, 0, STEEL, rz=s * 0.5)
        m.box(5.4, 1.3, 0.3, 0, 5.05, s * 2.75, STEEL, rx=s * 0.5)

    m = Model("press_jaw")  # одна плита: рухається до центру
    m.box(0.7, 3.0, 3.6, 0, 1.5, 0, STEEL, bevel=0.06)
    for k in range(4):
        m.box(0.3, 2.8, 0.45, 0.42, 1.5, -1.35 + k * 0.9, DARK, bevel=0.1)

    m = Model("magnet")
    m.cyl(1.5, 0.6, 0, 0.0, 0, RED, seg=14)
    m.cyl(1.3, 0.25, 0, -0.38, 0, WHITE, seg=14)
    m.cyl(0.5, 0.5, 0, 0.5, 0, DARK, seg=8)
    for s in (-1, 1):
        m.box(0.1, 1.3, 0.1, s * 0.45, 1.1, 0, STEEL, rz=-s * 0.6)

    m = Model("crane")  # щогла + стріла вздовж +x, гак на x = 8.5
    m.box(2.2, 0.6, 2.2, 0, 0.3, 0, DARK)
    for sx in (-1, 1):
        for sz in (-1, 1):
            m.box(0.22, 12.5, 0.22, sx * 0.7, 6.5, sz * 0.7, YELLOW)
    for k in range(7):
        m.box(1.5, 0.12, 0.12, 0, 1.2 + k * 1.75, 0.7, YELLOW, rz=0.75 if k % 2 else -0.75)
        m.box(0.12, 0.12, 1.5, 0.7, 1.2 + k * 1.75, 0, YELLOW, rx=0.75 if k % 2 else -0.75)
    m.box(1.8, 1.5, 1.8, 0, 13.0, 0, WHITE, bevel=0.1)
    m.box(1.4, 0.8, 0.06, 0, 13.1, 0.92, GLASS)
    for z in (0.4, -0.4):
        m.box(10.0, 0.22, 0.22, 4.6, 14.1, z, YELLOW)
    for k in range(8):
        m.box(0.12, 0.12, 1.1, 1.2 + k * 1.1, 14.1, 0, YELLOW, ry=0.5 if k % 2 else -0.5)
    m.box(3.0, 0.3, 1.2, -2.2, 14.1, 0, YELLOW)
    m.box(1.2, 1.4, 1.4, -3.2, 13.5, 0, GREY)
    m.box(0.8, 0.4, 1.1, 8.5, 13.9, 0, DARK)

    m = Model("conveyor")  # уздовж x, довжина 1 — тягнемо масштабом
    m.box(1.0, 0.2, 1.7, 0, 1.2, 0, DARK)
    for s in (-1, 1):
        m.box(1.0, 0.4, 0.14, 0, 1.25, s * 0.9, YELLOW)
        m.box(0.1, 1.1, 0.14, 0, 0.55, s * 0.8, STEEL)


def build_garage():
    m = Model("garage")  # вхід на південь (+z)
    m.box(10.0, 5.0, 0.4, 0, 2.5, -3.8, CREAM)
    for s in (-1, 1):
        m.box(0.4, 5.0, 8.0, s * 4.8, 2.5, 0, CREAM)
        m.box(1.0, 5.0, 0.4, s * 4.5, 2.5, 3.8, RED)
    m.box(10.4, 0.5, 8.4, 0, 5.2, 0, RED, bevel=0.08)
    m.box(9.4, 0.1, 7.4, 0, 5.5, 0, CREAM)
    m.box(10.0, 1.2, 0.5, 0, 4.6, 3.85, RED)
    for k in range(5):
        m.box(8.0, 0.28, 0.1, 0, 3.9 - k * 0.05, 3.5 - k * 0.35, STEEL)
    m.box(8.8, 0.06, 7.4, 0, 0.05, 0, GREY)
    m.box(3.5, 1.1, 0.8, -2.4, 0.6, -3.1, BLUE, bevel=0.05)
    m.box(1.4, 1.7, 0.8, 1.5, 0.9, -3.1, RED, bevel=0.05)
    for k in range(4):
        m.box(1.2, 0.06, 0.05, 1.5, 0.5 + k * 0.35, -2.68, STEEL)
    for k in range(3):
        m.wheel(0.5, 0.35, 4.3, 0.5, -2.4 + k * 1.1, DARK)
    # великий гайковий ключ на даху
    m.box(0.8, 0.5, 4.0, 0, 5.85, 0, STEEL, ry=0.8, bevel=0.06)
    for s in (-1, 1):
        m.cyl(1.05, 0.5, s * 1.6, 5.85, s * 1.55, STEEL, seg=8)
        m.cyl(0.5, 0.56, s * 1.75, 5.85, s * 1.7, RED, seg=6)


def build_cube():
    m = Model("cube")  # спресований брухт: білий, колір дає гра
    m.box(1.0, 1.0, 1.0, 0, 0, 0, WHITE, bevel=0.06)
    g = 0xC8C8C4
    d_ = 0x8D9090
    for (x, y, z, w, h, d, c) in (
            (0.1, 0.5, 0.1, 0.6, 0.06, 0.5, g), (-0.25, 0.5, -0.25, 0.3, 0.08, 0.35, d_),
            (0.5, 0.1, 0, 0.06, 0.5, 0.6, g), (-0.5, -0.1, 0.1, 0.06, 0.6, 0.5, g),
            (0.1, 0.0, 0.5, 0.55, 0.6, 0.06, g), (-0.28, 0.2, 0.5, 0.25, 0.3, 0.09, d_),
            (0, 0, -0.5, 0.6, 0.5, 0.06, d_)):
        m.box(w, h, d, x, y, z, c)


def build_robot():
    """Робот із брухту: ноги, тулуб, голова; рука окремо (вісь у плечі)."""
    R = random.Random(5)
    pal = (RED, BLUE, TEAL, YELLOW, ORANGE, STEEL, CREAM, MINT)

    def scrap(m, w, h, d, x, y, z, base, n, bevel=0.18):
        m.box(w, h, d, x, y, z, base, bevel=bevel)
        for _ in range(n):  # латки-панелі на гранях
            f = R.randrange(3)
            c = R.choice(pal)
            a, b = R.uniform(0.25, 0.5), R.uniform(0.25, 0.5)
            if f < 2:
                pw, ph = w * a, h * b
                m.box(pw, ph, 0.12, x + R.uniform(-1, 1) * (w - pw) * 0.42, y + R.uniform(-1, 1) * (h - ph) * 0.42,
                      z + d / 2 + R.uniform(0.02, 0.05), c, bevel=0.03)
            else:
                pd, ph = d * a, h * b
                s = R.choice((-1, 1))
                m.box(0.12, ph, pd, x + s * (w / 2 + R.uniform(0.02, 0.05)), y + R.uniform(-1, 1) * (h - ph) * 0.42,
                      z + R.uniform(-1, 1) * (d - pd) * 0.42, c, bevel=0.03)

    m = Model("robot_body")
    for s in (-1, 1):
        scrap(m, 2.2, 1.2, 3.2, s * 1.55, 0.6, 0.35, GREY, 4)  # ступні
        m.box(1.7, 0.3, 0.3, s * 1.55, 0.5, 1.98, YELLOW, bevel=0.05)
        m.cyl(0.5, 0.6, s * 1.5, 1.4, 0, DARK, seg=10)
        scrap(m, 1.5, 1.9, 1.5, s * 1.5, 2.4, 0, STEEL, 5)  # литка
        m.cyl(0.6, 1.5, s * 1.5, 3.5, 0, ORANGE, seg=10, rz=math.pi / 2)  # коліно
        scrap(m, 1.4, 1.3, 1.4, s * 1.45, 4.4, 0, STEEL, 4)
    scrap(m, 4.4, 1.1, 2.4, 0, 5.4, 0, DARK, 5)  # таз
    m.box(1.2, 0.8, 0.3, 0, 5.4, 1.3, YELLOW, bevel=0.1)
    m.cyl(1.1, 0.6, 0, 6.15, 0, DARK, seg=12)
    scrap(m, 5.4, 3.4, 3.2, 0, 8.1, 0, RED, 12, 0.3)  # тулуб
    m.cyl(0.95, 0.35, 0, 8.4, 1.75, DARK, seg=14, rx=math.pi / 2)  # серце-реактор
    m.cyl(0.7, 0.45, 0, 8.4, 1.77, LIGHT, seg=14, rx=math.pi / 2)
    for s in (-1, 1):
        for y in (6.95, 7.25):
            m.box(1.5, 0.18, 0.12, s * 1.7, y, 1.7, DARK)
        m.cyl(0.95, 0.9, s * 3.0, 9.2, 0, ORANGE, seg=12, rz=math.pi / 2)  # плече
        m.cyl(0.22, 2.0, s * 1.6, 10.4, -1.4, DARK, seg=8)  # труби за спиною
    m.cyl(0.6, 0.7, 0, 10.1, 0, DARK, seg=10)
    scrap(m, 3.4, 2.5, 2.6, 0, 11.6, 0, YELLOW, 0, 0.28)  # голова
    for s in (-1, 1):
        m.cyl(0.62, 0.3, s * 0.8, 11.95, 1.4, DARK, seg=14, rx=math.pi / 2)
        m.cyl(0.46, 0.4, s * 0.8, 11.95, 1.42, ICE, seg=14, rx=math.pi / 2)
        m.cyl(0.2, 0.46, s * 0.75, 11.95, 1.44, DARK, seg=10, rx=math.pi / 2)
        m.box(1.1, 0.2, 0.2, s * 0.8, 12.75, 1.4, DARK, rz=-s * 0.14)
        m.cyl(0.5, 0.4, s * 1.85, 11.7, 0, RED, seg=10, rz=math.pi / 2)
    m.box(1.8, 0.5, 0.16, 0, 10.85, 1.36, DARK, bevel=0.04)
    for k in range(5):
        m.box(0.24, 0.36, 0.12, -0.64 + k * 0.32, 10.85, 1.42, WHITE)
    m.cyl(0.08, 1.4, 0, 13.5, 0, STEEL, seg=6)
    m.ico(0.34, 0, 14.4, 0, RED, sub=2)

    m = Model("robot_arm")  # вісь обертання — початок координат (плече), рука вниз
    m.cyl(0.55, 0.8, 0, 0, 0, DARK, seg=10, rz=math.pi / 2)
    scrap(m, 1.1, 2.0, 1.2, 0, -1.2, 0, STEEL, 5)
    m.cyl(0.55, 1.3, 0, -2.35, 0, ORANGE, seg=10, rz=math.pi / 2)
    scrap(m, 1.3, 2.0, 1.4, 0, -3.5, 0.1, BLUE, 6)
    for s in (-1, 1):  # клешня
        m.box(0.35, 1.1, 0.8, s * 0.45, -5.0, 0.1, DARK, rz=-s * 0.15, bevel=0.06)
    m.box(1.2, 0.4, 1.0, 0, -4.6, 0.1, YELLOW, bevel=0.08)


def build_yard():
    build_machines()
    build_garage()
    build_cube()
    build_robot()
