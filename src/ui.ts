import type Phaser from 'phaser';
import {
  backend,
  BackendError,
  lootValue,
  osloDate,
  owns,
  shopWorld,
  type AdminGrant,
  type BoardKind,
  type ItemCounts,
  type Player,
} from './backend';
import { t, lang, setLang, onLangChange, type Key } from './i18n';
import { money, clock } from './format';
import { sfx, toggleMute, isMuted, unlockAudio } from './audio';
import { bus } from './world';
import {
  ABILITY_COOLDOWN,
  ABILITY_DURATION,
  ENERGY_DURATION,
  ENERGY_SPEED,
  ENTRY_FEE,
  FLAME_DAMAGE,
  GUN_DAMAGE,
  ITEMS,
  LOTTERY_ODDS,
  MEMORY_DURATION,
  XMAS_SKINS,
  streakReward,
  SHOP_PRICES,
  SKIN_SPRITE,
  SPECIAL_ITEMS,
  abilityDuration,
  price,
  worldOf,
  type Ability,
  type Level,
  type Purchase,
  type Skin,
  type XmasSkin,
} from './config';
import type { EndReason, GameStart, HudState } from './scenes/GameScene';

type Child = Node | string | null | undefined | false;

function h(tag: string, props: Record<string, unknown> = {}, ...children: Child[]): HTMLElement {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2).toLowerCase(), v as EventListener);
    else if (k === 'class') el.className = String(v);
    else el.setAttribute(k, String(v));
  }
  for (const c of children) if (c !== null && c !== undefined && c !== false) el.append(c);
  return el;
}

const ABILITIES: Ability[] = ['invisibility', 'shapeshift', 'gun', 'flamethrower', 'energy', 'memory'];
const ABILITY_ICON: Record<Ability, string> = { invisibility: '👻', shapeshift: '🎭', gun: '🔫', flamethrower: '🔥', energy: '⚡', memory: '💭' };
const ABILITY_KEY: Record<Ability, string> = { invisibility: 'Q', shapeshift: 'E', gun: 'R', flamethrower: 'F', energy: 'C', memory: 'V' };
const SHOP_ICON: Partial<Record<Purchase, string>> = { double: '💰', ...ABILITY_ICON };
const SKINS: Skin[] = ['thief', 'silas', 'markus', 'vivaan', 'snowman', 'present', 'santa', 'elf'];
const SKIN_KEY = 'sftp.skin';
const SKIN_ITEM: Partial<Record<Purchase, Skin>> = { silas_skin: 'silas', markus_skin: 'markus', vivaan_skin: 'vivaan' };

const ownsSkin = (p: Player, s: Skin) =>
  ({
    thief: true,
    silas: p.hasSilasSkin,
    markus: p.hasMarkusSkin,
    vivaan: p.hasVivaanSkin,
    snowman: p.hasSnowmanSkin,
    present: p.hasPresentSkin,
    santa: p.hasSantaSkin,
    elf: p.hasElfSkin,
  })[s];

/** Cheapest to most expensive valuable lying around in a level (boss drops, Snute and tokens left out). */
function valueRange(l: Level) {
  const items = ITEMS[worldOf(l)].filter((i) => !SPECIAL_ITEMS.includes(i) && price(l, i) > 0).map((i) => price(l, i));
  return `${money(Math.min(...items))} – ${money(Math.max(...items))}`;
}

export class UI {
  private root = document.getElementById('ui')!;
  private screen = h('div', { class: 'screen' });
  private hud = h('div', { class: 'hud hidden' });
  private toastEl = h('div', { class: 'toast' });
  private adminEl = h('div', { class: 'modal hidden' });
  private player: Player | null = null;
  private lastLevel: Level = 'easy';
  private runId: string | null = null;
  private busy = false;
  private render: () => void = () => {};
  private skin: Skin = (() => {
    try {
      return (localStorage.getItem(SKIN_KEY) as Skin) || 'thief';
    } catch {
      return 'thief';
    }
  })();

  // HUD parts
  private hudTime = h('span', { class: 'hud-time' });
  private hudLoot = h('span', { class: 'hud-loot' });
  private hudRoom = h('span', { class: 'hud-room' });
  private bossBar = h('div', { class: 'boss-bar hidden' });
  private abilityBar = h('div', { class: 'abilities' });
  private abilityButtons: Partial<Record<Ability, { btn: HTMLElement; cd: HTMLElement }>> = {};

  constructor(private game: Phaser.Game) {
    this.root.append(this.screen, this.hud, this.adminEl, this.toastEl);
    this.buildHud();
    onLangChange(() => this.render());
    bus.on('hud', (s: HudState) => this.updateHud(s));
    bus.on('toast', (key: Key, vars?: Record<string, string | number>) => this.toast(t(key, vars)));
    bus.on('admin-open', () => this.showAdmin());
    bus.on('run-end', (e: { reason: EndReason; items: ItemCounts; loot: number }) => void this.onRunEnd(e));
    document.addEventListener('pointerdown', unlockAudio, { capture: true });
  }

  async start() {
    this.show(() => [h('div', { class: 'panel center' }, h('h1', {}, t('title')), h('p', {}, t('connecting')))]);
    try {
      this.player = await backend.init();
      if (this.player) this.showMenu();
      else this.showNickname();
    } catch (e) {
      console.error(e);
      this.show(() => [
        h(
          'div',
          { class: 'panel center' },
          h('h1', {}, t('title')),
          h('p', { class: 'error' }, t('error')),
          h('button', { class: 'btn', onclick: () => location.reload() }, '↻'),
        ),
      ]);
    }
  }

  // ------------------------------------------------------------ helpers

  private show(build: () => Child[]) {
    this.render = () => {
      this.screen.replaceChildren(...(build().filter(Boolean) as (Node | string)[]));
    };
    this.screen.classList.remove('hidden');
    this.render();
  }

  /** Pixel-art icon from one of the game's generated textures. */
  private texIcon(key: string, cls = 'item-icon'): HTMLElement {
    const img = h('img', { class: cls, alt: '' }) as HTMLImageElement;
    const src = this.game.textures.getBase64(key);
    if (src) img.src = src;
    return img;
  }

  private langButtons(): HTMLElement {
    return h(
      'div',
      { class: 'corner-buttons' },
      h('button', { class: 'icon-btn', title: 'Language', onclick: () => setLang(lang === 'no' ? 'en' : 'no') }, lang === 'no' ? '🇬🇧 EN' : '🇳🇴 NO'),
      this.muteButton(),
    );
  }

  private muteButton(): HTMLElement {
    const b = h('button', { class: 'icon-btn', title: 'Sound' }, isMuted() ? '🔇' : '🔊');
    b.addEventListener('click', () => {
      toggleMute();
      b.textContent = isMuted() ? '🔇' : '🔊';
    });
    return b;
  }

  private wallet(label = `${this.player!.nickname} · ${t('wallet')}`) {
    const p = this.player!;
    return h(
      'div',
      { class: 'wallet' },
      h(
        'span',
        {},
        label,
        p.hasDouble ? h('span', { class: 'badge' }, t('doubleBadge')) : null,
        p.isAdmin ? h('span', { class: 'badge admin' }, t('adminBadge')) : null,
      ),
      h('strong', {}, `💰 ${money(p.money)}`),
    );
  }

  private currentSkin(): Skin {
    return this.player && ownsSkin(this.player, this.skin) ? this.skin : 'thief';
  }

  private setSkin(s: Skin) {
    this.skin = s;
    try {
      localStorage.setItem(SKIN_KEY, s);
    } catch {
      /* ignore */
    }
    sfx.click();
    this.render();
  }

  // ------------------------------------------------------------ screens

  private showNickname(error?: string) {
    let value = this.player?.nickname ?? '';
    this.show(() => {
      const input = h('input', {
        class: 'input',
        maxlength: 16,
        placeholder: t('nicknamePlaceholder'),
        autocomplete: 'off',
        value,
        oninput: (e: Event) => (value = (e.target as HTMLInputElement).value),
      }) as HTMLInputElement;
      const submit = async (e: Event) => {
        e.preventDefault();
        if (this.busy) return;
        this.busy = true;
        try {
          this.player = await backend.setNickname(value.trim());
          sfx.buy();
          this.showMenu();
        } catch (err) {
          const code = err instanceof BackendError ? err.code : 'other';
          this.showNickname(code === 'nickname_taken' ? t('nicknameTaken') : code === 'nickname_invalid' ? t('nicknameInvalid') : t('error'));
        } finally {
          this.busy = false;
        }
      };
      setTimeout(() => input.focus(), 50);
      return [
        this.langButtons(),
        h(
          'form',
          { class: 'panel center', onsubmit: submit },
          h('div', { class: 'crown' }, '👑'),
          h('h1', {}, t('title')),
          h('h2', {}, t('nicknameTitle')),
          input,
          h('p', { class: error ? 'error' : 'hint' }, error ?? t('nicknameHint')),
          h('button', { class: 'btn primary', type: 'submit' }, t('start')),
        ),
      ];
    });
  }

  private showMenu() {
    this.ensureTitleScene();
    this.show(() => {
      const p = this.player!;
      const levelCard = (l: Level) => {
        const fee = ENTRY_FEE[l];
        const canPay = p.money >= fee;
        const guards = t(`${l}Guards`);
        return h(
          'button',
          {
            class: `diff-card ${l}${canPay ? '' : ' locked'}`,
            onclick: () => (canPay ? this.startRun(l) : (sfx.deny(), this.toast(t('notEnough')))),
          },
          h('span', { class: 'diff-name' }, l === 'w2' || l === 'w3' ? t(`${l}Name`) : l === 'xmas' ? `🎄 ${t('xmas')}` : t(l)),
          h('span', { class: 'diff-fee' }, fee ? t('costs', { x: money(fee) }) : t('free')),
          h('span', { class: 'diff-guards' }, guards),
          h('span', { class: 'diff-range' }, l === 'xmas' ? `${valueRange(l)} + 🎟️` : valueRange(l)),
        );
      };
      const worldCard = (l: 'w2' | 'w3', unlocked: boolean) => {
        const unlock = l === 'w2' ? 'world2' : 'world3';
        return unlocked
          ? h('div', { class: 'diff-row single' }, levelCard(l))
          : h(
              'button',
              { class: `diff-card ${l} locked`, onclick: () => this.buy(unlock) },
              h('span', { class: 'diff-name' }, `🔒 ${t(`${l}Name`)}`),
              h('span', { class: 'diff-fee' }, t('unlockFor', { x: money(SHOP_PRICES[unlock]) })),
              h('span', { class: 'diff-guards' }, t(`${l}Guards`)),
              h('span', { class: 'diff-range' }, valueRange(l)),
            );
      };
      const ownedSkins = SKINS.filter((s) => ownsSkin(p, s));
      const streakToday = p.lastStreakDate === osloDate();
      return [
        this.langButtons(),
        h(
          'div',
          { class: 'panel menu' },
          h('div', { class: 'crown' }, '👑'),
          h('h1', {}, t('title')),
          h('p', { class: 'subtitle' }, t('subtitle')),
          this.wallet(),
          ownedSkins.length > 1 &&
            h(
              'div',
              { class: 'skins' },
              h('span', {}, `${t('skin')}:`),
              ...ownedSkins.map((s) =>
                h(
                  'button',
                  { class: `skin${this.currentSkin() === s ? ' active' : ''}`, onclick: () => this.setSkin(s) },
                  this.texIcon(SKIN_SPRITE[s]),
                  t(`skin_${s}` as Key),
                ),
              ),
            ),
          this.currentSkin() === 'elf' && h('p', { class: 'hint' }, t('elfPower', { m: MEMORY_DURATION, c: ABILITY_COOLDOWN })),
          h('h2', { class: 'world-title' }, t('daily')),
          h(
            'div',
            { class: 'daily-row' },
            h(
              'button',
              { class: `btn daily${streakToday ? ' done' : ' glow'}`, onclick: () => this.claimStreak() },
              h('strong', {}, `🔥 ${p.streak}`),
              h('span', {}, streakToday ? t('streakDone') : `${t('streakClaim')} +${money(streakReward(p.lastStreakDate === osloDate(new Date(Date.now() - 86_400_000)) ? p.streak + 1 : 1))}`),
            ),
            h('button', { class: 'btn daily', onclick: () => this.showAdvent() }, h('strong', {}, '📅'), h('span', {}, t('advent'))),
            h('button', { class: 'btn daily', onclick: () => this.showLottery() }, h('strong', {}, `🎟️ ${p.xmasTokens}`), h('span', {}, t('lottery'))),
          ),
          h('h2', { class: 'world-title' }, t('world1')),
          h('div', { class: 'diff-row' }, levelCard('easy'), levelCard('hard')),
          h('h2', { class: 'world-title' }, t('world2')),
          worldCard('w2', p.world2Unlocked),
          p.world2Unlocked && h('p', { class: 'hint' }, t('w2Hint')),
          h('h2', { class: 'world-title' }, t('world3')),
          worldCard('w3', p.world3Unlocked),
          p.world3Unlocked && h('p', { class: 'hint' }, t('w3Hint')),
          h('h2', { class: 'world-title' }, t('xmasTitle')),
          p.world2Unlocked
            ? h('div', { class: 'diff-row single' }, levelCard('xmas'))
            : h(
                'button',
                { class: 'diff-card xmas locked', onclick: () => (sfx.deny(), this.toast(t('xmasLocked'))) },
                h('span', { class: 'diff-name' }, `🔒 ${t('xmas')}`),
                h('span', { class: 'diff-fee' }, t('xmasLocked')),
                h('span', { class: 'diff-guards' }, t('xmasGuards')),
              ),
          h('p', { class: 'hint' }, t('xmasHint')),
          h(
            'div',
            { class: 'btn-row' },
            h('button', { class: 'btn', onclick: () => this.showShop() }, `🛒 ${t('shop')}`),
            h('button', { class: 'btn', onclick: () => this.showLeaderboard('money') }, `🏆 ${t('leaderboard')}`),
          ),
          h('p', { class: 'hint' }, t('howto')),
          !backend.online && h('p', { class: 'offline' }, t('offline')),
        ),
      ];
    });
  }

  private showShop() {
    this.show(() => {
      const p = this.player!;
      const card = (item: Purchase, enabled = true) => {
        const skin = SKIN_ITEM[item];
        const icon = skin ? this.texIcon(SKIN_SPRITE[skin], 'shop-sprite') : h('div', { class: 'shop-icon' }, SHOP_ICON[item]);
        return h(
          'div',
          { class: `shop-card${enabled ? '' : ' disabled'}` },
          icon,
          h(
            'div',
            { class: 'shop-text' },
            h('strong', {}, t(item as Key)),
            h(
              'span',
              {},
              t(`${item}Desc` as Key, { d: ABILITY_DURATION, c: ABILITY_COOLDOWN, g: GUN_DAMAGE, f: FLAME_DAMAGE, e: ENERGY_DURATION, s: ENERGY_SPEED }),
            ),
          ),
          owns(p, item)
            ? h('span', { class: 'owned' }, `✔ ${t('owned')}`)
            : enabled
              ? h('button', { class: 'btn primary small', onclick: () => this.buy(item) }, `${t('buy')} ${money(SHOP_PRICES[item])}`)
              : h('span', { class: 'owned muted' }, `🔒 ${money(SHOP_PRICES[item])}`),
        );
      };
      return [
        this.langButtons(),
        h(
          'div',
          { class: 'panel' },
          h('h1', {}, `🛒 ${t('shop')}`),
          this.wallet(t('wallet')),
          h('h2', { class: 'world-title' }, t('shopW1')),
          card('invisibility'),
          card('shapeshift'),
          h('h2', { class: 'world-title' }, t('shopW2')),
          !p.world2Unlocked && h('p', { class: 'hint' }, t('shopW2Locked')),
          card('double', p.world2Unlocked),
          card('gun', p.world2Unlocked),
          card('silas_skin', p.world2Unlocked),
          card('markus_skin', p.world2Unlocked),
          h('h2', { class: 'world-title' }, t('shopW3')),
          !p.world3Unlocked && h('p', { class: 'hint' }, t('shopW3Locked')),
          card('flamethrower', p.world3Unlocked),
          card('energy', p.world3Unlocked),
          card('vivaan_skin', p.world3Unlocked),
          h('button', { class: 'btn', onclick: () => this.showMenu() }, `← ${t('back')}`),
        ),
      ];
    });
  }

  private async buy(item: Purchase) {
    if (this.busy) return;
    if (this.player!.money < SHOP_PRICES[item]) {
      sfx.deny();
      return this.toast(t('notEnough'));
    }
    this.busy = true;
    try {
      this.player = await backend.buy(item);
      sfx.buy();
      const skin = SKIN_ITEM[item];
      if (skin) this.setSkin(skin);
      this.render();
    } catch (err) {
      sfx.deny();
      const code = err instanceof BackendError ? err.code : 'other';
      const lockedMsg = shopWorld(item) === 'w3' ? t('shopW3Locked') : t('shopW2Locked');
      this.toast(code === 'not_enough_money' ? t('notEnough') : code === 'locked' ? lockedMsg : t('error'));
    } finally {
      this.busy = false;
    }
  }

  private showLeaderboard(kind: BoardKind) {
    let rows: Awaited<ReturnType<typeof backend.leaderboard>> | null = null;
    let failed = false;
    const tabs: [BoardKind, Key][] = [
      ['money', 'tabFortune'],
      ['best_easy', 'tabBestEasy'],
      ['best_hard', 'tabBestHard'],
      ['best_w2', 'tabBestW2'],
      ['best_w3', 'tabBestW3'],
      ['best_streak', 'tabStreak'],
    ];
    this.show(() => [
      this.langButtons(),
      h(
        'div',
        { class: 'panel board' },
        h('h1', {}, `🏆 ${t('leaderboard')}`),
        h(
          'div',
          { class: 'tabs' },
          ...tabs.map(([k, label]) =>
            h('button', { class: `tab${k === kind ? ' active' : ''}`, onclick: () => this.showLeaderboard(k) }, t(label)),
          ),
        ),
        h(
          'ol',
          { class: 'board-list' },
          ...(failed
            ? [h('li', { class: 'muted' }, t('error'))]
            : rows === null
              ? [h('li', { class: 'muted' }, t('loading'))]
              : rows.length === 0
                ? [h('li', { class: 'muted' }, t('empty'))]
                : rows.map((r, i) =>
                    h(
                      'li',
                      { class: r.me ? 'me' : '' },
                      h('span', { class: 'rank' }, i < 3 ? ['🥇', '🥈', '🥉'][i] : `${i + 1}.`),
                      h('span', { class: 'name' }, r.nickname, r.me ? ` (${t('you')})` : ''),
                      h('span', { class: 'value' }, kind === 'best_streak' ? `🔥 ${r.value === 1 ? t('day1') : t('days', { n: r.value })}` : money(r.value)),
                    ),
                  )),
        ),
        h('button', { class: 'btn', onclick: () => this.showMenu() }, `← ${t('back')}`),
      ),
    ]);
    backend
      .leaderboard(kind)
      .then((r) => (rows = r))
      .catch((e) => {
        console.error(e);
        failed = true;
      })
      .finally(() => this.render());
  }

  // ------------------------------------------------------------ runs

  private ensureTitleScene() {
    const sm = this.game.scene;
    if (sm.isActive('Game')) sm.stop('Game');
    if (!sm.isActive('Title')) sm.start('Title');
  }

  private async startRun(level: Level) {
    if (this.busy) return;
    this.busy = true;
    sfx.click();
    try {
      const { runId, player, snute } = await backend.startRun(level);
      this.runId = runId;
      this.player = player;
      this.lastLevel = level;
      this.screen.classList.add('hidden');
      this.buildAbilityButtons();
      this.bossBar.classList.add('hidden');
      this.hud.classList.remove('hidden');
      const data: GameStart = {
        level,
        abilities: {
          invisibility: player.hasInvisibility,
          shapeshift: player.hasShapeshift,
          gun: player.hasGun,
          flamethrower: player.hasFlamethrower,
          energy: player.hasEnergy,
          // The Elf's power only works while wearing the Elf skin.
          memory: player.hasElfSkin && this.currentSkin() === 'elf',
        },
        skin: this.currentSkin(),
        double: player.hasDouble,
        snute,
        snuteBeaten: player.snuteBeaten,
      };
      this.game.scene.stop('Title');
      this.game.scene.stop('Game');
      this.game.scene.start('Game', data);
    } catch (err) {
      sfx.deny();
      const code = err instanceof BackendError ? err.code : 'other';
      this.toast(code === 'not_enough_money' ? t('notEnough') : code === 'locked' ? t('locked') : t('error'));
    } finally {
      this.busy = false;
    }
  }

  private async onRunEnd({ reason, items }: { reason: EndReason; items: ItemCounts; loot: number }) {
    this.hud.classList.add('hidden');
    const level = this.lastLevel;
    const escaped = reason === 'escaped';
    const double = this.player!.hasDouble;
    const loot = escaped ? lootValue(level, items, double) : 0;
    const prevBest = { easy: this.player!.bestEasy, hard: this.player!.bestHard, w2: this.player!.bestW2, w3: this.player!.bestW3, xmas: Infinity }[level];
    this.adminEl.classList.add('hidden');
    let saveFailed = false;
    if (this.runId) {
      try {
        this.player = await backend.finishRun(this.runId, escaped, escaped ? items : {});
      } catch (e) {
        console.error(e);
        saveFailed = true;
      }
      this.runId = null;
    }
    if (reason === 'quit') return this.showMenu();

    this.show(() => {
      const mult = double ? 2 : 1;
      const title = escaped ? t('escaped') : reason === 'time' ? t('timeUp') : t('caught');
      const lines = ITEMS[worldOf(level)]
        .filter((ty) => (items[ty] ?? 0) > 0)
        .map((ty) =>
          h(
            'li',
            {},
            this.texIcon(`item_${ty}`),
            h('span', { class: 'name' }, `${items[ty]} × ${t(`item_${ty}` as Key)}`),
            h('span', { class: 'value' }, ty === 'token' ? `🎟️ ${items[ty]}` : money((items[ty] ?? 0) * price(level, ty) * mult)),
          ),
        );
      return [
        this.langButtons(),
        h(
          'div',
          { class: `panel result ${escaped ? 'win' : 'lose'}` },
          h('div', { class: 'crown' }, escaped ? '💰' : '⛓️'),
          h('h1', {}, title),
          !escaped && h('p', {}, t('lootLost')),
          escaped && lines.length > 0 && h('ul', { class: 'loot-list' }, ...lines),
          escaped &&
            h(
              'div',
              { class: 'wallet big' },
              h('span', {}, t('youStole'), double ? h('span', { class: 'badge' }, t('doubleBadge')) : null),
              h('strong', {}, money(loot)),
            ),
          escaped && loot > prevBest && h('p', { class: 'record' }, `⭐ ${t('newBest')}`),
          this.wallet(t('wallet')),
          saveFailed && h('p', { class: 'error' }, t('error')),
          h(
            'div',
            { class: 'btn-row' },
            h('button', { class: 'btn primary', onclick: () => this.startRun(level) }, `↻ ${t('playAgain')}`),
            h('button', { class: 'btn', onclick: () => this.showMenu() }, t('menu')),
          ),
        ),
      ];
    });
  }

  // ------------------------------------------------------------ HUD

  private buildHud() {
    const quit = h('button', { class: 'icon-btn', title: 'Quit' }, '✖');
    quit.addEventListener('click', () => {
      if (confirm(t('quitConfirm'))) bus.emit('quit');
    });
    this.hud.append(
      h('div', { class: 'hud-bar' }, this.hudTime, this.hudLoot, this.hudRoom, h('span', { class: 'spacer' }), this.muteButton(), quit),
      this.bossBar,
      this.abilityBar,
    );
  }

  private buildAbilityButtons() {
    this.abilityBar.replaceChildren();
    this.abilityButtons = {};
    const p = this.player!;
    for (const a of ABILITIES) {
      if (a === 'memory' ? !(p.hasElfSkin && this.currentSkin() === 'elf') : !owns(p, a)) continue;
      const cd = h('span', { class: 'cd' });
      const btn = h(
        'button',
        { class: `ability ${a}`, title: t(a) },
        h('span', { class: 'ab-icon' }, ABILITY_ICON[a]),
        h('span', { class: 'ab-key' }, ABILITY_KEY[a]),
        cd,
      );
      btn.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        bus.emit('use-ability', a);
      });
      this.abilityBar.append(btn);
      this.abilityButtons[a] = { btn, cd };
    }
  }

  private updateHud(s: HudState) {
    this.hudTime.textContent = `⏳ ${clock(s.time)}`;
    this.hudTime.classList.toggle('danger', s.time <= 30);
    this.hudLoot.textContent = `💰 ${money(s.loot)}${s.tokens ? ` · 🎟️ ${s.tokens}` : ''}`;
    this.hudRoom.textContent = t(`room_${s.room}` as Key);

    this.bossBar.classList.toggle('hidden', !s.boss);
    if (s.boss) {
      const bar = (label: string, hp: number, max: number, cls: string) =>
        h(
          'div',
          { class: `hp ${cls}` },
          h('span', { class: 'hp-label' }, label),
          h('span', { class: 'hp-track' }, h('span', { class: 'hp-fill', style: `width:${(100 * hp) / max}%` })),
          h('span', { class: 'hp-num' }, `${hp}`),
        );
      this.bossBar.replaceChildren(bar(s.boss.name, s.boss.hp, s.boss.max, 'boss'), bar(t('you2'), s.boss.playerHp, s.boss.playerMax, 'me'));
    }

    for (const [a, el] of Object.entries(this.abilityButtons) as [Ability, { btn: HTMLElement; cd: HTMLElement }][]) {
      const st = s.abilities[a];
      const shooting = (a === 'gun' || a === 'flamethrower') && !!s.boss;
      el.btn.classList.toggle('active', st.active > 0 || shooting);
      el.btn.classList.toggle('cooling', st.cooldown > 0 && !shooting);
      if (st.active > 0) {
        el.cd.textContent = String(Math.ceil(st.active));
        el.cd.style.setProperty('--p', String(st.active / abilityDuration(a)));
      } else if (st.cooldown > 0 && !shooting) {
        el.cd.textContent = String(Math.ceil(st.cooldown));
        el.cd.style.setProperty('--p', String(st.cooldown / ABILITY_COOLDOWN));
      } else {
        el.cd.textContent = '';
        el.cd.style.setProperty('--p', '0');
      }
    }
  }

  // ------------------------------------------------------------ daily: streak, advent calendar, lottery

  private async claimStreak() {
    if (this.busy) return;
    if (this.player!.lastStreakDate === osloDate()) {
      sfx.deny();
      return this.toast(t('streakDone'));
    }
    this.busy = true;
    try {
      const res = await backend.claimStreak();
      this.player = res.player;
      if (res.claimed) {
        sfx.buy();
        this.toast(t('streakGot', { n: res.player.streak, x: money(res.reward) }));
      } else this.toast(t('streakDone'));
      this.render();
    } catch (err) {
      console.error(err);
      sfx.deny();
      this.toast(t('error'));
    } finally {
      this.busy = false;
    }
  }

  private showAdvent() {
    let claims: Awaited<ReturnType<typeof backend.adventClaims>> | null = null;
    let opening = false;
    const [, month, today] = osloDate().split('-').map(Number);
    const open = month === 12 && today <= 24;
    const openToday = async () => {
      if (this.busy || opening) return;
      opening = true;
      this.busy = true;
      try {
        const res = await backend.openAdvent();
        this.player = res.player;
        claims = [...(claims ?? []), { day: res.day, kind: res.kind, amount: res.amount }];
        sfx.buy();
        this.toast(t('adventGot', { d: res.day, x: res.kind === 'token' ? `1 🎟️ ${t('item_token')}` : money(res.amount) }));
      } catch (err) {
        sfx.deny();
        const code = err instanceof BackendError ? err.code : 'other';
        this.toast(code === 'already' ? t('adventAlready') : code === 'closed' ? t('adventClosed') : t('error'));
      } finally {
        this.busy = false;
        opening = false;
        this.render();
      }
    };
    this.show(() => {
      const doors = Array.from({ length: 24 }, (_, i) => {
        const day = i + 1;
        const claim = claims?.find((c) => c.day === day);
        const isToday = open && day === today;
        const cls = claim ? 'door opened' : isToday ? 'door today' : day < today && open ? 'door missed' : 'door';
        return h(
          'button',
          { class: cls, onclick: () => (isToday && !claim ? openToday() : sfx.deny()) },
          claim ? h('span', { class: 'door-prize' }, claim.kind === 'token' ? '🎟️' : money(claim.amount)) : h('span', { class: 'door-num' }, String(day)),
        );
      });
      return [
        this.langButtons(),
        h(
          'div',
          { class: 'panel advent' },
          h('h1', {}, `📅 ${t('advent')}`),
          h('p', { class: 'hint' }, open ? t('adventDesc') : t('adventClosed')),
          this.wallet(t('wallet')),
          h('div', { class: 'advent-grid' }, ...doors),
          h('button', { class: 'btn', onclick: () => this.showMenu() }, `← ${t('back')}`),
        ),
      ];
    });
    backend
      .adventClaims()
      .then((c) => (claims = c))
      .catch((e) => {
        console.error(e);
        claims = [];
      })
      .finally(() => this.render());
  }

  private showLottery(won?: { skin: XmasSkin; had: boolean }) {
    const spin = async () => {
      if (this.busy) return;
      const p = this.player!;
      if (p.xmasTokens < 1) {
        sfx.deny();
        return this.toast(t('noTokens'));
      }
      this.busy = true;
      try {
        const res = await backend.spin();
        this.player = res.player;
        sfx.buy();
        // A new skin is put on right away.
        const isNew = !ownsSkin(p, res.skin);
        if (isNew) this.setSkin(res.skin);
        this.showLottery({ skin: res.skin, had: !isNew });
      } catch (err) {
        sfx.deny();
        const code = err instanceof BackendError ? err.code : 'other';
        this.toast(code === 'no_tokens' ? t('noTokens') : t('error'));
      } finally {
        this.busy = false;
      }
    };
    this.show(() => {
      const p = this.player!;
      return [
        this.langButtons(),
        h(
          'div',
          { class: 'panel lottery' },
          h('h1', {}, `🎟️ ${t('lottery')}`),
          h('p', { class: 'hint' }, t('lotteryDesc')),
          h('div', { class: 'wallet' }, h('span', {}, t('tokens')), h('strong', {}, `🎟️ ${p.xmasTokens}`)),
          won &&
            h(
              'div',
              { class: `lottery-win ${won.skin}` },
              this.texIcon(SKIN_SPRITE[won.skin], 'win-sprite'),
              h('strong', {}, t('youWon', { x: t(`skin_${won.skin}`) })),
              won.had ? h('span', { class: 'hint' }, t('alreadyHad')) : null,
            ),
          h(
            'div',
            { class: 'lottery-odds' },
            ...XMAS_SKINS.map((s) =>
              h(
                'div',
                { class: `odd${ownsSkin(p, s) ? ' owned' : ''}` },
                this.texIcon(SKIN_SPRITE[s]),
                h('strong', {}, t(`skin_${s}`)),
                h('span', {}, t('chance', { p: String(LOTTERY_ODDS[s]).replace('.', lang === 'no' ? ',' : '.') })),
                ownsSkin(p, s) && h('span', { class: 'owned' }, '✔'),
              ),
            ),
          ),
          h('p', { class: 'hint' }, t('elfPower', { m: MEMORY_DURATION, c: ABILITY_COOLDOWN })),
          h('button', { class: 'btn primary big', onclick: spin }, t('spin')),
          h('button', { class: 'btn', onclick: () => this.showMenu() }, `← ${t('back')}`),
        ),
      ];
    });
  }

  // ------------------------------------------------------------ admin panel (the green house)

  private showAdmin(error?: string) {
    const p = this.player;
    if (!p) return;
    const close = () => this.adminEl.classList.add('hidden');
    let body: Child[];
    if (!backend.online) body = [h('p', { class: 'error' }, t('adminOffline'))];
    else if (!p.isAdmin) {
      let pw = '';
      const input = h('input', {
        class: 'input',
        type: 'password',
        placeholder: t('adminPassword'),
        autocomplete: 'off',
        oninput: (e: Event) => (pw = (e.target as HTMLInputElement).value),
        // Keep the game's ability hotkeys from firing while typing.
        onkeydown: (e: Event) => e.stopPropagation(),
      }) as HTMLInputElement;
      setTimeout(() => input.focus(), 50);
      const submit = async (e: Event) => {
        e.preventDefault();
        if (this.busy) return;
        this.busy = true;
        try {
          this.player = await backend.adminLogin(pw);
          sfx.buy();
          this.showAdmin();
        } catch (err) {
          sfx.deny();
          const code = err instanceof BackendError ? err.code : 'other';
          this.showAdmin(code === 'wrong_password' ? t('adminWrong') : code === 'too_many' ? t('adminTooMany') : t('error'));
        } finally {
          this.busy = false;
        }
      };
      body = [h('form', { class: 'admin-form', onsubmit: submit }, input, h('button', { class: 'btn primary', type: 'submit' }, t('adminLogin')))];
    } else {
      const grant = async (kind: AdminGrant, amount = 0) => {
        if (this.busy) return;
        this.busy = true;
        try {
          this.player = await backend.adminGrant(kind, amount);
          sfx.buy();
          this.toast(t('adminDone'));
          this.showAdmin();
        } catch (err) {
          console.error(err);
          sfx.deny();
          this.showAdmin(t('error'));
        } finally {
          this.busy = false;
        }
      };
      body = [
        this.wallet(t('wallet')),
        h('h2', {}, t('adminMoney')),
        h(
          'div',
          { class: 'admin-grid' },
          ...[1e12, 1e13, 1e14, 1e15].map((n) => h('button', { class: 'btn small', onclick: () => grant('money', n) }, `+${money(n)}`)),
        ),
        h(
          'div',
          { class: 'btn-row' },
          h('button', { class: 'btn primary', onclick: () => grant('unlock_all') }, `🔓 ${t('adminUnlockAll')}`),
          h('button', { class: 'btn', onclick: () => grant('tokens') }, `🎟️ ${t('adminTokens')}`),
        ),
        p.snuteBeaten && h('button', { class: 'btn', onclick: () => grant('reset_snute') }, `🐕 ${t('adminResetSnute')}`),
        h('p', { class: 'hint' }, t('adminNote')),
      ];
    }
    this.adminEl.replaceChildren(
      h(
        'div',
        { class: 'panel center admin' },
        h('h1', {}, `🛠️ ${t('adminTitle')}`),
        ...body,
        error && h('p', { class: 'error' }, error),
        h('button', { class: 'btn', onclick: close }, t('close')),
      ),
    );
    this.adminEl.classList.remove('hidden');
  }

  private toastTimer = 0;
  toast(text: string) {
    this.toastEl.textContent = text;
    this.toastEl.classList.add('show');
    clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => this.toastEl.classList.remove('show'), 2600);
  }
}
