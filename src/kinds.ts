// Усі речі, які можна причепити: ціна, вага, розміри.
import { D } from './economy';

export interface KindDef {
  id: string;
  d: number; // район, де водиться (для завдань)
  price: number;
  kg: number;
  half: number; // половина довжини (для відстані між ланками)
  r: number; // радіус зіткнення
  hitchY: number; // висота, де кріпиться трос
  models: string[];
  cap: number; // скільки копій кожного варіанта
  color: number; // колір куба після преса
}

const K = (id: string, d: number, price: number, kg: number, half: number, r: number, hitchY: number, cap: number, color: number, models = [id]): KindDef => ({ id, d, price, kg, half, r, hitchY, cap, color, models });

export const KINDS: KindDef[] = [
  K('cart', D.Suburb, 8, 20, 0.62, 0.6, 0.6, 45, 0xe5533d, ['cart_red', 'cart_blue']),
  K('bike', D.Suburb, 10, 15, 0.95, 0.55, 0.6, 50, 0xd84a3a),
  K('doghouse', D.Suburb, 13, 45, 0.7, 0.75, 0.4, 45, 0xb07a46),
  K('bath', D.Suburb, 15, 80, 0.92, 0.8, 0.55, 45, 0xe8eef2),
  K('sofa', D.Suburb, 18, 70, 0.6, 0.95, 0.4, 45, 0xf29bb5),
  K('mower', D.Suburb, 24, 120, 0.8, 0.65, 0.4, 45, 0x4a5058),
  K('cow', D.Suburb, 35, 500, 1.1, 0.8, 0.9, 40, 0xf7f7f2),
  K('car', D.City, 60, 1100, 2.15, 1.25, 0.45, 26, 0x3d7fd9, ['car_red', 'car_blue', 'car_teal', 'car_white', 'car_orange']),
  K('potty', D.City, 55, 110, 0.65, 0.75, 0.5, 40, 0x3d7fd9),
  K('taxi', D.City, 80, 1200, 2.15, 1.25, 0.45, 40, 0xf6c33b),
  K('hotdog', D.City, 90, 250, 1.0, 0.85, 0.6, 45, 0xd9a521),
  K('kiosk', D.City, 120, 400, 1.15, 1.35, 0.6, 30, 0x3fb6b2, ['kiosk_teal', 'kiosk_pink', 'kiosk_mint']),
  K('bus', D.City, 320, 7000, 4.3, 1.5, 0.7, 14, 0xe5533d),
  K('jetski', D.Port, 240, 350, 1.3, 0.7, 0.5, 50, 0x3fb6b2),
  K('boat', D.Port, 420, 1800, 2.7, 1.2, 0.5, 45, 0xf7f7f2),
  K('icevan', D.Port, 480, 1900, 2.3, 1.3, 0.5, 35, 0xf29bb5),
  K('container', D.Port, 560, 6000, 3.0, 1.45, 0.5, 26, 0xf08a3c, ['container_red', 'container_blue', 'container_orange']),
  K('duck', D.Port, 800, 900, 1.5, 1.4, 0.8, 30, 0xf6c33b),
  K('sled', D.Winter, 900, 150, 1.1, 0.6, 0.35, 45, 0x5fae4e),
  K('snowman', D.Winter, 1000, 400, 0.85, 0.85, 0.7, 45, 0xfafdff),
  K('snowmobile', D.Winter, 1400, 500, 1.4, 0.7, 0.5, 45, 0x8e5bd0),
  K('igloo', D.Winter, 1900, 3000, 1.8, 1.6, 0.5, 30, 0xcfeaf5),
  K('snowcat', D.Winter, 3000, 8000, 2.3, 1.5, 0.7, 35, 0xe5533d),
  K('tank', D.Desert, 7000, 30000, 2.6, 1.6, 0.8, 40, 0x7f8f4a),
  K('jet', D.Desert, 9500, 12000, 3.6, 1.5, 1.2, 35, 0x9aa3ad),
  K('rocket', D.Desert, 14000, 15000, 3.6, 1.2, 0.8, 35, 0xf7f7f2),
  K('ufo', D.Desert, 30000, 5000, 2.2, 2.0, 1.2, 20, 0x8fd6a5),
];
export const kindIndex = (id: string) => KINDS.findIndex((k) => k.id === id);
