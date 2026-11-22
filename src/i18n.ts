export type Lang = 'no' | 'en';

const dict = {
  title: { no: 'Stjel fra presidenten', en: 'Steal from the President' },
  subtitle: {
    no: 'Snik deg inn i villaen, stjel alt du kan, og kom deg til vogna før tiden renner ut!',
    en: 'Sneak into the villa, steal everything you can and get back to the cart before time runs out!',
  },
  howto: {
    no: 'Trykk for å gå. Trykk på en skatt for å stjele den. Unngå vaktene og ikke vekk presidenten!',
    en: 'Tap to move. Tap a valuable to steal it. Avoid the guards and don\'t wake the President!',
  },
  easy: { no: 'Lett', en: 'Easy' },
  hard: { no: 'Vanskelig', en: 'Hard' },
  free: { no: 'Gratis', en: 'Free' },
  costs: { no: 'Koster {x}', en: 'Costs {x}' },
  easyGuards: { no: '20 Snute-hunder jager deg', en: '20 Snute dogs chase you' },
  hardGuards: { no: '20 Silas jager deg', en: '20 Silases chase you' },
  w2Guards: { no: '20 Markus jager deg', en: '20 Markuses chase you' },
  world1: { no: 'World 1 · Presidentens villa', en: 'World 1 · The President\'s villa' },
  world2: { no: 'World 2 · Markus\' hus', en: 'World 2 · Markus\' house' },
  w2Name: { no: 'Markus\' hus', en: 'Markus\' house' },
  unlockFor: { no: 'Lås opp for {x}', en: 'Unlock for {x}' },
  w2Hint: {
    no: 'Ikke vekk Markus på soverommet – da blir det bossfight!',
    en: 'Don\'t wake Markus in the bedroom – that means a boss fight!',
  },
  shopW1: { no: 'World 1-butikken', en: 'World 1 shop' },
  shopW2: { no: 'World 2-butikken', en: 'World 2 shop' },
  shopW2Locked: { no: 'Lås opp World 2 for å åpne denne butikken.', en: 'Unlock World 2 to open this shop.' },
  gun: { no: 'Gun', en: 'Gun' },
  gunDesc: {
    no: 'Stunner alle i samme rom i {d} sek. I bossfighten gjør den {g} skade per skudd. {c} sek nedkjøling.',
    en: 'Stuns everyone in the same room for {d} sec. In the boss fight each shot does {g} damage. {c} sec cooldown.',
  },
  double: { no: 'Dobbel penger', en: 'Double money' },
  doubleDesc: { no: 'Alt du stjeler er verdt dobbelt, i alle verdener. For alltid.', en: 'Everything you steal is worth double, in every world. Forever.' },
  silas_skin: { no: 'Silas-skin', en: 'Silas skin' },
  silas_skinDesc: { no: 'Spill som Silas (hvit t-skjorte). Bare utseende.', en: 'Play as Silas (white tee). Looks only.' },
  markus_skin: { no: 'Markus-skin', en: 'Markus skin' },
  markus_skinDesc: { no: 'Spill som Markus. Bare utseende.', en: 'Play as Markus. Looks only.' },
  skin: { no: 'Skin', en: 'Skin' },
  skin_thief: { no: 'Tyv', en: 'Thief' },
  skin_silas: { no: 'Silas', en: 'Silas' },
  skin_markus: { no: 'Markus', en: 'Markus' },
  tabBestW2: { no: 'Beste runde (World 2)', en: 'Best run (World 2)' },
  bossStart: { no: 'Markus våknet! Dørene er låst – skyt ham!', en: 'Markus woke up! The doors are locked – shoot him!' },
  markusCaught: { no: 'Markus våknet! Uten Gun har du ingen sjanse…', en: 'Markus woke up! Without the Gun you stand no chance…' },
  markusWon: { no: 'Markus vant bossfighten!', en: 'Markus won the boss fight!' },
  bossDefeated: { no: 'Du slo Markus! Ta kortet og stikk!', en: 'You beat Markus! Grab the card and run!' },
  snuteHere: { no: 'En sjelden Snute er i huset! (1b)', en: 'A rare Snute is in the house! (1b)' },
  you2: { no: 'Du', en: 'You' },
  locked: { no: 'Låst', en: 'Locked' },
  doubleBadge: { no: 'x2 penger', en: 'x2 money' },
  play: { no: 'Spill', en: 'Play' },
  shop: { no: 'Butikk', en: 'Shop' },
  leaderboard: { no: 'Toppliste', en: 'Leaderboard' },
  back: { no: 'Tilbake', en: 'Back' },
  wallet: { no: 'Formue', en: 'Fortune' },
  nicknameTitle: { no: 'Hva heter tyven?', en: 'What is the thief called?' },
  nicknamePlaceholder: { no: 'Kallenavn', en: 'Nickname' },
  nicknameHint: { no: '2–16 tegn. Vises på topplisten.', en: '2–16 characters. Shown on the leaderboard.' },
  nicknameTaken: { no: 'Navnet er opptatt', en: 'That name is taken' },
  nicknameInvalid: { no: 'Ugyldig navn', en: 'Invalid name' },
  start: { no: 'Start', en: 'Start' },
  notEnough: { no: 'Ikke nok penger', en: 'Not enough money' },
  owned: { no: 'Eid', en: 'Owned' },
  buy: { no: 'Kjøp', en: 'Buy' },
  invisibility: { no: 'Usynlighet', en: 'Invisibility' },
  shapeshift: { no: 'Formskifte', en: 'Shapeshifting' },
  invisibilityDesc: {
    no: 'Bli usynlig i {d} sek. Vaktene ser deg ikke. {c} sek nedkjøling.',
    en: 'Turn invisible for {d} sec. Guards can\'t see you. {c} sec cooldown.',
  },
  shapeshiftDesc: {
    no: 'Forkle deg som vakt i {d} sek. Brytes hvis du stjeler. {c} sek nedkjøling.',
    en: 'Disguise yourself as a guard for {d} sec. Breaks if you steal. {c} sec cooldown.',
  },
  tabFortune: { no: 'Formue', en: 'Fortune' },
  tabBestEasy: { no: 'Beste runde (lett)', en: 'Best run (easy)' },
  tabBestHard: { no: 'Beste runde (vanskelig)', en: 'Best run (hard)' },
  empty: { no: 'Ingen her ennå', en: 'Nobody here yet' },
  loading: { no: 'Laster…', en: 'Loading…' },
  escaped: { no: 'Du slapp unna!', en: 'You got away!' },
  caught: { no: 'Du ble tatt!', en: 'You got caught!' },
  timeUp: { no: 'Tiden er ute!', en: 'Time\'s up!' },
  lootLost: { no: 'Tyvegodset ble konfiskert.', en: 'Your loot was confiscated.' },
  youStole: { no: 'Du stjal', en: 'You stole' },
  newBest: { no: 'Ny rekord!', en: 'New record!' },
  playAgain: { no: 'Spill igjen', en: 'Play again' },
  menu: { no: 'Meny', en: 'Menu' },
  quit: { no: 'Gi opp', en: 'Give up' },
  quitConfirm: { no: 'Gi opp runden? Du mister tyvegodset.', en: 'Give up this run? You will lose your loot.' },
  loot: { no: 'Tyvegods', en: 'Loot' },
  escapeHint: { no: 'Kom deg tilbake til vogna!', en: 'Get back to the cart!' },
  presidentWoke: { no: 'Presidenten våknet! ALARM!', en: 'The President woke up! ALARM!' },
  hurry: { no: '30 sekunder igjen!', en: '30 seconds left!' },
  offline: {
    no: 'Frakoblet modus: penger og toppliste lagres bare i denne nettleseren.',
    en: 'Offline mode: money and leaderboard are stored only in this browser.',
  },
  error: { no: 'Noe gikk galt', en: 'Something went wrong' },
  connecting: { no: 'Kobler til…', en: 'Connecting…' },
  you: { no: 'deg', en: 'you' },

  item_diamond: { no: 'Diamant', en: 'Diamond' },
  item_brunost: { no: 'Brunost', en: 'Brown cheese' },
  item_ostehovel: { no: 'Ostehøvel', en: 'Cheese slicer' },
  item_fiskekaker: { no: 'Fiskekaker', en: 'Fish cakes' },
  item_brus: { no: 'Bruskasse', en: 'Soda crate' },
  item_krone: { no: '1-krone', en: '1 krone coin' },
  item_pokemon: { no: 'Pokémonkort', en: 'Pokémon card' },
  item_nintendo: { no: 'Nintendo', en: 'Nintendo' },
  item_playstation: { no: 'PlayStation', en: 'PlayStation' },
  item_gta6: { no: 'GTA 6', en: 'GTA 6' },
  item_mac: { no: 'Mac', en: 'Mac' },
  item_pc: { no: 'PC', en: 'PC' },
  item_snute: { no: 'Snute', en: 'Snute' },
  item_bosscard: { no: 'Gengar & Mimikyu-kort', en: 'Gengar & Mimikyu card' },
  room_bathroom: { no: 'Bad', en: 'Bathroom' },
  room_tvroom: { no: 'TV-stue', en: 'TV room' },
  room_gaming: { no: 'Gamingrom', en: 'Gaming room' },

  room_bedroom: { no: 'Soverom', en: 'Bedroom' },
  room_kitchen: { no: 'Kjøkken', en: 'Kitchen' },
  room_pool: { no: 'Basseng', en: 'Pool' },
  room_living: { no: 'Stue', en: 'Living room' },
  room_outsidePool: { no: 'Utebasseng', en: 'Outdoor pool' },
  room_bathroom1: { no: 'Bad 1', en: 'Bathroom 1' },
  room_bathroom2: { no: 'Bad 2', en: 'Bathroom 2' },
  room_outside: { no: 'Utenfor villaen', en: 'Outside the villa' },
  room_hallway: { no: 'Gang', en: 'Hallway' },
  room_vault: { no: 'Hvelv', en: 'Vault' },
} satisfies Record<string, Record<Lang, string>>;

export type Key = keyof typeof dict;

const STORAGE_KEY = 'sftp.lang';

function detect(): Lang {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'no' || saved === 'en') return saved;
  } catch {
    /* storage unavailable */
  }
  const nav = (navigator.language || 'en').toLowerCase();
  return /^(nb|nn|no)/.test(nav) ? 'no' : 'en';
}

export let lang: Lang = detect();
const listeners: (() => void)[] = [];

export function setLang(l: Lang) {
  lang = l;
  document.documentElement.lang = l === 'no' ? 'nb' : 'en';
  try {
    localStorage.setItem(STORAGE_KEY, l);
  } catch {
    /* ignore */
  }
  listeners.forEach((fn) => fn());
}

export function onLangChange(fn: () => void) {
  listeners.push(fn);
}

export function t(key: Key, vars: Record<string, string | number> = {}): string {
  let s: string = dict[key][lang];
  for (const [k, v] of Object.entries(vars)) s = s.replace(`{${k}}`, String(v));
  return s;
}
