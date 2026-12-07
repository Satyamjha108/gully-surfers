import * as THREE from 'three';
import {
  BOARDS,
  BUS_ROOF_Y,
  CHARACTERS,
  HOVERBOARD_DURATION,
  LANE_WIDTH,
  SECTOR_ORDER,
  SECTORS,
} from '../data/catalog';
import type {
  ActivePowerUpState,
  GamePhase,
  LaneIndex,
  PowerUpType,
  RunHudState,
  SaveData,
  SectorId,
} from '../types';
import type { SoundEngine } from '../audio/soundEngine';
import { applyMissionProgress, getPowerUpDuration } from '../ui/storage';
import { ChaserRig, RunnerRig } from './characterMesh';
import { createStreetTextures } from './textures';
import { TrackGenerator } from './trackGenerator';
import {
  SEGMENT_LENGTH,
  WorldBuilder,
  type CoinEntity,
  type ObstacleEntity,
  type PickupEntity,
  type RoadSegment,
} from './worldBuilder';

const GRAVITY = -44;
const JUMP_VEL = 15.2;
const SUPER_JUMP_VEL = 21.8;
const FAST_FALL_VEL = -35;
const BASE_SPEED = 16.5;
const MAX_SPEED = 37.5;
const JETPACK_Y = 8.6;

export interface EngineCallbacks {
  onHudUpdate: (state: RunHudState) => void;
  onSaveChanged: () => void;
  onRunEnded: (summary: {
    score: number;
    coins: number;
    distance: number;
    newHighScore: boolean;
    missionsCompleted: string[];
    leveledUpMultiplier: boolean;
  }) => void;
}

export class GameEngine {
  private container: HTMLElement;
  private save: SaveData;
  private sound: SoundEngine;
  private callbacks: EngineCallbacks;

  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private hemiLight!: THREE.HemisphereLight;
  private sunLight!: THREE.DirectionalLight;
  private skyMat!: THREE.MeshBasicMaterial;

  private worldBuilder!: WorldBuilder;
  private trackGen!: TrackGenerator;
  private runner!: RunnerRig;
  private chaser!: ChaserRig;

  private segments: RoadSegment[] = [];
  private obstacles: ObstacleEntity[] = [];
  private coins: CoinEntity[] = [];
  private pickups: PickupEntity[] = [];

  // Run physics & state
  private phase: GamePhase = 'menu';
  private rafId = 0;
  private lastTs = 0;
  private elapsedTime = 0;
  private runTime = 0;

  private targetLane: LaneIndex = 0;
  private prevLane: LaneIndex = 0;
  private laneSwitchTimer = 0;
  private playerX = 0;
  private playerY = 0;
  private playerZ = 0;
  private velY = 0;
  private isGrounded = true;
  private coyoteTimer = 0;
  private rollTimer = 0;
  private queuedJump = false;
  private queuedRoll = false;
  private invulnTimer = 0;
  private stumbleTimer = 0;
  private shakeTimer = 0;

  private speed = BASE_SPEED;
  private distance = 0;
  private score = 0;
  private runCoins = 0;
  private nearMisses = 0;
  private revivesUsed = 0;
  private reviveCountdown = 0;
  private newHighScore = false;
  private currentSector: SectorId = 'mumbai';

  private powerTimers: Record<PowerUpType, number> = {
    magnet: 0,
    jetpack: 0,
    shoes: 0,
    multiplier: 0,
  };
  private powerDurations: Record<PowerUpType, number> = {
    magnet: 10,
    jetpack: 8,
    shoes: 11,
    multiplier: 12,
  };
  private hoverboardTimer = 0;
  private jetpackSpawnCooldown = 0;

  private nextSegmentZ = 15;
  private nextChunkZ = -28;
  private toastText: string | null = null;
  private toastTimer = 0;
  private hudEmitAccum = 0;
  private runMissionDeltas = {
    coins: 0,
    distance: 0,
    jumps: 0,
    rolls: 0,
    powerups: 0,
    boards: 0,
    nearMisses: 0,
  };
  private lastReportedDistance = 0;

  // Color interpolation for smooth sector transitions
  private fogColorCurrent = new THREE.Color(SECTORS.mumbai.fogColor);
  private skyColorCurrent = new THREE.Color(SECTORS.mumbai.skyTop);
  private ambientColorCurrent = new THREE.Color(SECTORS.mumbai.ambientColor);

  constructor(
    container: HTMLElement,
    save: SaveData,
    sound: SoundEngine,
    callbacks: EngineCallbacks,
  ) {
    this.container = container;
    this.save = save;
    this.sound = sound;
    this.callbacks = callbacks;

    this.initScene();
    this.resetWorldToMenu();
    this.lastTs = performance.now();
    this.loop(this.lastTs);
  }

  private initScene(): void {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(this.container.clientWidth, this.container.clientHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(SECTORS.mumbai.fogColor, 0.0115);

    this.camera = new THREE.PerspectiveCamera(
      62,
      Math.max(1, this.container.clientWidth) / Math.max(1, this.container.clientHeight),
      0.2,
      190,
    );

    // Sky dome backdrop
    const skyGeo = new THREE.SphereGeometry(140, 16, 12);
    this.skyMat = new THREE.MeshBasicMaterial({
      color: SECTORS.mumbai.skyTop,
      side: THREE.BackSide,
      fog: false,
    });
    const skyDome = new THREE.Mesh(skyGeo, this.skyMat);
    this.scene.add(skyDome);

    this.hemiLight = new THREE.HemisphereLight(0xffe8c2, 0x334155, 1.05);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff1d0, 1.55);
    this.sunLight.position.set(16, 28, 12);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 90;
    this.sunLight.shadow.camera.left = -20;
    this.sunLight.shadow.camera.right = 20;
    this.sunLight.shadow.camera.top = 25;
    this.sunLight.shadow.camera.bottom = -25;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    const textures = createStreetTextures();
    this.worldBuilder = new WorldBuilder(textures);
    this.trackGen = new TrackGenerator(this.worldBuilder);

    const charDef = CHARACTERS.find((c) => c.id === this.save.selectedCharacter) ?? CHARACTERS[0];
    const boardDef = BOARDS.find((b) => b.id === this.save.selectedBoard) ?? BOARDS[0];
    this.runner = new RunnerRig(charDef, boardDef);
    this.scene.add(this.runner.root);

    this.chaser = new ChaserRig();
    this.scene.add(this.chaser.root);

    window.addEventListener('resize', this.handleResize);
  }

  private handleResize = (): void => {
    if (!this.container) return;
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  public refreshCustomization(): void {
    const charDef = CHARACTERS.find((c) => c.id === this.save.selectedCharacter) ?? CHARACTERS[0];
    const boardDef = BOARDS.find((b) => b.id === this.save.selectedBoard) ?? BOARDS[0];
    this.runner.rebuildCharacter(charDef);
    this.runner.setBoardStyle(boardDef);
    if (this.phase === 'menu') {
      this.currentSector = this.save.selectedSector;
      this.resetWorldToMenu();
    }
  }

  private clearWorldEntities(): void {
    for (const s of this.segments) this.scene.remove(s.group);
    for (const o of this.obstacles) this.scene.remove(o.mesh);
    for (const c of this.coins) this.scene.remove(c.mesh);
    for (const p of this.pickups) this.scene.remove(p.mesh);
    this.segments = [];
    this.obstacles = [];
    this.coins = [];
    this.pickups = [];
  }

  public resetWorldToMenu(): void {
    this.clearWorldEntities();
    this.trackGen.reset();
    this.phase = 'menu';
    this.currentSector = this.save.selectedSector;

    const theme = SECTORS[this.currentSector];
    this.fogColorCurrent.setHex(theme.fogColor);
    this.skyColorCurrent.setHex(theme.skyTop);
    this.ambientColorCurrent.setHex(theme.ambientColor);
    (this.scene.fog as THREE.FogExp2).color.copy(this.fogColorCurrent);
    this.skyMat.color.copy(this.skyColorCurrent);

    this.playerX = 0;
    this.playerY = 0;
    this.playerZ = 0;
    this.targetLane = 0;
    this.prevLane = 0;
    this.velY = 0;
    this.isGrounded = true;
    this.rollTimer = 0;
    this.hoverboardTimer = 0;
    this.stumbleTimer = 0;
    this.invulnTimer = 0;
    this.powerTimers = { magnet: 0, jetpack: 0, shoes: 0, multiplier: 0 };

    this.runner.root.position.set(0, 0, 0);
    this.runner.setPowerVisuals(false, false, false, false);
    this.chaser.root.position.set(1.6, 0, 2.3);
    this.chaser.root.visible = true;

    // Pre-spawn 6 clean street segments for menu showcase
    this.nextSegmentZ = 15;
    for (let i = 0; i < 6; i++) {
      this.spawnNextSegment();
    }
    this.nextChunkZ = -26;
    this.emitHud();
  }

  public startRun(): void {
    this.sound.unlock();
    this.sound.startMusic();
    this.sound.duckMusic(false);

    this.clearWorldEntities();
    this.trackGen.reset();

    this.phase = 'playing';
    this.currentSector = this.save.selectedSector;
    this.runTime = 0;
    this.speed = BASE_SPEED;
    this.distance = 0;
    this.lastReportedDistance = 0;
    this.score = 0;
    this.runCoins = 0;
    this.nearMisses = 0;
    this.revivesUsed = 0;
    this.newHighScore = false;
    this.toastText = null;
    this.toastTimer = 0;

    this.playerX = 0;
    this.playerY = 0;
    this.playerZ = 0;
    this.targetLane = 0;
    this.prevLane = 0;
    this.laneSwitchTimer = 0;
    this.velY = 0;
    this.isGrounded = true;
    this.rollTimer = 0;
    this.queuedJump = false;
    this.queuedRoll = false;
    this.invulnTimer = 0;
    this.stumbleTimer = 3.2; // Inspector Shinde chases right behind you at start!
    this.hoverboardTimer = 0;
    this.powerTimers = { magnet: 0, jetpack: 0, shoes: 0, multiplier: 0 };
    this.runMissionDeltas = {
      coins: 0,
      distance: 0,
      jumps: 0,
      rolls: 0,
      powerups: 0,
      boards: 0,
      nearMisses: 0,
    };

    const theme = SECTORS[this.currentSector];
    this.fogColorCurrent.setHex(theme.fogColor);
    this.skyColorCurrent.setHex(theme.skyTop);
    this.ambientColorCurrent.setHex(theme.ambientColor);

    this.nextSegmentZ = 15;
    for (let i = 0; i < 7; i++) {
      this.spawnNextSegment();
    }
    this.nextChunkZ = -24;
    while (this.nextChunkZ > -145) {
      this.spawnNextChunk();
    }

    this.sound.playStumble();
    this.showToast(`CHALO! ESCAPE INSPECTOR SHINDE!`);
    this.emitHud();
  }

  public pauseGame(): void {
    if (this.phase === 'playing') {
      this.phase = 'paused';
      this.sound.duckMusic(true);
      this.emitHud();
    }
  }

  public resumeGame(): void {
    if (this.phase === 'paused') {
      this.phase = 'playing';
      this.sound.duckMusic(false);
      this.lastTs = performance.now();
      this.emitHud();
    }
  }

  public useKeyRevive(): void {
    if (this.phase !== 'revive_offer' || this.save.keys <= 0) return;
    this.save.keys -= 1;
    this.revivesUsed += 1;
    this.callbacks.onSaveChanged();

    this.phase = 'playing';
    this.sound.duckMusic(false);
    this.sound.playPowerUp();
    this.invulnTimer = 2.6;
    this.stumbleTimer = 0;
    this.playerY = Math.max(this.playerY, 0.2);
    this.velY = 0;
    this.clearObstaclesAround(this.playerZ, 26);
    this.showToast('CHAI KEY REVIVE! KEEP RUNNING!');
    this.emitHud();
  }

  public declineRevive(): void {
    if (this.phase === 'revive_offer') {
      this.finalizeGameOver();
    }
  }

  public moveLane(delta: -1 | 1): void {
    if (this.phase !== 'playing') return;
    const next = Math.max(-1, Math.min(1, this.targetLane + delta)) as LaneIndex;
    if (next !== this.targetLane) {
      this.prevLane = this.targetLane;
      this.targetLane = next;
      this.laneSwitchTimer = 0.28;
      this.sound.playSwipe();
    }
  }

  public triggerJump(): void {
    if (this.phase !== 'playing' || this.powerTimers.jetpack > 0) return;
    if (this.isGrounded || this.coyoteTimer > 0) {
      this.velY = this.powerTimers.shoes > 0 ? SUPER_JUMP_VEL : JUMP_VEL;
      this.isGrounded = false;
      this.coyoteTimer = 0;
      this.rollTimer = 0;
      this.queuedJump = false;
      this.runMissionDeltas.jumps += 1;
      this.sound.playJump(this.powerTimers.shoes > 0);
    } else {
      this.queuedJump = true;
      setTimeout(() => {
        this.queuedJump = false;
      }, 180);
    }
  }

  public triggerRoll(): void {
    if (this.phase !== 'playing' || this.powerTimers.jetpack > 0) return;
    if (!this.isGrounded) {
      // Subway Surfers pro fast-fall!
      this.velY = Math.min(this.velY, FAST_FALL_VEL);
      this.queuedRoll = true;
      this.sound.playRoll();
    } else if (this.rollTimer <= 0.1) {
      this.rollTimer = 0.65;
      this.runMissionDeltas.rolls += 1;
      this.sound.playRoll();
    }
  }

  public activateHoverboard(): void {
    if (this.phase !== 'playing') return;
    if (this.hoverboardTimer > 0 || this.powerTimers.jetpack > 0) return;
    if (this.save.hoverboards <= 0) {
      this.showToast('NO BOARDS! BUY IN SHOP');
      return;
    }
    this.save.hoverboards -= 1;
    this.hoverboardTimer = HOVERBOARD_DURATION;
    this.runMissionDeltas.boards += 1;
    this.callbacks.onSaveChanged();
    this.sound.playHoverboard();
    this.showToast('DESI HOVERBOARD ACTIVE!');
    this.emitHud();
  }

  private showToast(msg: string): void {
    this.toastText = msg;
    this.toastTimer = 2.1;
  }

  private spawnNextSegment(): void {
    const seg = this.worldBuilder.createRoadSegment(this.nextSegmentZ, this.currentSector);
    this.scene.add(seg.group);
    this.segments.push(seg);
    this.nextSegmentZ -= SEGMENT_LENGTH;
  }

  private spawnNextChunk(): void {
    const chunk = this.trackGen.generateChunk(this.nextChunkZ, this.currentSector, this.distance);
    for (const o of chunk.obstacles) {
      this.scene.add(o.mesh);
      this.obstacles.push(o);
    }
    for (const c of chunk.coins) {
      this.scene.add(c.mesh);
      this.coins.push(c);
    }
    for (const p of chunk.pickups) {
      this.scene.add(p.mesh);
      this.pickups.push(p);
    }
    this.nextChunkZ -= chunk.length;
  }

  private loop = (ts: number): void => {
    this.rafId = requestAnimationFrame(this.loop);
    const dt = Math.min((ts - this.lastTs) / 1000, 0.05);
    this.lastTs = ts;
    this.elapsedTime += dt;

    if (this.phase === 'menu') {
      this.updateMenuCamera(dt);
      this.runner.update({
        time: this.elapsedTime,
        speed: 0,
        isGrounded: true,
        isRolling: false,
        isJetpack: false,
        isHoverboard: false,
        isIdle: true,
        isCrashed: false,
        bankAngle: 0,
        jumpVel: 0,
      });
    } else if (this.phase === 'playing') {
      this.updatePlaying(dt);
    } else if (this.phase === 'revive_offer') {
      this.reviveCountdown -= dt;
      if (this.reviveCountdown <= 0) {
        this.finalizeGameOver();
      } else {
        this.hudEmitAccum += dt;
        if (this.hudEmitAccum >= 0.08) {
          this.hudEmitAccum = 0;
          this.emitHud();
        }
      }
      this.runner.update({
        time: this.elapsedTime,
        speed: 0,
        isGrounded: true,
        isRolling: false,
        isJetpack: false,
        isHoverboard: false,
        isIdle: false,
        isCrashed: true,
        bankAngle: 0,
        jumpVel: 0,
      });
    }

    this.renderer.render(this.scene, this.camera);
  };

  private updateMenuCamera(dt: number): void {
    const angle = Math.sin(this.elapsedTime * 0.45) * 0.35;
    const targetCam = new THREE.Vector3(Math.sin(angle) * 4.2, 2.7, 5.8);
    this.camera.position.lerp(targetCam, Math.min(1, dt * 4));
    this.camera.lookAt(0.2, 1.35, -1.5);
  }

  private updatePlaying(dt: number): void {
    this.runTime += dt;
    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) this.toastText = null;
    }

    // Asymptotic speed ramp (Subway Surfers feel)
    const speedFactor = 1 - Math.exp(-this.distance / 1500);
    this.speed = BASE_SPEED + (MAX_SPEED - BASE_SPEED) * speedFactor;

    const dz = this.speed * dt;
    this.distance += dz;
    this.playerZ = -this.distance;

    // Score ticks by distance * active multiplier
    const mult = this.getLiveMultiplier();
    this.score += dz * mult * 1.1;

    // Check sector transitions every 650m
    const startIdx = SECTOR_ORDER.indexOf(this.save.selectedSector);
    const sectorStep = Math.floor(this.distance / 650);
    const desiredSector = SECTOR_ORDER[(startIdx + sectorStep) % SECTOR_ORDER.length];
    if (desiredSector !== this.currentSector) {
      this.currentSector = desiredSector;
      this.showToast(`ENTERING ${SECTORS[desiredSector].name.toUpperCase()}!`);
    }
    this.lerpSectorAtmosphere(dt);

    // Update power-up & status timers
    for (const k of ['magnet', 'jetpack', 'shoes', 'multiplier'] as PowerUpType[]) {
      if (this.powerTimers[k] > 0) {
        const wasJetpack = k === 'jetpack';
        this.powerTimers[k] = Math.max(0, this.powerTimers[k] - dt);
        if (wasJetpack && this.powerTimers.jetpack === 0) {
          this.invulnTimer = Math.max(this.invulnTimer, 1.8);
        }
      }
    }
    if (this.hoverboardTimer > 0) {
      this.hoverboardTimer = Math.max(0, this.hoverboardTimer - dt);
    }
    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    if (this.stumbleTimer > 0) this.stumbleTimer = Math.max(0, this.stumbleTimer - dt);
    if (this.laneSwitchTimer > 0) this.laneSwitchTimer = Math.max(0, this.laneSwitchTimer - dt);
    if (this.shakeTimer > 0) this.shakeTimer = Math.max(0, this.shakeTimer - dt);

    // Lateral lane movement with snappy spring-like damping
    const targetX = this.targetLane * LANE_WIDTH;
    const prevX = this.playerX;
    this.playerX = THREE.MathUtils.lerp(this.playerX, targetX, Math.min(1, dt * 16));
    const lateralVel = (this.playerX - prevX) / Math.max(dt, 0.001);

    // Vertical physics (Jetpack vs Ground/Ramp/BusRoof/Gravity)
    if (this.powerTimers.jetpack > 0) {
      this.playerY = THREE.MathUtils.lerp(this.playerY, JETPACK_Y, Math.min(1, dt * 6));
      this.velY = 0;
      this.isGrounded = false;
      this.rollTimer = 0;
      this.spawnJetpackSkyCoins(dt);
    } else {
      const groundY = this.getGroundYAt(this.playerX, this.playerZ);
      if (this.isGrounded) {
        if (this.playerY > groundY + 0.15) {
          // Walked off a bus roof -> start falling with coyote grace!
          this.isGrounded = false;
          this.coyoteTimer = 0.12;
          this.velY = 0;
        } else {
          this.playerY = groundY;
          this.velY = 0;
        }
      } else {
        if (this.coyoteTimer > 0) this.coyoteTimer -= dt;
        this.velY += GRAVITY * dt;
        this.playerY += this.velY * dt;
        if (this.playerY <= groundY) {
          this.playerY = groundY;
          this.velY = 0;
          this.isGrounded = true;
          if (this.queuedRoll) {
            this.queuedRoll = false;
            this.rollTimer = 0.65;
            this.runMissionDeltas.rolls += 1;
          } else if (this.queuedJump) {
            this.triggerJump();
          }
        }
      }
    }

    if (this.rollTimer > 0) {
      this.rollTimer = Math.max(0, this.rollTimer - dt);
    }

    // Update runner rig & visuals
    this.runner.root.position.set(this.playerX, this.playerY, this.playerZ);
    this.runner.setPowerVisuals(
      this.powerTimers.magnet > 0,
      this.powerTimers.shoes > 0,
      this.powerTimers.jetpack > 0,
      this.hoverboardTimer > 0,
    );
    // Invulnerability blink
    this.runner.root.visible =
      this.invulnTimer <= 0 || Math.floor(this.elapsedTime * 18) % 2 === 0;

    this.runner.update({
      time: this.runTime,
      speed: this.speed,
      isGrounded: this.isGrounded,
      isRolling: this.rollTimer > 0,
      isJetpack: this.powerTimers.jetpack > 0,
      isHoverboard: this.hoverboardTimer > 0,
      isIdle: false,
      isCrashed: false,
      bankAngle: THREE.MathUtils.clamp(lateralVel * 0.08, -1, 1),
      jumpVel: this.velY,
    });

    // Update Chaser (Inspector Shinde + Sheru)
    const chaserBackOffset =
      this.stumbleTimer > 0
        ? 2.25 + (1 - Math.min(1, this.stumbleTimer / 4)) * 2.5
        : 9.5;
    this.chaser.root.visible = this.powerTimers.jetpack <= 0 && chaserBackOffset < 8.8;
    this.chaser.root.position.set(
      THREE.MathUtils.lerp(this.chaser.root.position.x, this.playerX, Math.min(1, dt * 6)),
      0,
      this.playerZ + chaserBackOffset,
    );
    this.chaser.update(this.runTime, this.speed);

    // Move sun with player so shadows stay crisp
    this.sunLight.position.set(this.playerX + 16, 28, this.playerZ + 12);
    this.sunLight.target.position.set(this.playerX, 0, this.playerZ - 14);

    // Camera follow with subtle FOV speed sensation + shake
    const targetFov = 61 + (this.speed - BASE_SPEED) * 0.45 + (this.powerTimers.jetpack > 0 ? 7 : 0);
    this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, Math.min(1, dt * 4));
    this.camera.updateProjectionMatrix();

    const shakeX = this.shakeTimer > 0 ? (Math.random() - 0.5) * 0.45 : 0;
    const shakeY = this.shakeTimer > 0 ? (Math.random() - 0.5) * 0.38 : 0;
    const camTargetX = this.playerX * 0.58 + shakeX;
    const camTargetY = this.playerY + (this.powerTimers.jetpack > 0 ? 3.2 : 4.25) + shakeY;
    const camTargetZ = this.playerZ + (this.powerTimers.jetpack > 0 ? 8.6 : 7.3);

    this.camera.position.x = THREE.MathUtils.lerp(this.camera.position.x, camTargetX, Math.min(1, dt * 9));
    this.camera.position.y = THREE.MathUtils.lerp(this.camera.position.y, camTargetY, Math.min(1, dt * 7));
    this.camera.position.z = camTargetZ;
    this.camera.lookAt(this.playerX * 0.42, this.playerY + 1.45, this.playerZ - 11.5);

    // Stream world segments & chunks infinitely
    while (this.nextSegmentZ > this.playerZ - 175) {
      this.spawnNextSegment();
    }
    while (this.nextChunkZ > this.playerZ - 155) {
      this.spawnNextChunk();
    }

    // Update obstacles, moving traffic, coins & pickups
    this.updateObstacles(dt);
    this.updateCoins(dt);
    this.updatePickups(dt);
    this.pruneBehindPlayer();

    // Update mission distance deltas smoothly
    const wholeMeters = Math.floor(this.distance);
    if (wholeMeters > this.lastReportedDistance) {
      this.runMissionDeltas.distance += wholeMeters - this.lastReportedDistance;
      this.lastReportedDistance = wholeMeters;
    }

    if (this.score > this.save.highScore) {
      this.newHighScore = true;
    }

    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.06) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }
  }

  private spawnJetpackSkyCoins(dt: number): void {
    this.jetpackSpawnCooldown -= dt;
    if (this.jetpackSpawnCooldown > 0) return;
    this.jetpackSpawnCooldown = 0.14;
    const lane = ([-1, 0, 1] as LaneIndex[])[Math.floor((this.runTime * 0.8) % 3)];
    const c = this.worldBuilder.createCoin(lane, JETPACK_Y + 0.3, this.playerZ - 28);
    this.scene.add(c.mesh);
    this.coins.push(c);
  }

  private getGroundYAt(x: number, z: number): number {
    let maxGround = 0;
    for (const obs of this.obstacles) {
      if (obs.kind !== 'bus_ramp' && obs.kind !== 'parked_bus') continue;
      const obsX = obs.lane * LANE_WIDTH;
      if (Math.abs(x - obsX) > obs.width * 0.54) continue;
      const halfL = obs.length * 0.5;
      if (z > obs.zCenter + halfL || z < obs.zCenter - halfL) continue;

      if (obs.kind === 'bus_ramp') {
        const t = THREE.MathUtils.clamp((obs.zCenter + halfL - z) / obs.length, 0, 1);
        maxGround = Math.max(maxGround, t * BUS_ROOF_Y);
      } else if (obs.kind === 'parked_bus' && this.playerY >= BUS_ROOF_Y - 0.85) {
        maxGround = Math.max(maxGround, BUS_ROOF_Y);
      }
    }
    return maxGround;
  }

  private updateObstacles(dt: number): void {
    const pHalfW = 0.34;
    const pHalfL = 0.36;
    const pHeight = this.rollTimer > 0 ? 0.82 : 1.72;
    const pBottom = this.playerY;
    const pTop = this.playerY + pHeight;

    for (let i = this.obstacles.length - 1; i >= 0; i--) {
      const obs = this.obstacles[i];
      if (obs.moveSpeed > 0) {
        obs.zCenter += obs.moveSpeed * dt;
        obs.mesh.position.z = obs.zCenter;
        const distAhead = this.playerZ - obs.zCenter;
        if (!obs.honked && distAhead > 0 && distAhead < 22) {
          obs.honked = true;
          this.sound.playHonk();
        }
      }

      if (this.invulnTimer > 0 || this.powerTimers.jetpack > 0) continue;
      if (obs.kind === 'bus_ramp') continue;

      const obsX = obs.lane * LANE_WIDTH;
      const dx = Math.abs(this.playerX - obsX);
      const dz = Math.abs(this.playerZ - obs.zCenter);

      // Near-miss check on oncoming traffic
      if (
        obs.moveSpeed > 0 &&
        !obs.nearMissed &&
        obs.zCenter > this.playerZ - 1.5 &&
        obs.zCenter < this.playerZ + 1.5 &&
        dx > obs.width * 0.5 &&
        dx < obs.width * 0.5 + 1.9
      ) {
        obs.nearMissed = true;
        this.nearMisses += 1;
        this.runMissionDeltas.nearMisses += 1;
        this.score += 50 * this.getLiveMultiplier();
        this.showToast('NEAR MISS! +50');
      }

      if (dx < obs.width * 0.5 + pHalfW && dz < obs.length * 0.5 + pHalfL) {
        // Above obstacle?
        if (pBottom >= obs.maxY - 0.38) continue;
        // Rolling under high arch?
        if (obs.kind === 'high_arch' && pTop <= obs.minY + 0.1) continue;

        // Side-graze stumble check (Subway Surfers forgiveness!)
        const isSideGraze =
          this.laneSwitchTimer > 0 &&
          this.playerZ < obs.zCenter + obs.length * 0.5 - 0.6;

        if (isSideGraze) {
          this.handleStumble();
        } else {
          this.handleFatalHit();
        }
        return;
      }
    }
  }

  private handleStumble(): void {
    if (this.stumbleTimer > 0.2 && this.stumbleTimer < 4.5) {
      // Stumbled twice while Inspector Shinde was already right behind you!
      this.handleFatalHit();
      return;
    }
    this.targetLane = this.prevLane;
    this.laneSwitchTimer = 0;
    this.stumbleTimer = 4.4;
    this.invulnTimer = 0.65;
    this.shakeTimer = 0.35;
    this.sound.playStumble();
    this.showToast('CAREFUL! HAWALDAR CLOSE!');
  }

  private handleFatalHit(): void {
    if (this.hoverboardTimer > 0) {
      // Hoverboard absorbs crash and blasts obstacles away!
      this.hoverboardTimer = 0;
      this.invulnTimer = 1.65;
      this.shakeTimer = 0.45;
      this.clearObstaclesAround(this.playerZ, 18);
      this.sound.playCrash();
      this.showToast('HOVERBOARD SAVED YOU!');
      this.emitHud();
      return;
    }

    this.sound.playCrash();
    this.sound.duckMusic(true);
    this.shakeTimer = 0.45;

    if (this.save.keys > 0 && this.revivesUsed < 2) {
      this.phase = 'revive_offer';
      this.reviveCountdown = 3.8;
      this.emitHud();
    } else {
      this.finalizeGameOver();
    }
  }

  private clearObstaclesAround(centerZ: number, radius: number): void {
    for (let i = this.obstacles.length - 1; i >= 0; i--) {
      const o = this.obstacles[i];
      if (Math.abs(o.zCenter - centerZ) < radius) {
        this.scene.remove(o.mesh);
        this.obstacles.splice(i, 1);
      }
    }
  }

  private updateCoins(dt: number): void {
    const magnetOn = this.powerTimers.magnet > 0;
    const pCenterY = this.playerY + 1.0;

    for (let i = this.coins.length - 1; i >= 0; i--) {
      const c = this.coins[i];
      if (c.collected) continue;

      c.mesh.rotation.y += dt * 3.8;
      const dx = this.playerX - c.x;
      const dy = pCenterY - c.y;
      const dz = this.playerZ - c.z;
      const distSq = dx * dx + dy * dy + dz * dz;

      if (magnetOn && distSq < 18 * 18) {
        c.magnetized = true;
      }

      if (c.magnetized) {
        const pull = Math.min(1, dt * 14);
        c.x = THREE.MathUtils.lerp(c.x, this.playerX, pull);
        c.y = THREE.MathUtils.lerp(c.y, pCenterY, pull);
        c.z = THREE.MathUtils.lerp(c.z, this.playerZ, pull);
        c.mesh.position.set(c.x, c.y, c.z);
      }

      if (distSq < 1.35 * 1.35) {
        c.collected = true;
        this.scene.remove(c.mesh);
        this.coins.splice(i, 1);
        this.runCoins += 1;
        this.runMissionDeltas.coins += 1;
        this.score += 10 * this.getLiveMultiplier();
        this.sound.playCoin();
      }
    }
  }

  private updatePickups(dt: number): void {
    const pCenterY = this.playerY + 1.0;
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const p = this.pickups[i];
      if (p.collected) continue;

      p.mesh.rotation.y += dt * 2.5;
      p.mesh.position.y = p.y + Math.sin(this.elapsedTime * 4 + p.id) * 0.18;

      const px = p.lane * LANE_WIDTH;
      const dx = this.playerX - px;
      const dy = pCenterY - p.y;
      const dz = this.playerZ - p.z;
      if (dx * dx + dy * dy + dz * dz < 1.55 * 1.55) {
        p.collected = true;
        this.scene.remove(p.mesh);
        this.pickups.splice(i, 1);
        this.sound.playPowerUp();
        this.runMissionDeltas.powerups += 1;

        if (p.kind === 'mystery') {
          this.grantMysteryReward();
        } else {
          const dur = getPowerUpDuration(this.save, p.kind);
          this.powerDurations[p.kind] = dur;
          this.powerTimers[p.kind] = dur;
          const labelMap: Record<PowerUpType, string> = {
            magnet: 'CHUMBAK MAGNET!',
            jetpack: 'CHAI-JETPACK LAUNCH!',
            shoes: 'JADOO SUPER SHOES!',
            multiplier: '2× MASALA MULTIPLIER!',
          };
          this.showToast(labelMap[p.kind]);
          if (p.kind === 'jetpack') {
            this.isGrounded = false;
          }
        }
        this.emitHud();
      }
    }
  }

  private grantMysteryReward(): void {
    const r = Math.random();
    if (r < 0.55) {
      const bonus = 80;
      this.runCoins += bonus;
      this.runMissionDeltas.coins += bonus;
      this.showToast(`MASALA DABBA: +${bonus} ₹ COINS!`);
    } else if (r < 0.85) {
      this.save.hoverboards += 1;
      this.callbacks.onSaveChanged();
      this.showToast('MASALA DABBA: +1 HOVERBOARD!');
    } else {
      this.save.keys += 1;
      this.callbacks.onSaveChanged();
      this.showToast('MASALA DABBA: +1 CHAI KEY!');
    }
  }

  private pruneBehindPlayer(): void {
    const cutoff = this.playerZ + 38;
    while (this.segments.length > 0 && this.segments[0].zCenter > cutoff + 20) {
      const seg = this.segments.shift()!;
      this.scene.remove(seg.group);
    }
    this.obstacles = this.obstacles.filter((o) => {
      if (o.zCenter - o.length * 0.5 > cutoff) {
        this.scene.remove(o.mesh);
        return false;
      }
      return true;
    });
    this.coins = this.coins.filter((c) => {
      if (c.z > cutoff) {
        this.scene.remove(c.mesh);
        return false;
      }
      return true;
    });
    this.pickups = this.pickups.filter((p) => {
      if (p.z > cutoff) {
        this.scene.remove(p.mesh);
        return false;
      }
      return true;
    });
  }

  private lerpSectorAtmosphere(dt: number): void {
    const theme = SECTORS[this.currentSector];
    const t = Math.min(1, dt * 1.4);
    this.fogColorCurrent.lerp(new THREE.Color(theme.fogColor), t);
    this.skyColorCurrent.lerp(new THREE.Color(theme.skyTop), t);
    this.ambientColorCurrent.lerp(new THREE.Color(theme.ambientColor), t);
    (this.scene.fog as THREE.FogExp2).color.copy(this.fogColorCurrent);
    this.skyMat.color.copy(this.skyColorCurrent);
    this.hemiLight.color.copy(this.ambientColorCurrent);
  }

  private finalizeGameOver(): void {
    this.phase = 'gameover';
    const finalScore = Math.floor(this.score);
    const finalDist = Math.floor(this.distance);
    const isNewBest = finalScore > this.save.highScore;

    this.save.highScore = Math.max(this.save.highScore, finalScore);
    this.save.bestDistance = Math.max(this.save.bestDistance, finalDist);
    this.save.totalCoins += this.runCoins;
    this.save.totalRuns += 1;

    const missionResult = applyMissionProgress(this.save, this.runMissionDeltas);
    this.callbacks.onSaveChanged();
    this.emitHud();
    this.callbacks.onRunEnded({
      score: finalScore,
      coins: this.runCoins,
      distance: finalDist,
      newHighScore: isNewBest,
      missionsCompleted: missionResult.newlyCompleted.map((m) => m.title),
      leveledUpMultiplier: missionResult.leveledUpSet,
    });
  }

  private getLiveMultiplier(): number {
    const boost = this.powerTimers.multiplier > 0 ? 2 : 1;
    return this.save.baseMultiplier * boost;
  }

  private emitHud(): void {
    const activePowerUps: ActivePowerUpState[] = (
      ['magnet', 'jetpack', 'shoes', 'multiplier'] as PowerUpType[]
    )
      .filter((t) => this.powerTimers[t] > 0)
      .map((t) => ({
        type: t,
        remaining: this.powerTimers[t],
        duration: this.powerDurations[t],
      }));

    this.callbacks.onHudUpdate({
      phase: this.phase,
      score: Math.floor(this.score),
      coins: this.runCoins,
      distance: Math.floor(this.distance),
      multiplier: this.getLiveMultiplier(),
      sector: this.currentSector,
      sectorName: SECTORS[this.currentSector].name,
      activePowerUps,
      hoverboardRemaining: this.hoverboardTimer,
      hoverboardDuration: HOVERBOARD_DURATION,
      stumbleTimer: this.stumbleTimer,
      keysRemaining: this.save.keys,
      hoverboardsStock: this.save.hoverboards,
      reviveCountdown: Math.max(0, this.reviveCountdown),
      revivesUsed: this.revivesUsed,
      newHighScore: this.newHighScore,
      speedKmh: Math.round(this.speed * 3.6),
      nearMisses: this.nearMisses,
      toastText: this.toastText,
    });
  }

  public dispose(): void {
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.handleResize);
    this.renderer.dispose();
  }
}
