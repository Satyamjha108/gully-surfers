import './style.css';
import { SoundEngine } from './audio/soundEngine';
import {
  BOARDS,
  CHARACTERS,
  HOVERBOARD_PACK_COST,
  UPGRADES,
} from './data/catalog';
import { GameEngine } from './game/GameEngine';
import type { PowerUpType, RunHudState, SectorId } from './types';
import { getActiveMissions, loadSaveData, saveSaveData } from './ui/storage';

const save = loadSaveData();
const sound = new SoundEngine(save.musicEnabled, save.sfxEnabled);

const stageEl = document.getElementById('game-stage')!;
const introSplash = document.getElementById('intro-splash')!;
const menuOverlay = document.getElementById('menu-overlay')!;
const runHud = document.getElementById('run-hud')!;
const stumbleVignette = document.getElementById('stumble-vignette')!;

// Menu elements
const menuHighScore = document.getElementById('menu-highscore')!;
const menuCoins = document.getElementById('menu-coins')!;
const menuKeys = document.getElementById('menu-keys')!;
const menuMult = document.getElementById('menu-mult')!;
const btnAudioToggle = document.getElementById('btn-audio-toggle')!;
const sectorChips = Array.from(document.querySelectorAll<HTMLButtonElement>('.sector-chip'));

// HUD elements
const hudSector = document.getElementById('hud-sector')!;
const hudDistance = document.getElementById('hud-distance')!;
const hudMult = document.getElementById('hud-mult')!;
const hudScore = document.getElementById('hud-score')!;
const hudCoins = document.getElementById('hud-coins')!;
const hudToast = document.getElementById('hud-toast')!;
const hudPowerups = document.getElementById('hud-powerups')!;
const btnHoverboard = document.getElementById('btn-hoverboard')!;
const hudBoardsCount = document.getElementById('hud-boards-count')!;

// Dialogs
const pauseDialog = document.getElementById('pause-dialog') as HTMLDialogElement;
const shopDialog = document.getElementById('shop-dialog') as HTMLDialogElement;
const missionsDialog = document.getElementById('missions-dialog') as HTMLDialogElement;
const reviveDialog = document.getElementById('revive-dialog') as HTMLDialogElement;
const gameoverDialog = document.getElementById('gameover-dialog') as HTMLDialogElement;

let activeShopTab: 'crew' | 'boards' | 'upgrades' = 'crew';

function syncMenuUI(): void {
  menuHighScore.textContent = save.highScore.toLocaleString();
  menuCoins.textContent = save.totalCoins.toLocaleString();
  menuKeys.textContent = String(save.keys);
  menuMult.textContent = `${save.baseMultiplier}×`;
  btnAudioToggle.textContent = save.musicEnabled || save.sfxEnabled ? '🔊' : '🔇';

  for (const chip of sectorChips) {
    chip.classList.toggle('active', chip.dataset.sector === save.selectedSector);
  }
}

const POWERUP_ICONS: Record<PowerUpType, string> = {
  magnet: '🧲 Magnet',
  jetpack: '🚀 Jetpack',
  shoes: '👟 Shoes',
  multiplier: '⚡ 2× Boost',
};

function renderHud(state: RunHudState): void {
  const inMenu = state.phase === 'menu';
  menuOverlay.classList.toggle('hidden', !inMenu);
  runHud.classList.toggle('hidden', inMenu);

  stumbleVignette.classList.toggle(
    'danger',
    state.phase === 'playing' && state.stumbleTimer > 0 && state.stumbleTimer < 4.5,
  );

  hudSector.textContent = state.sectorName;
  hudDistance.textContent = `${state.distance}m`;
  hudMult.textContent = `${state.multiplier}×`;
  hudScore.textContent = state.score.toLocaleString();
  hudCoins.textContent = state.coins.toLocaleString();
  hudBoardsCount.textContent = String(state.hoverboardsStock);
  btnHoverboard.classList.toggle('active', state.hoverboardRemaining > 0);

  if (state.toastText) {
    hudToast.textContent = state.toastText;
    hudToast.classList.remove('hidden');
  } else {
    hudToast.classList.add('hidden');
  }

  // Active power-up progress bars
  hudPowerups.innerHTML = '';
  if (state.hoverboardRemaining > 0) {
    hudPowerups.appendChild(
      makePowerChip('🛹 Board', state.hoverboardRemaining, state.hoverboardDuration),
    );
  }
  for (const p of state.activePowerUps) {
    hudPowerups.appendChild(makePowerChip(POWERUP_ICONS[p.type], p.remaining, p.duration));
  }

  if (state.phase === 'paused') {
    document.getElementById('pause-score')!.textContent = state.score.toLocaleString();
    document.getElementById('pause-coins')!.textContent = state.coins.toLocaleString();
    syncAudioButtons();
    if (!pauseDialog.open) pauseDialog.showModal();
  } else if (pauseDialog.open) {
    pauseDialog.close();
  }

  if (state.phase === 'revive_offer') {
    document.getElementById('revive-keys-left')!.textContent = String(state.keysRemaining);
    const pct = Math.max(0, Math.min(100, (state.reviveCountdown / 3.8) * 100));
    (document.getElementById('revive-timer-fill') as HTMLElement).style.width = `${pct}%`;
    if (!reviveDialog.open) reviveDialog.showModal();
  } else if (reviveDialog.open) {
    reviveDialog.close();
  }
}

function makePowerChip(label: string, remaining: number, duration: number): HTMLElement {
  const chip = document.createElement('div');
  chip.className = 'power-chip';
  const pct = Math.max(0, Math.min(100, (remaining / Math.max(1, duration)) * 100));
  chip.innerHTML = `
    <span style="font-size:0.78rem;font-weight:800;">${label}</span>
    <div class="power-bar"><div class="power-bar-fill" style="width:${pct.toFixed(1)}%"></div></div>
    <span style="font-size:0.75rem;font-weight:700;">${Math.ceil(remaining)}s</span>
  `;
  return chip;
}

const engine = new GameEngine(stageEl, save, sound, {
  onHudUpdate: renderHud,
  onSaveChanged: () => {
    saveSaveData(save);
    syncMenuUI();
  },
  onRunEnded: (summary) => {
    if (reviveDialog.open) reviveDialog.close();
    document.getElementById('go-score')!.textContent = summary.score.toLocaleString();
    document.getElementById('go-coins')!.textContent = `+${summary.coins.toLocaleString()}`;
    document.getElementById('go-distance')!.textContent = `${summary.distance}m`;
    document.getElementById('go-best')!.textContent = save.highScore.toLocaleString();
    document.getElementById('go-new-best')!.classList.toggle('hidden', !summary.newHighScore);

    const goMissions = document.getElementById('go-missions-box')!;
    if (summary.missionsCompleted.length > 0 || summary.leveledUpMultiplier) {
      const lines = summary.missionsCompleted.map((m) => `✅ Mission Complete: ${m}`);
      if (summary.leveledUpMultiplier) {
        lines.push(`🔥 Multiplier upgraded to ${save.baseMultiplier}× +1 🔑 Key!`);
      }
      goMissions.innerHTML = lines.join('<br>');
      goMissions.classList.remove('hidden');
    } else {
      goMissions.classList.add('hidden');
    }

    if (!gameoverDialog.open) gameoverDialog.showModal();
  },
});

function syncAudioButtons(): void {
  document.getElementById('btn-toggle-music')!.textContent =
    `🎵 Music: ${save.musicEnabled ? 'ON' : 'OFF'}`;
  document.getElementById('btn-toggle-sfx')!.textContent =
    `🔔 SFX: ${save.sfxEnabled ? 'ON' : 'OFF'}`;
}

function renderShop(): void {
  document.getElementById('shop-coins')!.textContent = save.totalCoins.toLocaleString();
  const list = document.getElementById('shop-list')!;
  list.innerHTML = '';

  if (activeShopTab === 'crew') {
    for (const char of CHARACTERS) {
      const unlocked = save.unlockedCharacters.includes(char.id);
      const selected = save.selectedCharacter === char.id;
      const card = document.createElement('div');
      card.className = 'shop-card';
      card.innerHTML = `
        <div class="shop-card-info">
          <div class="shop-card-title">${char.name}</div>
          <div class="shop-card-sub">${char.subtitle}</div>
        </div>
      `;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'shop-action-btn';
      if (selected) {
        btn.textContent = '✓ Running';
        btn.classList.add('equipped');
        btn.disabled = true;
      } else if (unlocked) {
        btn.textContent = 'Select';
        btn.classList.add('select');
        btn.addEventListener('click', () => {
          sound.playUiClick();
          save.selectedCharacter = char.id;
          saveSaveData(save);
          engine.refreshCustomization();
          renderShop();
        });
      } else {
        btn.textContent = `₹ ${char.cost}`;
        btn.disabled = save.totalCoins < char.cost;
        btn.addEventListener('click', () => {
          if (save.totalCoins < char.cost) return;
          sound.playPowerUp();
          save.totalCoins -= char.cost;
          save.unlockedCharacters.push(char.id);
          save.selectedCharacter = char.id;
          saveSaveData(save);
          syncMenuUI();
          engine.refreshCustomization();
          renderShop();
        });
      }
      card.appendChild(btn);
      list.appendChild(card);
    }
  } else if (activeShopTab === 'boards') {
    // Buy extra Hoverboard consumable pack
    const packCard = document.createElement('div');
    packCard.className = 'shop-card';
    packCard.innerHTML = `
      <div class="shop-card-info">
        <div class="shop-card-title">🛹 +1 Desi Hoverboard (Owned: ${save.hoverboards})</div>
        <div class="shop-card-sub">Press Space or double-tap in-run to ride &amp; survive 1 crash!</div>
      </div>
    `;
    const packBtn = document.createElement('button');
    packBtn.type = 'button';
    packBtn.className = 'shop-action-btn';
    packBtn.textContent = `₹ ${HOVERBOARD_PACK_COST}`;
    packBtn.disabled = save.totalCoins < HOVERBOARD_PACK_COST;
    packBtn.addEventListener('click', () => {
      if (save.totalCoins < HOVERBOARD_PACK_COST) return;
      sound.playCoin();
      save.totalCoins -= HOVERBOARD_PACK_COST;
      save.hoverboards += 1;
      saveSaveData(save);
      syncMenuUI();
      renderShop();
    });
    packCard.appendChild(packBtn);
    list.appendChild(packCard);

    for (const board of BOARDS) {
      const unlocked = save.unlockedBoards.includes(board.id);
      const selected = save.selectedBoard === board.id;
      const card = document.createElement('div');
      card.className = 'shop-card';
      card.innerHTML = `
        <div class="shop-card-info">
          <div class="shop-card-title">${board.name}</div>
          <div class="shop-card-sub">${board.subtitle}</div>
        </div>
      `;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'shop-action-btn';
      if (selected) {
        btn.textContent = '✓ Equipped';
        btn.classList.add('equipped');
        btn.disabled = true;
      } else if (unlocked) {
        btn.textContent = 'Equip';
        btn.classList.add('select');
        btn.addEventListener('click', () => {
          sound.playUiClick();
          save.selectedBoard = board.id;
          saveSaveData(save);
          engine.refreshCustomization();
          renderShop();
        });
      } else {
        btn.textContent = `₹ ${board.cost}`;
        btn.disabled = save.totalCoins < board.cost;
        btn.addEventListener('click', () => {
          if (save.totalCoins < board.cost) return;
          sound.playPowerUp();
          save.totalCoins -= board.cost;
          save.unlockedBoards.push(board.id);
          save.selectedBoard = board.id;
          saveSaveData(save);
          syncMenuUI();
          engine.refreshCustomization();
          renderShop();
        });
      }
      card.appendChild(btn);
      list.appendChild(card);
    }
  } else {
    for (const type of ['magnet', 'jetpack', 'shoes', 'multiplier'] as PowerUpType[]) {
      const def = UPGRADES[type];
      const level = save.upgrades[type] ?? 1;
      const isMax = level >= def.maxLevel;
      const nextCost = isMax ? 0 : def.costs[level - 1];
      const card = document.createElement('div');
      card.className = 'shop-card';
      card.innerHTML = `
        <div class="shop-card-info">
          <div class="shop-card-title">${def.icon} ${def.name} · Lv ${level}/${def.maxLevel}</div>
          <div class="shop-card-sub">${def.description}</div>
        </div>
      `;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'shop-action-btn';
      if (isMax) {
        btn.textContent = 'MAXED';
        btn.classList.add('equipped');
        btn.disabled = true;
      } else {
        btn.textContent = `₹ ${nextCost}`;
        btn.disabled = save.totalCoins < nextCost;
        btn.addEventListener('click', () => {
          if (save.totalCoins < nextCost) return;
          sound.playPowerUp();
          save.totalCoins -= nextCost;
          save.upgrades[type] = level + 1;
          saveSaveData(save);
          syncMenuUI();
          renderShop();
        });
      }
      card.appendChild(btn);
      list.appendChild(card);
    }
  }
}

function renderMissions(): void {
  document.getElementById('missions-next-mult')!.textContent = `${save.baseMultiplier + 1}×`;
  const list = document.getElementById('missions-list')!;
  list.innerHTML = '';
  const missions = getActiveMissions(save);

  for (const m of missions) {
    const done = save.completedMissionsInSet.includes(m.id);
    const val = done ? m.target : (save.missionProgress[m.id] ?? 0);
    const pct = Math.min(100, (val / m.target) * 100);
    const card = document.createElement('div');
    card.className = 'mission-card';
    card.innerHTML = `
      <div class="mission-top">
        <span>${done ? '✅ ' : ''}${m.title}</span>
        <span>${val}/${m.target}</span>
      </div>
      <div class="mission-bar"><div class="mission-bar-fill" style="width:${pct.toFixed(1)}%"></div></div>
    `;
    list.appendChild(card);
  }
}

// Intro Splash dismiss
function dismissIntro(): void {
  if (introSplash.classList.contains('fade-out')) return;
  sound.unlock();
  sound.startMusic();
  introSplash.classList.add('fade-out');
}
introSplash.addEventListener('click', dismissIntro);
introSplash.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault();
    dismissIntro();
  }
});
setTimeout(dismissIntro, 2200);

// Menu bindings
document.getElementById('btn-play')!.addEventListener('click', (e) => {
  (e.currentTarget as HTMLElement).blur();
  sound.playUiClick();
  engine.startRun();
});

for (const chip of sectorChips) {
  chip.addEventListener('click', () => {
    sound.playUiClick();
    save.selectedSector = chip.dataset.sector as SectorId;
    saveSaveData(save);
    syncMenuUI();
    engine.refreshCustomization();
  });
}

btnAudioToggle.addEventListener('click', () => {
  sound.unlock();
  const next = !(save.musicEnabled || save.sfxEnabled);
  save.musicEnabled = next;
  save.sfxEnabled = next;
  sound.setMusicEnabled(next);
  sound.setSfxEnabled(next);
  saveSaveData(save);
  syncMenuUI();
});

document.getElementById('btn-open-shop')!.addEventListener('click', () => {
  sound.playUiClick();
  renderShop();
  shopDialog.showModal();
});
document.getElementById('btn-close-shop')!.addEventListener('click', () => {
  sound.playUiClick();
  shopDialog.close();
});

for (const tabBtn of Array.from(document.querySelectorAll<HTMLButtonElement>('.tab-btn'))) {
  tabBtn.addEventListener('click', () => {
    sound.playUiClick();
    activeShopTab = tabBtn.dataset.tab as typeof activeShopTab;
    for (const b of document.querySelectorAll<HTMLButtonElement>('.tab-btn')) {
      const isAct = b === tabBtn;
      b.classList.toggle('active', isAct);
      b.setAttribute('aria-selected', String(isAct));
    }
    renderShop();
  });
}

document.getElementById('btn-open-missions')!.addEventListener('click', () => {
  sound.playUiClick();
  renderMissions();
  missionsDialog.showModal();
});
document.getElementById('btn-close-missions')!.addEventListener('click', () => {
  sound.playUiClick();
  missionsDialog.close();
});

// In-run buttons
document.getElementById('btn-pause')!.addEventListener('click', () => {
  sound.playUiClick();
  engine.pauseGame();
});
btnHoverboard.addEventListener('click', () => {
  engine.activateHoverboard();
});

// Pause Dialog buttons
document.getElementById('btn-resume')!.addEventListener('click', () => {
  sound.playUiClick();
  engine.resumeGame();
});
document.getElementById('btn-restart-pause')!.addEventListener('click', () => {
  sound.playUiClick();
  pauseDialog.close();
  engine.startRun();
});
document.getElementById('btn-home-pause')!.addEventListener('click', () => {
  sound.playUiClick();
  pauseDialog.close();
  engine.resetWorldToMenu();
});
document.getElementById('btn-toggle-music')!.addEventListener('click', () => {
  save.musicEnabled = !save.musicEnabled;
  sound.setMusicEnabled(save.musicEnabled);
  saveSaveData(save);
  syncAudioButtons();
  syncMenuUI();
});
document.getElementById('btn-toggle-sfx')!.addEventListener('click', () => {
  save.sfxEnabled = !save.sfxEnabled;
  sound.setSfxEnabled(save.sfxEnabled);
  saveSaveData(save);
  syncAudioButtons();
  syncMenuUI();
});

// Revive Dialog buttons
document.getElementById('btn-revive-key')!.addEventListener('click', () => {
  engine.useKeyRevive();
});
document.getElementById('btn-revive-skip')!.addEventListener('click', () => {
  engine.declineRevive();
});

// GameOver Dialog buttons
document.getElementById('btn-play-again')!.addEventListener('click', () => {
  sound.playUiClick();
  gameoverDialog.close();
  engine.startRun();
});
document.getElementById('btn-go-shop')!.addEventListener('click', () => {
  sound.playUiClick();
  gameoverDialog.close();
  engine.resetWorldToMenu();
  renderShop();
  shopDialog.showModal();
});
document.getElementById('btn-go-home')!.addEventListener('click', () => {
  sound.playUiClick();
  gameoverDialog.close();
  engine.resetWorldToMenu();
});

// Fallback light-dismiss for browsers lacking <dialog closedby="any">
if (!('closedBy' in HTMLDialogElement.prototype)) {
  const outside = (e: PointerEvent, dialog: HTMLDialogElement) => {
    const r = dialog.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };
  for (const dialog of document.querySelectorAll<HTMLDialogElement>('dialog[closedby="any"]')) {
    let pressedOutside = false;
    dialog.addEventListener('pointerdown', (e) => {
      pressedOutside = outside(e, dialog);
    });
    dialog.addEventListener('pointerup', (e) => {
      if (pressedOutside && outside(e, dialog)) dialog.close();
    });
  }
}

// Keyboard controls
window.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
    e.preventDefault();
    engine.moveLane(-1);
  } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
    e.preventDefault();
    engine.moveLane(1);
  } else if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
    e.preventDefault();
    engine.triggerJump();
  } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
    e.preventDefault();
    engine.triggerRoll();
  } else if (e.key === ' ') {
    e.preventDefault();
    engine.activateHoverboard();
  } else if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') {
    if (!shopDialog.open && !missionsDialog.open && !gameoverDialog.open && !reviveDialog.open) {
      if (pauseDialog.open) engine.resumeGame();
      else engine.pauseGame();
    }
  }
});

// Responsive Pointer Swipe + Double-Tap Hoverboard on Canvas
let swipeStartX = 0;
let swipeStartY = 0;
let swipeActive = false;
let swipeTriggered = false;
let lastTapAt = 0;

stageEl.addEventListener('pointerdown', (e) => {
  swipeStartX = e.clientX;
  swipeStartY = e.clientY;
  swipeActive = true;
  swipeTriggered = false;

  const now = performance.now();
  if (now - lastTapAt < 280) {
    engine.activateHoverboard();
    lastTapAt = 0;
  } else {
    lastTapAt = now;
  }
});

stageEl.addEventListener('pointermove', (e) => {
  if (!swipeActive || swipeTriggered) return;
  const dx = e.clientX - swipeStartX;
  const dy = e.clientY - swipeStartY;
  const threshold = 24;
  if (Math.hypot(dx, dy) < threshold) return;

  swipeTriggered = true;
  if (Math.abs(dx) > Math.abs(dy)) {
    engine.moveLane(dx > 0 ? 1 : -1);
  } else if (dy < 0) {
    engine.triggerJump();
  } else {
    engine.triggerRoll();
  }
});

stageEl.addEventListener('pointerup', () => {
  swipeActive = false;
  swipeTriggered = false;
});

stageEl.addEventListener('pointercancel', () => {
  swipeActive = false;
  swipeTriggered = false;
});

syncMenuUI();
