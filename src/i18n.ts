const UK = {
  title: 'TOWZILLA', loading: 'Буксир заводиться…',
  suburb: 'Передмістя', city: 'Центр', port: 'Порт', winter: 'Снігове містечко', desert: 'Полігон 51',
  rope: 'Трос', engine: 'Двигун', magnet: 'Магніт', press: 'Прес', nitro: 'Нітро', helper: 'Помічник',
  rope_d: 'речей у хвості', engine_d: 'км/год і тяга', magnet_d: 'м, дальність гака', press_d: 'ціна брухту', nitro_d: 'с прискорення', helper_d: 'буксирів працює на тебе',
  truck: 'Буксир', truck_rod: 'Хотрод', truck_monster: 'Монстр-трак', truck_tractor: 'Трактор', truck_ufo: 'Тарілка',
  p_speed: 'швидкість', p_pull: 'тяга', p_links: 'до хвоста', p_price: 'ціна', p_reach: 'гак',
  garage: 'Гараж', tab_up: 'Прокачка', tab_trucks: 'Машини', max: 'МАКС', choose: 'Обрати', chosen: 'За кермом',
  settings: 'Налаштування', sound: 'Звук', music: 'Музика', lang: 'Мова', reset: 'Почати спочатку', reset2: 'Точно? Натисни ще раз', close: 'Далі',
  tail: 'Хвіст', full: 'ПОВНИЙ ХВІСТ! На звалище', heavy: 'Заважко! Прокачай двигун', snapped: 'Трос порвався!',
  sold: 'ПРОДАНО', bonus: 'бонус за довжину', x2: '×2 за рекламу', robot: 'Робот', stage_done: 'Робот росте!', price_up: 'Ціна брухту +10%',
  robot_done: 'РОБОТ ОЖИВ!', robot_new: 'Будуємо наступного!', opened: 'ВІДКРИТО:', combo: 'ХАОС', looted: 'ОБЧИЩЕНО!', golden: 'ЗОЛОТО ×10!', new_truck: 'Нова машина!',
  stop_here: 'Зупинись тут', offline: 'Поки тебе не було, помічники заробили', take: 'Забрати', goal_done: 'Завдання виконано!',
  drift: 'ДРИФТ', boost: 'НІТРО', yard: 'Звалище',
  h_pc: 'WASD або стрілки: їхати. Або веди мишею, затиснувши кнопку', h_pc2: 'Пробіл: дрифт · Shift: нітро', h_touch: 'Торкнись і тягни, куди їхати',
  g_hook: 'Зачепи речі: просто торкнись їх', g_sell: 'Вези хвіст на звалище', g_buy: 'Купи прокачку в гаражі', g_smash: 'Зноси все хвостом', g_chain: 'Здай за раз речей:',
  g_open: 'Відкрий район:', g_rival: 'Протарань фіолетового суперника', g_stage: 'Здавай брухт: збудуй робота', g_drift: 'Дрифтуй, м', g_kind: 'Здай:', g_earn: 'Зароби', g_truck: 'Купи нову машину', g_all: 'Усе відкрито! Добудуй робота',
  cart: 'візки', bike: 'велосипеди', doghouse: 'будки', bath: 'ванни', sofa: 'дивани', mower: 'косарки', cow: 'корови', car: 'машини', taxi: 'таксі', hotdog: 'хотдоги', potty: 'туалети', kiosk: 'кіоски', bus: 'автобуси',
  jetski: 'гідроцикли', boat: 'човни', container: 'контейнери', icevan: 'фургони з морозивом', duck: 'каченята', sled: 'санчата', snowman: 'сніговики', snowmobile: 'снігоходи', igloo: 'іглу', snowcat: 'ратраки', tank: 'танки', jet: 'літаки', rocket: 'ракети', ufo: 'НЛО',
};
export type Key = keyof typeof UK;
const EN: Record<Key, string> = {
  title: 'TOWZILLA', loading: 'Starting the engine…',
  suburb: 'Suburbs', city: 'Downtown', port: 'Harbor', winter: 'Snow Town', desert: 'Area 51',
  rope: 'Rope', engine: 'Engine', magnet: 'Magnet', press: 'Crusher', nitro: 'Nitro', helper: 'Helper',
  rope_d: 'items in tail', engine_d: 'km/h and pull', magnet_d: 'm hook reach', press_d: 'scrap price', nitro_d: 's of boost', helper_d: 'trucks work for you',
  truck: 'Tow Truck', truck_rod: 'Hot Rod', truck_monster: 'Monster', truck_tractor: 'Tractor', truck_ufo: 'Saucer',
  p_speed: 'speed', p_pull: 'pull', p_links: 'to tail', p_price: 'price', p_reach: 'hook',
  garage: 'Garage', tab_up: 'Upgrades', tab_trucks: 'Trucks', max: 'MAX', choose: 'Select', chosen: 'Driving',
  settings: 'Settings', sound: 'Sound', music: 'Music', lang: 'Language', reset: 'Start over', reset2: 'Sure? Tap again', close: 'Continue',
  tail: 'Tail', full: 'TAIL IS FULL! To the scrapyard', heavy: 'Too heavy! Upgrade the engine', snapped: 'Rope snapped!',
  sold: 'SOLD', bonus: 'length bonus', x2: '×2 for an ad', robot: 'Robot', stage_done: 'The robot is growing!', price_up: 'Scrap price +10%',
  robot_done: 'ROBOT IS ALIVE!', robot_new: 'Let’s build another!', opened: 'UNLOCKED:', combo: 'CHAOS', looted: 'LOOTED!', golden: 'GOLD ×10!', new_truck: 'New truck!',
  stop_here: 'Stop here', offline: 'While you were away your helpers earned', take: 'Collect', goal_done: 'Goal complete!',
  drift: 'DRIFT', boost: 'NITRO', yard: 'Scrapyard',
  h_pc: 'WASD or arrows to drive. Or hold the mouse and steer', h_pc2: 'Space: drift · Shift: nitro', h_touch: 'Touch and drag where to drive',
  g_hook: 'Hook things: just touch them', g_sell: 'Tow the tail to the scrapyard', g_buy: 'Buy an upgrade in the garage', g_smash: 'Smash things with your tail', g_chain: 'Sell items in one go:',
  g_open: 'Unlock:', g_rival: 'Ram the purple rival', g_stage: 'Sell scrap to build the robot', g_drift: 'Drift, m', g_kind: 'Sell:', g_earn: 'Earn', g_truck: 'Buy a new truck', g_all: 'All unlocked! Finish the robot',
  cart: 'carts', bike: 'bikes', doghouse: 'doghouses', bath: 'bathtubs', sofa: 'sofas', mower: 'mowers', cow: 'cows', car: 'cars', taxi: 'taxis', hotdog: 'hot dogs', potty: 'porta-potties', kiosk: 'kiosks', bus: 'buses',
  jetski: 'jet skis', boat: 'boats', container: 'containers', icevan: 'ice cream vans', duck: 'giant ducks', sled: 'sleds', snowman: 'snowmen', snowmobile: 'snowmobiles', igloo: 'igloos', snowcat: 'snowcats', tank: 'tanks', jet: 'jets', rocket: 'rockets', ufo: 'UFOs',
};

export type Lang = 'uk' | 'en';
let cur: Record<Key, string> = EN;
export let lang: Lang = 'en';
export function setLang(l: Lang | ''): void {
  lang = l || (navigator.language.toLowerCase().startsWith('uk') ? 'uk' : 'en');
  cur = lang === 'uk' ? UK : EN;
  document.documentElement.lang = lang;
  document.title = cur.title;
}
export const t = (k: Key) => cur[k];
