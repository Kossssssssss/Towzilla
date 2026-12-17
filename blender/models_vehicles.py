# Машини гравця, суперника й помічників + колеса.
from lib import *


def boom(m, post_z=-0.15, y=0.0):
    """Стріла з гаком: у всіх машин гак в одній точці (z = -2.8), туди кріпиться трос."""
    m.box(0.45, 1.1, 0.45, 0, 1.72 + y, post_z, STEEL, bevel=0.04)
    m.box(0.32, 0.32, 2.7 + (post_z + 0.15), 0, 2.15 + y * 0.5, -1.45 + (post_z + 0.15) / 2, STEEL, rx=0.22, bevel=0.03)
    m.box(0.28, 0.36, 0.28, 0, 2.28, -2.8, DARK)
    m.cyl(0.16, 0.5, 0, 2.2 + y, post_z - 0.3, RED, seg=8, rz=math.pi / 2)  # лебідка


def build_truck(name, main, accent):
    m = Model(name)
    m.box(2.0, 0.4, 5.0, 0, 0.72, 0, DARK)  # рама
    cab = [(2.6, 0.9), (2.6, 1.5), (1.8, 1.62), (1.45, 2.55), (0.2, 2.6), (0.2, 0.9)]
    m.prism(cab, 2.16, main)
    slope_glass(m, (1.8, 1.62), (1.45, 2.55), 1.8, GLASS)
    m.prism([(1.55, 1.78), (1.34, 2.38), (0.38, 2.4), (0.38, 1.78)], 2.2, GLASS)  # бокові вікна
    m.box(2.24, 0.34, 0.3, 0, 0.86, 2.62, STEEL, bevel=0.05)  # бампер
    m.box(1.4, 0.32, 0.06, 0, 1.22, 2.61, DARK)  # решітка
    for s in (-1, 1):
        m.box(0.42, 0.26, 0.06, s * 0.82, 1.24, 2.61, LIGHT)
        m.box(0.5, 0.14, 1.25, s * 1.0, 1.0, 1.65, DARK)  # арки коліс
        m.box(0.5, 0.14, 1.25, s * 1.0, 1.0, -1.55, DARK)
        m.box(0.3, 0.2, 0.06, s * 0.8, 0.98, -2.53, RED)
        m.box(0.12, 0.38, 2.5, s * 1.02, 1.38, -1.2, accent)  # борти
        m.box(0.12, 0.3, 0.12, s * 0.86, 2.72, 0.9, LIGHT)  # фари на даху
        m.cyl(0.09, 1.5, s * 0.98, 2.0, 0.06, STEEL, seg=6)  # вихлопні труби
    m.box(2.16, 0.3, 2.7, 0, 1.05, -1.15, main, bevel=0.04)  # платформа
    m.box(2.0, 0.12, 0.5, 0, 0.62, -2.6, STEEL)  # задній бампер
    m.box(1.2, 0.18, 0.4, 0, 2.69, 0.9, accent, bevel=0.04)  # мигалка
    m.box(0.5, 0.05, 1.0, 0, 1.6, 2.15, accent, rx=0.14)  # смуга на капоті
    boom(m)


def build_rod():
    """Хотрод: низький, довгий капот із відкритим двигуном, полум'я на боках."""
    m = Model("truck_rod")
    m.box(1.7, 0.35, 5.0, 0, 0.6, 0, DARK)
    m.prism([(2.5, 0.7), (2.5, 1.15), (0.7, 1.35), (0.7, 0.7)], 1.5, RED)
    m.prism([(0.75, 0.7), (0.75, 1.4), (0.5, 2.1), (-0.6, 2.1), (-0.75, 1.4), (-0.75, 0.7)], 1.9, RED)
    slope_glass(m, (0.75, 1.4), (0.5, 2.1), 1.6, GLASS)
    m.prism([(0.6, 1.45), (0.4, 2.0), (-0.5, 2.0), (-0.6, 1.45)], 1.94, GLASS)
    m.box(1.8, 0.35, 1.9, 0, 0.95, -1.65, RED, bevel=0.04)
    m.box(0.7, 0.5, 0.9, 0, 1.45, 1.5, STEEL, bevel=0.05)  # двигун
    m.box(0.5, 0.3, 0.5, 0, 1.85, 1.5, DARK, bevel=0.05)
    for s in (-1, 1):
        for k in range(3):
            m.cyl(0.07, 0.8, s * 0.65, 1.35, 1.85 - k * 0.32, STEEL, seg=6, rz=s * 0.8)
        m.prism([(2.2, 0.8), (1.0, 1.12), (1.5, 0.9), (0.5, 1.02), (1.1, 0.76)], 0.04, YELLOW, x=s * 0.78)
        m.ico(0.2, s * 0.6, 1.0, 2.55, LIGHT, sub=1)
    m.box(1.5, 0.12, 0.2, 0, 0.62, 2.6, STEEL)
    boom(m, -0.9, -0.15)


def build_monster():
    """Монстр-трак: кузов на високих ресорах."""
    m = Model("truck_monster")
    m.box(1.2, 0.35, 4.6, 0, 1.15, 0, DARK)
    for z in (1.65, -1.55):
        m.box(2.4, 0.2, 0.25, 0, 0.95, z, STEEL)
        for s in (-1, 1):
            m.cyl(0.1, 0.8, s * 0.7, 1.35, z, YELLOW, seg=6, rz=s * 0.3)
    m.prism([(2.5, 1.5), (2.45, 2.1), (1.4, 2.25), (0.9, 3.05), (-0.4, 3.05), (-0.5, 2.2), (-2.4, 2.2), (-2.4, 1.5)], 2.0, TEAL)
    slope_glass(m, (1.4, 2.25), (0.9, 3.05), 1.7, GLASS)
    m.prism([(1.15, 2.3), (0.8, 2.92), (-0.25, 2.92), (-0.3, 2.3)], 2.05, GLASS)
    for s in (-1, 1):
        m.prism([(2.3, 1.6), (0.2, 2.1), (0.9, 1.8), (-1.8, 2.05), (-0.2, 1.65)], 0.04, ORANGE, x=s * 1.02)
        m.box(0.45, 0.25, 0.06, s * 0.65, 1.85, 2.5, LIGHT)
        m.box(0.2, 0.2, 0.15, s * 0.55, 3.15, 0.6, LIGHT)
        m.box(0.2, 0.2, 0.15, s * 0.18, 3.15, 0.6, LIGHT)
    m.box(2.0, 0.3, 0.25, 0, 1.5, 2.55, DARK)
    boom(m, -0.9, 0.55)


def build_tractor():
    m = Model("truck_tractor")
    m.box(1.0, 0.8, 2.6, 0, 1.15, 1.2, GREEN, bevel=0.08)
    m.box(0.8, 0.5, 0.06, 0, 1.15, 2.52, DARK)
    m.box(1.6, 0.7, 1.7, 0, 1.2, -0.8, GREEN, bevel=0.06)
    m.box(1.5, 0.12, 1.6, 0, 2.95, -0.8, YELLOW, bevel=0.04)  # дах
    m.box(1.35, 1.35, 1.4, 0, 2.2, -0.8, GLASS)
    m.cyl(0.09, 1.1, 0.35, 2.0, 1.8, DARK, seg=6)
    for s in (-1, 1):
        for z in (-0.1, -1.5):
            m.box(0.1, 1.4, 0.1, s * 0.7, 2.2, z, GREEN)
        m.box(0.55, 0.14, 1.9, s * 1.05, 1.95, -1.2, YELLOW, bevel=0.04)  # крила
        m.box(0.24, 0.24, 0.06, s * 0.32, 1.35, 2.54, LIGHT)
    m.box(1.0, 0.3, 0.8, 0, 0.85, -2.0, DARK)
    boom(m, -1.7, 0.3)


def build_saucer():
    """Літаюча тарілка з гаком — найдорожчий «буксир»."""
    m = Model("truck_ufo")
    m.cyl(2.3, 0.45, 0, 1.35, 0, STEEL, seg=16, r2=1.5)
    m.cyl(1.4, 0.4, 0, 0.95, 0, PURPLE, seg=16, r2=2.3)
    m.ico(1.1, 0, 1.7, 0, GLASS, sub=2, sy=0.95)
    m.ico(0.5, 0, 2.55, 0.1, GREEN2, sub=1, sy=1.2)  # пілот визирає з купола
    for s in (-1, 1):
        m.ico(0.13, s * 0.2, 2.65, 0.5, DARK)
    for k in range(10):
        a = k / 10 * math.tau
        m.ico(0.16, math.sin(a) * 2.1, 1.28, math.cos(a) * 2.1, LIGHT if k % 2 else RED, sub=1)
    m.box(0.3, 0.3, 1.3, 0, 1.7, -2.1, STEEL, rx=-0.5)
    m.box(0.28, 0.36, 0.28, 0, 2.1, -2.8, DARK)


def build_wheels():
    for name, r, w_ in (("wheel", 0.5, 0.42), ("wheel_big", 0.95, 0.75)):
        w = Model(name)
        w.wheel(r, w_, 0, 0, 0, DARK, seg=12)
        w.wheel(r * 0.54, w_ + 0.03, 0, 0, 0, STEEL, seg=8)
        w.wheel(r * 0.2, w_ + 0.07, 0, 0, 0, YELLOW, seg=6)
        if r > 0.6:
            for k in range(12):  # протектор
                a = k / 12 * math.tau
                w.box(w_ + 0.04, 0.16, 0.16, 0, math.cos(a) * r, math.sin(a) * r, DARK, rx=-a)


def build_vehicles():
    build_truck("truck", YELLOW, ORANGE)
    build_truck("truck_rival", PURPLE, DARK)
    build_truck("truck_helper", GREEN2, WHITE)
    build_rod()
    build_monster()
    build_tractor()
    build_saucer()
    build_wheels()
