import type Phaser from 'phaser';
import { backend, BackendError, lootValue, owns, type BoardKind, type ItemCounts, type Player } from './backend';
import { t, lang, setLang, onLangChange, type Key } from './i18n';
import { money, clock } from './format';
import { sfx, toggleMute, isMuted, unlockAudio } from './audio';
import { bus } from './world';
import {
  ABILITY_COOLDOWN,
  ABILITY_DURATION,
  ENTRY_FEE,
  GUN_DAMAGE,
  ITEMS,
  SHOP_PRICES,
  SKIN_SPRITE,
  price,
  worldOf,
  type Ability,
  type Level,
  type Purchase,
  type Skin,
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

const ABILITIES: Ability[] = ['invisibility', 'shapeshift', 'gun'];
const ABILITY_ICON: Record<Ability, string> = { invisibility: '👻', shapeshift: '🎭', gun: '🔫' };
const ABILITY_KEY: Record<Ability, string> = { invisibility: 'Q', shapeshift: 'E', gun: 'R' };
const SHOP_ICON: Partial<Record<Purchase, string>> = { double: '💰', ...ABILITY_ICON };
const SKINS: Skin[] = ['thief', 'silas', 'markus'];
const SKIN_KEY = 'sftp.skin';

const ownsSkin = (p: Player, s: Skin) => s === 'thief' || (s === 'silas' ? p.hasSilasSkin : p.hasMarkusSkin);

export class UI {
  private root = document.getElementById('ui')!;
  private screen = h('div', { class: 'screen' });
  private hud = h('div', { class: 'hud hidden' });
  private toastEl = h('div', { class: 'toast' });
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
    this.root.append(this.screen, this.hud, this.toastEl);
    this.buildHud();
    onLangChange(() => this.render());
    bus.on('hud', (s: HudState) => this.updateHud(s));
    bus.on('toast', (key: Key) => this.toast(t(key)));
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
      h('span', {}, label, p.hasDouble ? h('span', { class: 'badge' }, t('doubleBadge')) : null),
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
        const guards = l === 'easy' ? t('easyGuards') : l === 'hard' ? t('hardGuards') : t('w2Guards');
        const items = ITEMS[worldOf(l)].filter((i) => i !== 'snute' && i !== 'bosscard');
        return h(
          'button',
          {
            class: `diff-card ${l}${canPay ? '' : ' locked'}`,
            onclick: () => (canPay ? this.startRun(l) : (sfx.deny(), this.toast(t('notEnough')))),
          },
          h('span', { class: 'diff-name' }, l === 'w2' ? t('w2Name') : t(l)),
          h('span', { class: 'diff-fee' }, fee ? t('costs', { x: money(fee) }) : t('free')),
          h('span', { class: 'diff-guards' }, guards),
          h('span', { class: 'diff-range' }, `${money(price(l, items[0]))} – ${money(price(l, items[items.length - 1]))}`),
        );
      };
      const w2 = p.world2Unlocked
        ? h('div', { class: 'diff-row single' }, levelCard('w2'))
        : h(
            'button',
            { class: 'diff-card w2 locked', onclick: () => this.buy('world2') },
            h('span', { class: 'diff-name' }, `🔒 ${t('w2Name')}`),
            h('span', { class: 'diff-fee' }, t('unlockFor', { x: money(SHOP_PRICES.world2) })),
            h('span', { class: 'diff-guards' }, t('w2Guards')),
            h('span', { class: 'diff-range' }, `${money(price('w2', 'pokemon'))} – ${money(price('w2', 'bosscard'))}`),
          );
      const ownedSkins = SKINS.filter((s) => ownsSkin(p, s));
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
          h('h2', { class: 'world-title' }, t('world1')),
          h('div', { class: 'diff-row' }, levelCard('easy'), levelCard('hard')),
          h('h2', { class: 'world-title' }, t('world2')),
          w2,
          p.world2Unlocked && h('p', { class: 'hint' }, t('w2Hint')),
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
        const icon =
          item === 'silas_skin' ? this.texIcon('silas_white', 'shop-sprite') : item === 'markus_skin' ? this.texIcon('markus', 'shop-sprite') : h('div', { class: 'shop-icon' }, SHOP_ICON[item]);
        return h(
          'div',
          { class: `shop-card${enabled ? '' : ' disabled'}` },
          icon,
          h(
            'div',
            { class: 'shop-text' },
            h('strong', {}, t(item as Key)),
            h('span', {}, t(`${item}Desc` as Key, { d: ABILITY_DURATION, c: ABILITY_COOLDOWN, g: GUN_DAMAGE })),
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
      if (item === 'silas_skin') this.skin = 'silas';
      if (item === 'markus_skin') this.skin = 'markus';
      this.render();
    } catch (err) {
      sfx.deny();
      const code = err instanceof BackendError ? err.code : 'other';
      this.toast(code === 'not_enough_money' ? t('notEnough') : code === 'locked' ? t('shopW2Locked') : t('error'));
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
                      h('span', { class: 'value' }, money(r.value)),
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
        abilities: { invisibility: player.hasInvisibility, shapeshift: player.hasShapeshift, gun: player.hasGun },
        skin: this.currentSkin(),
        double: player.hasDouble,
        snute,
      };
      this.game.scene.stop('Title');
      this.game.scene.stop('Game');
      this.game.scene.start('Game', data);
    } catch (err) {
      sfx.deny();
      this.toast(err instanceof BackendError && err.code === 'not_enough_money' ? t('notEnough') : t('error'));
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
    const prevBest = { easy: this.player!.bestEasy, hard: this.player!.bestHard, w2: this.player!.bestW2 }[level];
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
            h('span', { class: 'value' }, money((items[ty] ?? 0) * price(level, ty) * mult)),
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
      if (!owns(p, a)) continue;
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
    this.hudLoot.textContent = `💰 ${money(s.loot)}`;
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
      this.bossBar.replaceChildren(bar('Markus', s.boss.hp, s.boss.max, 'boss'), bar(t('you2'), s.boss.playerHp, s.boss.playerMax, 'me'));
    }

    for (const [a, el] of Object.entries(this.abilityButtons) as [Ability, { btn: HTMLElement; cd: HTMLElement }][]) {
      const st = s.abilities[a];
      const shooting = a === 'gun' && !!s.boss;
      el.btn.classList.toggle('active', st.active > 0 || shooting);
      el.btn.classList.toggle('cooling', st.cooldown > 0 && !shooting);
      if (st.active > 0) {
        el.cd.textContent = String(Math.ceil(st.active));
        el.cd.style.setProperty('--p', String(st.active / ABILITY_DURATION));
      } else if (st.cooldown > 0 && !shooting) {
        el.cd.textContent = String(Math.ceil(st.cooldown));
        el.cd.style.setProperty('--p', String(st.cooldown / ABILITY_COOLDOWN));
      } else {
        el.cd.textContent = '';
        el.cd.style.setProperty('--p', '0');
      }
    }
  }

  private toastTimer = 0;
  toast(text: string) {
    this.toastEl.textContent = text;
    this.toastEl.classList.add('show');
    clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => this.toastEl.classList.remove('show'), 2600);
  }
}
