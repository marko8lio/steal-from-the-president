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
  bossWon: { no: '{name} vant kampen!', en: '{name} won the fight!' },
  bossDefeated: { no: 'Du slo Markus! Ta kortet og stikk!', en: 'You beat Markus! Grab the card and run!' },
  snuteHere: { no: 'En sjelden Snute er i huset! ({x})', en: 'A rare Snute is in the house! ({x})' },
  w3Guards: { no: '20 Vivaan jager deg', en: '20 Vivaans chase you' },
  world3: { no: 'World 3 · Silas sitt hus', en: 'World 3 · Silas\' house' },
  w3Name: { no: 'Silas sitt hus', en: 'Silas\' house' },
  w3Hint: {
    no: 'Bare flammekasteren vekker Vivaan. Og hva skjer om du trykker på den røde bilen…?',
    en: 'Only the flamethrower wakes Vivaan. And what happens if you tap the red car…?',
  },
  shopW3: { no: 'World 3-butikken', en: 'World 3 shop' },
  shopW3Locked: { no: 'Lås opp World 3 for å åpne denne butikken.', en: 'Unlock World 3 to open this shop.' },
  flamethrower: { no: 'Flammekaster', en: 'Flamethrower' },
  flamethrowerDesc: {
    no: 'Stunner alle i samme rom i {d} sek, og er det eneste som vekker Vivaan. {f} skade per skudd i bossfighter. {c} sek nedkjøling.',
    en: 'Stuns everyone in the same room for {d} sec, and is the only thing that wakes Vivaan. {f} damage per shot in boss fights. {c} sec cooldown.',
  },
  energy: { no: 'Energi', en: 'Energy' },
  energyDesc: { no: 'Løp {s}x fortere i {e} sek. {c} sek nedkjøling.', en: 'Run {s}x faster for {e} sec. {c} sec cooldown.' },
  vivaan_skin: { no: 'Vivaan-skin', en: 'Vivaan skin' },
  vivaan_skinDesc: { no: 'Spill som Vivaan. Bare utseende.', en: 'Play as Vivaan. Looks only.' },
  skin_vivaan: { no: 'Vivaan', en: 'Vivaan' },
  tabBestW3: { no: 'Beste runde (World 3)', en: 'Best run (World 3)' },
  bossStartVivaan: { no: 'Vivaan våknet! Dørene er låst – brenn ham!', en: 'Vivaan woke up! The doors are locked – burn him!' },
  bossStartSnute: { no: 'En SINT Snute stormer ut!', en: 'An ANGRY Snute storms out!' },
  bossDefeatedVivaan: { no: 'Du slo Vivaan! Ta skatten og stikk!', en: 'You beat Vivaan! Grab the treasure and run!' },
  bossDefeatedSnute: { no: 'Snute ga seg! Ta pokalen (100t) og stikk!', en: 'Snute gave up! Grab the trophy (100t) and run!' },
  vivaanSleeps: { no: 'Vivaan sover tungt. Bare en flammekaster kan vekke ham.', en: 'Vivaan sleeps like a rock. Only a flamethrower can wake him.' },
  snuteNoWeapon: { no: 'Snute vil ikke åpne. Kom tilbake med et våpen!', en: 'Snute won\'t open. Come back with a weapon!' },
  snuteDone: { no: 'Snute er allerede slått. Han surmuler inne i huset.', en: 'Snute is already beaten. He is sulking inside.' },
  cantFlee: { no: 'Du kan ikke flykte midt i en kamp!', en: 'You can\'t flee in the middle of a fight!' },
  toVillage: { no: 'Du kjører til den hemmelige landsbyen…', en: 'You drive to the secret village…' },
  toHouse: { no: 'Tilbake til Silas sitt hus!', en: 'Back to Silas\' house!' },
  adminTitle: { no: 'Admin-panel', en: 'Admin panel' },
  adminPassword: { no: 'Passord', en: 'Password' },
  adminLogin: { no: 'Logg inn', en: 'Log in' },
  adminWrong: { no: 'Feil passord', en: 'Wrong password' },
  adminTooMany: { no: 'For mange forsøk. Prøv igjen om en time.', en: 'Too many tries. Try again in an hour.' },
  adminOffline: { no: 'Admin-panelet virker bare på nett.', en: 'The admin panel only works online.' },
  adminMoney: { no: 'Gi meg penger', en: 'Give me money' },
  adminUnlockAll: { no: 'Lås opp alt', en: 'Unlock everything' },
  adminResetSnute: { no: 'Sint Snute igjen', en: 'Angry Snute again' },
  adminNote: { no: 'Penger fra admin-panelet telles ikke på Formue-lista.', en: 'Money from the admin panel does not count on the Fortune leaderboard.' },
  adminDone: { no: 'Fikset!', en: 'Done!' },
  adminBadge: { no: '🛠️ Admin', en: '🛠️ Admin' },
  close: { no: 'Lukk', en: 'Close' },
  adminTokens: { no: '+10 juletokens', en: '+10 Christmas tokens' },
  xmas: { no: 'Nordpolen', en: 'The North Pole' },
  xmasTitle: { no: '🎄 Julemodus', en: '🎄 Christmas mode' },
  xmasGuards: { no: '20 alver jager deg', en: '20 elves chase you' },
  xmasHint: {
    no: 'Stjel juletokens 🎟️ og bruk dem i julelotteriet. Gratis når du har låst opp Markus\' hus.',
    en: 'Steal Christmas tokens 🎟️ and spend them in the Christmas lottery. Free once Markus\' house is unlocked.',
  },
  xmasLocked: { no: 'Lås opp Markus\' hus først', en: 'Unlock Markus\' house first' },
  daily: { no: 'Hver dag', en: 'Every day' },
  lottery: { no: 'Julelotteri', en: 'Christmas lottery' },
  lotteryDesc: {
    no: '1 juletoken per trekk. Får du en skin du allerede har, får du ikke tokenet tilbake.',
    en: '1 Christmas token per draw. If you get a skin you already have, the token is gone.',
  },
  spin: { no: 'Trekk (1 🎟️)', en: 'Draw (1 🎟️)' },
  tokens: { no: 'Juletokens', en: 'Christmas tokens' },
  noTokens: { no: 'Du har ingen juletokens', en: 'You have no Christmas tokens' },
  youWon: { no: 'Du fikk: {x}!', en: 'You got: {x}!' },
  alreadyHad: { no: 'Den hadde du fra før…', en: 'You already had that one…' },
  chance: { no: '{p} % sjanse', en: '{p} % chance' },
  skin_snowman: { no: 'Snømann', en: 'Snowman' },
  skin_present: { no: 'Gave', en: 'Present' },
  skin_santa: { no: 'Julenisse', en: 'Santa' },
  skin_elf: { no: 'Alv', en: 'Elf' },
  memory: { no: 'Slett minnet', en: 'Wipe memory' },
  elfPower: {
    no: 'Alv-skinnet: trykk 💭 (V) og alle i rommet glemmer deg i {m} sek. {c} sek nedkjøling. Virker bare med alv-skinnet på.',
    en: 'The Elf skin: press 💭 (V) and everyone in the room forgets you for {m} sec. {c} sec cooldown. Only works while wearing the Elf skin.',
  },
  advent: { no: 'Adventskalender', en: 'Advent calendar' },
  adventDesc: {
    no: 'Én luke hver dag 1.–24. desember. 30 % sjanse for en juletoken, ellers penger: alltid minst 100m, og 1 % sjanse for 100b!',
    en: 'One door a day, 1–24 December. 30 % chance of a Christmas token, otherwise money: always at least 100m, and a 1 % chance of 100b!',
  },
  adventClosed: { no: 'Kalenderen er åpen 1.–24. desember.', en: 'The calendar is open 1–24 December.' },
  adventGot: { no: 'Luke {d}: {x}!', en: 'Door {d}: {x}!' },
  adventAlready: { no: 'Du har allerede åpnet dagens luke', en: 'You already opened today\'s door' },
  streak: { no: 'Streak', en: 'Streak' },
  streakClaim: { no: 'Hent dagens streak', en: 'Claim today\'s streak' },
  streakDone: { no: 'Kom tilbake i morgen!', en: 'Come back tomorrow!' },
  streakGot: { no: '🔥 Dag {n}! +{x}', en: '🔥 Day {n}! +{x}' },
  streakInfo: {
    no: 'Hent én gang hver dag. Dag 1 gir 10m, dag 2 gir 20m … opptil 1b. Glemmer du en dag, starter du på nytt.',
    en: 'Claim once every day. Day 1 pays 10m, day 2 pays 20m … up to 1b. Miss a day and you start over.',
  },
  tabStreak: { no: 'Lengste streak', en: 'Longest streak' },
  days: { no: '{n} dager', en: '{n} days' },
  day1: { no: '1 dag', en: '1 day' },
  item_candycane: { no: 'Polkagris', en: 'Candy cane' },
  item_gingerbread: { no: 'Pepperkakemann', en: 'Gingerbread man' },
  item_gift: { no: 'Julegave', en: 'Christmas present' },
  item_goldgift: { no: 'Gullgave', en: 'Golden present' },
  item_token: { no: 'Juletoken', en: 'Christmas token' },
  room_workshop: { no: 'Alveverkstedet', en: 'Elf workshop' },
  room_listroom: { no: 'Ønskelisterommet', en: 'Christmas list room' },
  room_barn: { no: 'Låven (reinsdyr)', en: 'The barn (reindeer)' },
  room_elfhouse: { no: 'Alvenes hus', en: 'The elves\' house' },
  room_snowland: { no: 'Snølandet', en: 'Snow land' },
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
  item_backpack: { no: 'Ryggsekk', en: 'Backpack' },
  item_ipad: { no: 'iPad', en: 'iPad' },
  item_phone: { no: 'Telefon', en: 'Phone' },
  item_sushi: { no: 'Sushi', en: 'Sushi' },
  item_gomu: { no: 'Gomu Gomu-frukt', en: 'Gomu Gomu fruit' },
  item_strawhat: { no: 'Stråhatt', en: 'Straw hat' },
  item_vivaanchest: { no: 'Vivaans skattekiste', en: 'Vivaan\'s treasure chest' },
  item_cash: { no: 'Pengesekk', en: 'Money bag' },
  item_watch: { no: 'Gullklokke', en: 'Gold watch' },
  item_goldbar: { no: 'Gullbarrer', en: 'Gold bars' },
  item_trophy: { no: 'Snute-pokal', en: 'Snute trophy' },
  room_bedroom1: { no: 'Soverom 1', en: 'Bedroom 1' },
  room_bedroom2: { no: 'Soverom 2', en: 'Bedroom 2' },
  room_dining: { no: 'Spisestue', en: 'Dining area' },
  room_village: { no: 'Hemmelig landsby', en: 'Secret village' },
  room_cabin: { no: 'Hytte', en: 'Cabin' },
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
