import * as THREE from 'three';
import { BUS_ROOF_Y, LANE_WIDTH, SECTORS } from '../data/catalog';
import type { LaneIndex, ObstacleKind, PowerUpType, SectorId } from '../types';
import type { StreetTextures } from './textures';

export interface ObstacleEntity {
  id: number;
  kind: ObstacleKind;
  lane: LaneIndex;
  zCenter: number; // world Z (player runs toward -Z)
  length: number;
  width: number;
  minY: number;
  maxY: number;
  moveSpeed: number; // positive = moves toward +Z (oncoming toward player)
  honked: boolean;
  nearMissed: boolean;
  mesh: THREE.Group;
}

export interface CoinEntity {
  id: number;
  lane: LaneIndex;
  x: number;
  y: number;
  z: number;
  collected: boolean;
  magnetized: boolean;
  mesh: THREE.Mesh;
}

export interface PickupEntity {
  id: number;
  kind: PowerUpType | 'mystery';
  lane: LaneIndex;
  y: number;
  z: number;
  collected: boolean;
  mesh: THREE.Group;
}

export interface RoadSegment {
  zCenter: number;
  group: THREE.Group;
  sector: SectorId;
}

export const SEGMENT_LENGTH = 30;

export class WorldBuilder {
  private tex: StreetTextures;
  private nextId = 1;

  // Shared geometries & materials for crisp 60fps performance
  private roadGeo = new THREE.PlaneGeometry(9.6, SEGMENT_LENGTH);
  private sidewalkGeo = new THREE.BoxGeometry(5.5, 0.32, SEGMENT_LENGTH);
  private curbGeo = new THREE.BoxGeometry(0.28, 0.36, SEGMENT_LENGTH);
  private coinGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.1, 14);
  private coinMat: THREE.MeshStandardMaterial;
  private rampGeo: THREE.BufferGeometry;

  constructor(tex: StreetTextures) {
    this.tex = tex;
    this.coinGeo.rotateX(Math.PI / 2);
    this.coinMat = new THREE.MeshStandardMaterial({
      map: tex.coinFace,
      color: 0xfde047,
      emissive: 0xd97706,
      emissiveIntensity: 0.35,
      metalness: 0.45,
      roughness: 0.25,
    });

    // Wedge ramp geometry (local Z from +2.1 (front/player side, y=0) to -2.1 (back/bus side, y=BUS_ROOF_Y))
    const shape = new THREE.Shape();
    shape.moveTo(-2.1, 0);
    shape.lineTo(2.1, BUS_ROOF_Y);
    shape.lineTo(2.1, 0);
    shape.closePath();
    this.rampGeo = new THREE.ExtrudeGeometry(shape, {
      depth: 2.35,
      bevelEnabled: false,
    });
    // Rotate so ramp rises along -Z and centers X
    this.rampGeo.rotateY(Math.PI / 2);
    this.rampGeo.translate(-1.175, 0, 0);
  }

  public createRoadSegment(zCenter: number, sector: SectorId): RoadSegment {
    const theme = SECTORS[sector];
    const group = new THREE.Group();
    group.position.set(0, 0, zCenter);

    // Asphalt road
    const roadMat = new THREE.MeshStandardMaterial({
      map: this.tex.road,
      color: 0xffffff,
      roughness: 0.9,
    });
    const road = new THREE.Mesh(this.roadGeo, roadMat);
    road.rotation.x = -Math.PI / 2;
    road.receiveShadow = true;
    group.add(road);

    // Sidewalks & yellow/orange curbs
    const sideMat = new THREE.MeshStandardMaterial({
      color: sector === 'delhi' ? 0xd6b48c : 0x94a3b8,
      roughness: 0.88,
    });
    const curbMat = new THREE.MeshStandardMaterial({ color: theme.curbColor, roughness: 0.6 });

    for (const side of [-1, 1] as const) {
      const walk = new THREE.Mesh(this.sidewalkGeo, sideMat);
      walk.position.set(side * 7.55, 0.16, 0);
      walk.receiveShadow = true;
      const curb = new THREE.Mesh(this.curbGeo, curbMat);
      curb.position.set(side * 4.85, 0.18, 0);
      group.add(walk, curb);

      // 3 buildings / Indian shopfronts per side
      for (let i = 0; i < 3; i++) {
        const zOff = -SEGMENT_LENGTH / 2 + 5 + i * 10;
        const bHeight = 6.5 + ((Math.abs(Math.sin(zCenter + i * 7 + side)) * 7) % 6.5);
        const bColor =
          theme.buildingPalette[(Math.abs(Math.floor(zCenter + i * 3 + side)) + i) % theme.buildingPalette.length];
        const trimColor =
          theme.trimPalette[(Math.abs(Math.floor(zCenter + i * 5)) + (side > 0 ? 1 : 0)) % theme.trimPalette.length];

        const building = new THREE.Mesh(
          new THREE.BoxGeometry(5.2, bHeight, 9.2),
          new THREE.MeshStandardMaterial({
            color: bColor,
            map: sector === 'delhi' ? this.tex.brickWall : null,
            roughness: 0.85,
          }),
        );
        building.position.set(side * 8.1, bHeight / 2 + 0.3, zOff);
        group.add(building);

        // Colorful shop awning facing the street
        const awning = new THREE.Mesh(
          new THREE.BoxGeometry(1.3, 0.28, 8.2),
          new THREE.MeshStandardMaterial({
            map: this.tex.shopAwning,
            color: trimColor,
            roughness: 0.6,
          }),
        );
        awning.position.set(side * 5.05, 2.9, zOff);
        awning.rotation.z = side * 0.25;
        group.add(awning);

        // Glowing shop signboard
        const sign = new THREE.Mesh(
          new THREE.BoxGeometry(0.2, 0.72, 4.6),
          new THREE.MeshStandardMaterial({
            color: trimColor,
            emissive: trimColor,
            emissiveIntensity: sector === 'jaipur' ? 0.65 : 0.25,
            roughness: 0.35,
          }),
        );
        sign.position.set(side * 5.42, 3.85, zOff);
        group.add(sign);
      }

      // Streetlamp pole
      const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.1, 5.2, 6),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.4 }),
      );
      pole.position.set(side * 5.05, 2.7, 0);
      const lamp = new THREE.Mesh(
        new THREE.SphereGeometry(0.24, 8, 8),
        new THREE.MeshBasicMaterial({ color: sector === 'jaipur' ? 0x38bdf8 : 0xfef08a }),
      );
      lamp.position.set(side * 4.75, 5.25, 0);
      group.add(pole, lamp);
    }

    // Overhead festive marigold bunting / metro beam every segment
    const archGroup = new THREE.Group();
    const beamY = sector === 'jaipur' ? 8.4 : 7.4;
    const beam = new THREE.Mesh(
      new THREE.BoxGeometry(11.4, sector === 'jaipur' ? 0.75 : 0.22, sector === 'jaipur' ? 1.2 : 0.22),
      new THREE.MeshStandardMaterial({
        color: sector === 'jaipur' ? 0x475569 : theme.trimPalette[0],
        roughness: 0.6,
      }),
    );
    beam.position.y = beamY;
    archGroup.add(beam);

    // Colorful hanging flags / garlands
    for (let x = -4.2; x <= 4.2; x += 1.4) {
      const flag = new THREE.Mesh(
        new THREE.ConeGeometry(0.22, 0.55, 4),
        new THREE.MeshBasicMaterial({
          color: x % 2.8 === 0 ? 0xf97316 : 0xfacc15,
        }),
      );
      flag.rotation.x = Math.PI;
      flag.position.set(x, beamY - 0.38, 0);
      archGroup.add(flag);
    }
    group.add(archGroup);

    return { zCenter, group, sector };
  }

  public createObstacle(
    kind: ObstacleKind,
    lane: LaneIndex,
    zCenter: number,
    sector: SectorId,
  ): ObstacleEntity {
    const x = lane * LANE_WIDTH;
    const group = new THREE.Group();
    group.position.set(x, 0, zCenter);

    let length = 1.2;
    let width = 2.1;
    let minY = 0;
    let maxY = 1.15;
    let moveSpeed = 0;

    if (kind === 'low_barrier') {
      length = 0.7;
      width = 2.2;
      maxY = 1.12;
      const board = new THREE.Mesh(
        new THREE.BoxGeometry(2.2, 0.78, 0.24),
        new THREE.MeshStandardMaterial({ map: this.tex.barricade, roughness: 0.5 }),
      );
      board.position.y = 0.72;
      board.castShadow = true;
      const legMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.5 });
      const legL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.85, 0.6), legMat);
      legL.position.set(-0.9, 0.42, 0);
      const legR = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.85, 0.6), legMat);
      legR.position.set(0.9, 0.42, 0);
      group.add(board, legL, legR);
    } else if (kind === 'high_arch') {
      length = 0.75;
      width = 2.3;
      minY = 1.28;
      maxY = 3.1;
      const postMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.5 });
      const postL = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 3.0, 8), postMat);
      postL.position.set(-1.12, 1.5, 0);
      const postR = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 3.0, 8), postMat);
      postR.position.set(1.12, 1.5, 0);
      const sign = new THREE.Mesh(
        new THREE.BoxGeometry(2.35, 1.15, 0.26),
        new THREE.MeshStandardMaterial({ map: this.tex.signHigh, roughness: 0.45 }),
      );
      sign.position.y = 2.05;
      sign.castShadow = true;
      group.add(postL, postR, sign);
    } else if (kind === 'full_barrier') {
      length = 1.6;
      width = 2.25;
      maxY = 2.65;
      const crateMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.75 });
      const stripeMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.5 });
      const base = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.5, 1.5), crateMat);
      base.position.y = 1.25;
      base.castShadow = true;
      const band = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.35, 1.54), stripeMat);
      band.position.y = 1.65;
      group.add(base, band);
    } else if (kind === 'parked_bus' || kind === 'moving_bus') {
      length = 11.4;
      width = 2.38;
      maxY = BUS_ROOF_Y;
      moveSpeed = kind === 'moving_bus' ? 12.5 : 0;
      this.buildBusMesh(group, sector, kind === 'moving_bus');
    } else if (kind === 'bus_ramp') {
      length = 4.2;
      width = 2.35;
      maxY = BUS_ROOF_Y;
      const rampMesh = new THREE.Mesh(
        this.rampGeo,
        new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.55 }),
      );
      rampMesh.castShadow = true;
      rampMesh.receiveShadow = true;
      const railMat = new THREE.MeshStandardMaterial({ color: 0x1e293b });
      const railL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.14, 5.1), railMat);
      railL.position.set(-1.14, 1.65, 0);
      railL.rotation.x = Math.atan2(BUS_ROOF_Y, 4.2);
      const railR = railL.clone();
      railR.position.x = 1.14;
      group.add(rampMesh, railL, railR);
    } else if (kind === 'moving_auto') {
      length = 3.1;
      width = 1.85;
      maxY = 1.95;
      moveSpeed = 10.5;
      this.buildAutoRickshawMesh(group);
    }

    return {
      id: this.nextId++,
      kind,
      lane,
      zCenter,
      length,
      width,
      minY,
      maxY,
      moveSpeed,
      honked: false,
      nearMissed: false,
      mesh: group,
    };
  }

  private buildBusMesh(group: THREE.Group, sector: SectorId, isMoving: boolean): void {
    const sideTex =
      sector === 'delhi'
        ? this.tex.busSideGreen
        : sector === 'jaipur'
          ? this.tex.busSideBlue
          : this.tex.busSideRed;
    const theme = SECTORS[sector];
    const bodyMat = new THREE.MeshStandardMaterial({ color: theme.busColor, roughness: 0.5 });
    const sideMat = new THREE.MeshStandardMaterial({ map: sideTex, roughness: 0.45 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.6 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.2 });

    const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.36, 2.7, 11.2), [
      sideMat,
      sideMat,
      roofMat,
      bodyMat,
      bodyMat,
      bodyMat,
    ]);
    chassis.position.y = 1.68;
    chassis.castShadow = true;
    chassis.receiveShadow = true;
    group.add(chassis);

    // Front windshield facing +Z (toward oncoming player)
    const windshield = new THREE.Mesh(new THREE.BoxGeometry(2.05, 1.1, 0.12), glassMat);
    windshield.position.set(0, 2.1, 5.58);
    group.add(windshield);

    // Headlights (warm glow if moving)
    const lightMat = new THREE.MeshBasicMaterial({ color: isMoving ? 0xfef08a : 0x94a3b8 });
    const hlL = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.24, 0.12), lightMat);
    hlL.position.set(-0.78, 0.85, 5.6);
    const hlR = hlL.clone();
    hlR.position.x = 0.78;
    group.add(hlL, hlR);

    // Wheels
    const wheelGeo = new THREE.CylinderGeometry(0.45, 0.45, 0.26, 12);
    wheelGeo.rotateZ(Math.PI / 2);
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.85 });
    for (const wz of [-3.6, 3.6]) {
      for (const wx of [-1.14, 1.14]) {
        const w = new THREE.Mesh(wheelGeo, wheelMat);
        w.position.set(wx, 0.45, wz);
        group.add(w);
      }
    }
  }

  private buildAutoRickshawMesh(group: THREE.Group): void {
    const yellowMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.45 });
    const greenMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.55 });
    const canopyMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.8 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0xbae6fd, roughness: 0.2 });

    // Lower body
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.85, 2.85), greenMat);
    base.position.y = 0.65;
    base.castShadow = true;
    // Front yellow nose facing +Z
    const nose = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.88, 0.9), yellowMat);
    nose.position.set(0, 0.7, 1.08);
    // Windshield
    const shield = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.65, 0.1), glassMat);
    shield.position.set(0, 1.38, 1.25);
    shield.rotation.x = -0.18;
    // Black curved canvas top
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.82, 2.45), canopyMat);
    canopy.position.set(0, 1.48, -0.12);
    canopy.castShadow = true;

    // Bright single center headlight
    const lamp = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.14, 0.1, 10),
      new THREE.MeshBasicMaterial({ color: 0xfef9c3 }),
    );
    lamp.rotation.x = Math.PI / 2;
    lamp.position.set(0, 0.82, 1.54);

    // 3 Wheels
    const wheelGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.18, 10);
    wheelGeo.rotateZ(Math.PI / 2);
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x0f172a });
    const wf = new THREE.Mesh(wheelGeo, wheelMat);
    wf.position.set(0, 0.28, 1.25);
    const wbl = new THREE.Mesh(wheelGeo, wheelMat);
    wbl.position.set(-0.82, 0.28, -0.95);
    const wbr = wbl.clone();
    wbr.position.x = 0.82;

    group.add(base, nose, shield, canopy, lamp, wf, wbl, wbr);
  }

  public createCoin(lane: LaneIndex, y: number, z: number): CoinEntity {
    const x = lane * LANE_WIDTH;
    const mesh = new THREE.Mesh(this.coinGeo, this.coinMat);
    mesh.position.set(x, y, z);
    return {
      id: this.nextId++,
      lane,
      x,
      y,
      z,
      collected: false,
      magnetized: false,
      mesh,
    };
  }

  public createPickup(kind: PowerUpType | 'mystery', lane: LaneIndex, y: number, z: number): PickupEntity {
    const x = lane * LANE_WIDTH;
    const group = new THREE.Group();
    group.position.set(x, y, z);

    const colorMap: Record<PowerUpType | 'mystery', number> = {
      magnet: 0xef4444,
      jetpack: 0xf97316,
      shoes: 0x22c55e,
      multiplier: 0x38bdf8,
      mystery: 0xfacc15,
    };

    const core = new THREE.Mesh(
      kind === 'mystery'
        ? new THREE.BoxGeometry(0.85, 0.85, 0.85)
        : new THREE.OctahedronGeometry(0.55, 0),
      new THREE.MeshStandardMaterial({
        color: colorMap[kind],
        emissive: colorMap[kind],
        emissiveIntensity: 0.45,
        roughness: 0.25,
      }),
    );

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.72, 0.06, 8, 20),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 }),
    );
    group.add(core, ring);

    return {
      id: this.nextId++,
      kind,
      lane,
      y,
      z,
      collected: false,
      mesh: group,
    };
  }
}
