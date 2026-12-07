import { BUS_ROOF_Y } from '../data/catalog';
import type { LaneIndex, PowerUpType, SectorId } from '../types';
import type { CoinEntity, ObstacleEntity, PickupEntity, WorldBuilder } from './worldBuilder';

const LANES: LaneIndex[] = [-1, 0, 1];
const POWERUPS: PowerUpType[] = ['magnet', 'jetpack', 'shoes', 'multiplier'];

function pick<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function shuffledLanes(): LaneIndex[] {
  const copy: LaneIndex[] = [...LANES];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export interface GeneratedChunk {
  length: number;
  obstacles: ObstacleEntity[];
  coins: CoinEntity[];
  pickups: PickupEntity[];
}

/**
 * Reverse-engineered Subway Surfers chunk pattern generator:
 * Guarantees every chunk has at least one clean valid path (dodge, jump, roll, or bus roof)
 * and places coin arcs/lines + power-ups to reward skill routes.
 */
export class TrackGenerator {
  private builder: WorldBuilder;
  private chunkCount = 0;

  constructor(builder: WorldBuilder) {
    this.builder = builder;
  }

  public reset(): void {
    this.chunkCount = 0;
  }

  public generateChunk(zStart: number, sector: SectorId, distance: number): GeneratedChunk {
    this.chunkCount++;
    const obstacles: ObstacleEntity[] = [];
    const coins: CoinEntity[] = [];
    const pickups: PickupEntity[] = [];

    // Difficulty scales smoothly from 0..1 over first 1800 meters
    const diff = Math.min(1, distance / 1800);

    // Choose a Subway Surfers style chunk archetype
    const roll = Math.random();
    let chunkLength = 30;

    if (this.chunkCount <= 2) {
      // Gentle opening: coin lines + 1 low barricade
      chunkLength = 26;
      const coinLane = pick(LANES);
      this.addCoinLine(coins, coinLane, 1.0, zStart - 4, zStart - 20, 3.2);
      obstacles.push(this.builder.createObstacle('low_barrier', coinLane, zStart - 14, sector));
      // Raise coins over barrier in a jump arc
      for (const c of coins) {
        const dz = Math.abs(c.z - (zStart - 14));
        if (dz < 4.5) {
          c.y = 2.4 - dz * 0.25;
          c.mesh.position.y = c.y;
        }
      }
    } else if (roll < 0.24) {
      // Archetype 1: Ramp onto Parked BEST/DTC Bus Roof Chain (Subway Surfers train-roof run!)
      chunkLength = 34;
      const [busLane, sideLane, thirdLane] = shuffledLanes();

      // Ramp at zStart - 6, Bus 1 at zStart - 13.8, Bus 2 at zStart - 25.6
      obstacles.push(this.builder.createObstacle('bus_ramp', busLane, zStart - 6.0, sector));
      obstacles.push(this.builder.createObstacle('parked_bus', busLane, zStart - 13.8, sector));
      obstacles.push(this.builder.createObstacle('parked_bus', busLane, zStart - 25.6, sector));

      // Elevated rooftop coin line!
      this.addCoinLine(coins, busLane, BUS_ROOF_Y + 0.95, zStart - 10, zStart - 29, 2.8);

      // Adjacent lane obstacles (never block thirdLane completely without jump/roll)
      obstacles.push(this.builder.createObstacle('low_barrier', sideLane, zStart - 14, sector));
      if (diff > 0.25) {
        obstacles.push(this.builder.createObstacle('high_arch', thirdLane, zStart - 22, sector));
      }

      // Bonus powerup on bus roof!
      if (Math.random() < 0.55) {
        const pKind = Math.random() < 0.25 ? 'mystery' : pick(POWERUPS);
        pickups.push(this.builder.createPickup(pKind, busLane, BUS_ROOF_Y + 1.1, zStart - 21));
      }
    } else if (roll < 0.48) {
      // Archetype 2: Under-Over Combo (Roll under High Arch -> Jump over Low Barricade)
      chunkLength = 30;
      const [comboLane, altLane, blockLane] = shuffledLanes();

      obstacles.push(this.builder.createObstacle('high_arch', comboLane, zStart - 8, sector));
      obstacles.push(this.builder.createObstacle('low_barrier', comboLane, zStart - 21, sector));
      obstacles.push(this.builder.createObstacle('full_barrier', blockLane, zStart - 14, sector));
      if (diff > 0.35) {
        obstacles.push(this.builder.createObstacle('parked_bus', altLane, zStart - 16, sector));
      }

      this.addCoinLine(coins, comboLane, 0.95, zStart - 4, zStart - 13, 2.8);
      this.addCoinArc(coins, comboLane, zStart - 21, 5);
    } else if (roll < 0.74) {
      // Archetype 3: Oncoming Indian Traffic (Auto-Rickshaws & Moving City Buses!)
      chunkLength = 32;
      const [trafficLane1, trafficLane2, safeLane] = shuffledLanes();

      obstacles.push(this.builder.createObstacle('moving_auto', trafficLane1, zStart - 18, sector));
      if (diff > 0.3) {
        obstacles.push(
          this.builder.createObstacle(
            Math.random() < 0.5 ? 'moving_bus' : 'moving_auto',
            trafficLane2,
            zStart - 26,
            sector,
          ),
        );
      }
      // Keep safeLane navigable (maybe one low jump)
      if (diff > 0.45) {
        obstacles.push(this.builder.createObstacle('low_barrier', safeLane, zStart - 14, sector));
        this.addCoinArc(coins, safeLane, zStart - 14, 5);
      } else {
        this.addCoinLine(coins, safeLane, 1.0, zStart - 6, zStart - 25, 3.0);
      }
    } else {
      // Archetype 4: Bazaar Slalom (Diagonal coin trail weaving between barriers & parked buses)
      chunkLength = 30;
      const [l1, l2, l3] = shuffledLanes();
      obstacles.push(this.builder.createObstacle('parked_bus', l1, zStart - 13, sector));
      obstacles.push(this.builder.createObstacle('low_barrier', l2, zStart - 9, sector));
      obstacles.push(this.builder.createObstacle('high_arch', l3, zStart - 21, sector));

      // Diagonal coin trail: l2 (jump) -> l3 (roll)
      this.addCoinArc(coins, l2, zStart - 9, 4);
      this.addCoinLine(coins, l3, 0.85, zStart - 16, zStart - 26, 2.8);
    }

    // Periodic Power-Up / Mystery Dabba spawn in open space
    if (this.chunkCount % 3 === 0 && pickups.length === 0) {
      const pLane = pick(LANES);
      const pKind = Math.random() < 0.22 ? 'mystery' : pick(POWERUPS);
      pickups.push(this.builder.createPickup(pKind, pLane, 1.25, zStart - 5.5));
    }

    return { length: chunkLength, obstacles, coins, pickups };
  }

  private addCoinLine(
    out: CoinEntity[],
    lane: LaneIndex,
    y: number,
    zFrom: number,
    zTo: number,
    step: number,
  ): void {
    for (let z = zFrom; z >= zTo; z -= step) {
      out.push(this.builder.createCoin(lane, y, z));
    }
  }

  private addCoinArc(out: CoinEntity[], lane: LaneIndex, zCenter: number, count: number): void {
    const half = (count - 1) / 2;
    for (let i = 0; i < count; i++) {
      const t = (i - half) / Math.max(1, half);
      const z = zCenter - (i - half) * 2.1;
      const y = 1.0 + (1 - t * t) * 1.65;
      out.push(this.builder.createCoin(lane, y, z));
    }
  }
}
