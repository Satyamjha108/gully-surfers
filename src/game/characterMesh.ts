import * as THREE from 'three';
import type { BoardDef, CharacterDef } from '../types';

export interface RunnerPoseState {
  time: number;
  speed: number;
  isGrounded: boolean;
  isRolling: boolean;
  isJetpack: boolean;
  isHoverboard: boolean;
  isIdle: boolean;
  isCrashed: boolean;
  bankAngle: number;
  jumpVel: number;
}

export class RunnerRig {
  public readonly root = new THREE.Group();
  private bodyPivot = new THREE.Group();
  private torso = new THREE.Group();
  private head = new THREE.Group();
  private leftArm = new THREE.Group();
  private rightArm = new THREE.Group();
  private leftLeg = new THREE.Group();
  private rightLeg = new THREE.Group();

  private jetpackGroup = new THREE.Group();
  private flameL!: THREE.Mesh;
  private flameR!: THREE.Mesh;
  private magnetHalo!: THREE.Mesh;
  private boardGroup = new THREE.Group();
  private boardDeck!: THREE.Mesh;
  private boardGlow!: THREE.Mesh;

  private shoeGlowMeshes: THREE.Mesh[] = [];

  constructor(def: CharacterDef, boardDef: BoardDef) {
    this.buildCharacter(def);
    this.buildJetpack();
    this.buildMagnetHalo();
    this.buildBoard(boardDef);
  }

  public rebuildCharacter(def: CharacterDef): void {
    this.bodyPivot.clear();
    this.shoeGlowMeshes = [];
    this.buildCharacter(def);
    this.buildJetpack();
    this.buildMagnetHalo();
  }

  public setBoardStyle(boardDef: BoardDef): void {
    (this.boardDeck.material as THREE.MeshStandardMaterial).color.setHex(boardDef.primaryColor);
    (this.boardGlow.material as THREE.MeshBasicMaterial).color.setHex(boardDef.glowColor);
  }

  private buildCharacter(def: CharacterDef): void {
    this.root.add(this.bodyPivot);

    const skinMat = new THREE.MeshStandardMaterial({ color: def.skinColor, roughness: 0.6 });
    const shirtMat = new THREE.MeshStandardMaterial({ color: def.shirtColor, roughness: 0.55 });
    const pantsMat = new THREE.MeshStandardMaterial({ color: def.pantsColor, roughness: 0.65 });
    const accentMat = new THREE.MeshStandardMaterial({ color: def.accentColor, roughness: 0.4 });
    const shoeMat = new THREE.MeshStandardMaterial({ color: def.shoeColor, roughness: 0.45 });

    // Torso
    this.torso = new THREE.Group();
    this.torso.position.set(0, 1.05, 0);
    const chest = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.66, 0.34), shirtMat);
    chest.castShadow = true;
    this.torso.add(chest);

    // Backpack / Sling strap accent
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.14, 0.36), accentMat);
    strap.position.y = -0.18;
    this.torso.add(strap);

    // Head
    this.head = new THREE.Group();
    this.head.position.set(0, 0.52, 0);
    const skull = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 0.4), skinMat);
    skull.castShadow = true;
    this.head.add(skull);

    // Hair base
    const hair = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.16, 0.42),
      new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.8 }),
    );
    hair.position.y = 0.16;
    this.head.add(hair);

    // Headgear
    if (def.headgear === 'cap') {
      const crown = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.16, 0.44), accentMat);
      crown.position.y = 0.2;
      const brim = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.05, 0.24), accentMat);
      brim.position.set(0, 0.13, 0.22); // Facing backwards (+Z is camera side, -Z is forward)
      this.head.add(crown, brim);
    } else if (def.headgear === 'shades' || def.headgear === 'visor') {
      const visor = new THREE.Mesh(
        new THREE.BoxGeometry(0.42, 0.12, 0.12),
        new THREE.MeshStandardMaterial({
          color: def.headgear === 'visor' ? 0x38bdf8 : 0x0f172a,
          emissive: def.headgear === 'visor' ? 0x0284c7 : 0x000000,
          emissiveIntensity: 0.6,
          roughness: 0.2,
        }),
      );
      visor.position.set(0, 0.04, -0.18);
      this.head.add(visor);
    } else if (def.headgear === 'bandana') {
      const band = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.1, 0.44), accentMat);
      band.position.y = 0.12;
      this.head.add(band);
    }
    this.torso.add(this.head);

    // Arms
    this.leftArm = new THREE.Group();
    this.leftArm.position.set(-0.37, 0.24, 0);
    const lSleeve = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.34, 0.18), shirtMat);
    lSleeve.position.y = -0.14;
    const lHand = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.26, 0.15), skinMat);
    lHand.position.y = -0.4;
    this.leftArm.add(lSleeve, lHand);

    this.rightArm = new THREE.Group();
    this.rightArm.position.set(0.37, 0.24, 0);
    const rSleeve = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.34, 0.18), shirtMat);
    rSleeve.position.y = -0.14;
    const rHand = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.26, 0.15), skinMat);
    rHand.position.y = -0.4;
    this.rightArm.add(rSleeve, rHand);

    this.torso.add(this.leftArm, this.rightArm);
    this.bodyPivot.add(this.torso);

    // Legs
    const buildLeg = (xPos: number) => {
      const legGroup = new THREE.Group();
      legGroup.position.set(xPos, 0.72, 0);
      const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.52, 0.22), pantsMat);
      thigh.position.y = -0.26;
      thigh.castShadow = true;
      const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.34), shoeMat);
      shoe.position.set(0, -0.6, -0.05);
      shoe.castShadow = true;
      const springGlow = new THREE.Mesh(
        new THREE.BoxGeometry(0.26, 0.08, 0.36),
        new THREE.MeshBasicMaterial({ color: 0x22c55e }),
      );
      springGlow.position.set(0, -0.68, -0.05);
      springGlow.visible = false;
      this.shoeGlowMeshes.push(springGlow);
      legGroup.add(thigh, shoe, springGlow);
      return legGroup;
    };

    this.leftLeg = buildLeg(-0.15);
    this.rightLeg = buildLeg(0.15);
    this.bodyPivot.add(this.leftLeg, this.rightLeg);
  }

  private buildJetpack(): void {
    this.jetpackGroup = new THREE.Group();
    this.jetpackGroup.position.set(0, 0.04, 0.24);
    const tankMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.5, roughness: 0.3 });
    const stripeMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.4 });
    const tankL = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.52, 10), tankMat);
    tankL.position.x = -0.13;
    const tankR = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.52, 10), tankMat);
    tankR.position.x = 0.13;
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.18), stripeMat);

    const flameGeo = new THREE.ConeGeometry(0.11, 0.58, 8);
    flameGeo.rotateX(Math.PI);
    const flameMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });
    this.flameL = new THREE.Mesh(flameGeo, flameMat);
    this.flameL.position.set(-0.13, -0.48, 0);
    this.flameR = new THREE.Mesh(flameGeo, flameMat);
    this.flameR.position.set(0.13, -0.48, 0);

    this.jetpackGroup.add(tankL, tankR, band, this.flameL, this.flameR);
    this.jetpackGroup.visible = false;
    this.torso.add(this.jetpackGroup);
  }

  private buildMagnetHalo(): void {
    const geo = new THREE.TorusGeometry(0.65, 0.045, 8, 24);
    geo.rotateX(Math.PI / 2);
    this.magnetHalo = new THREE.Mesh(
      geo,
      new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.85 }),
    );
    this.magnetHalo.position.set(0, 1.1, 0);
    this.magnetHalo.visible = false;
    this.bodyPivot.add(this.magnetHalo);
  }

  private buildBoard(boardDef: BoardDef): void {
    this.boardGroup = new THREE.Group();
    this.boardGroup.position.set(0, 0.16, 0);
    this.boardDeck = new THREE.Mesh(
      new THREE.BoxGeometry(0.66, 0.1, 1.65),
      new THREE.MeshStandardMaterial({ color: boardDef.primaryColor, roughness: 0.35 }),
    );
    this.boardDeck.castShadow = true;
    this.boardGlow = new THREE.Mesh(
      new THREE.BoxGeometry(0.74, 0.05, 1.72),
      new THREE.MeshBasicMaterial({ color: boardDef.glowColor, transparent: true, opacity: 0.75 }),
    );
    this.boardGlow.position.y = -0.05;
    this.boardGroup.add(this.boardDeck, this.boardGlow);
    this.boardGroup.visible = false;
    this.root.add(this.boardGroup);
  }

  public setPowerVisuals(magnet: boolean, shoes: boolean, jetpack: boolean, hoverboard: boolean): void {
    this.magnetHalo.visible = magnet;
    this.jetpackGroup.visible = jetpack;
    this.boardGroup.visible = hoverboard;
    for (const s of this.shoeGlowMeshes) {
      s.visible = shoes;
    }
  }

  public update(p: RunnerPoseState): void {
    this.magnetHalo.rotation.z = p.time * 4;
    this.magnetHalo.scale.setScalar(1 + Math.sin(p.time * 8) * 0.07);

    if (p.isCrashed) {
      this.bodyPivot.rotation.set(-0.9, 0.3, 0.4);
      this.bodyPivot.position.y = 0.25;
      return;
    }

    if (p.isIdle) {
      const bob = Math.sin(p.time * 3) * 0.03;
      this.bodyPivot.position.set(0, bob, 0);
      this.bodyPivot.rotation.set(0, 0.28, 0);
      this.torso.position.y = 1.05;
      this.torso.rotation.set(0, 0, 0);
      this.leftLeg.rotation.set(0, 0, 0);
      this.rightLeg.rotation.set(0, 0, 0);
      this.leftArm.rotation.set(0.15, 0, 0.12);
      this.rightArm.rotation.set(-0.15, 0, -0.12);
      return;
    }

    this.bodyPivot.rotation.set(0, 0, -p.bankAngle * 0.35);

    if (p.isJetpack) {
      this.bodyPivot.position.y = Math.sin(p.time * 8) * 0.1;
      this.torso.rotation.set(-0.35, 0, 0);
      this.leftArm.rotation.set(-2.3, 0, 0.25);
      this.rightArm.rotation.set(-2.3, 0, -0.25);
      this.leftLeg.rotation.set(0.25, 0, 0);
      this.rightLeg.rotation.set(0.45, 0, 0);
      const flicker = 0.8 + Math.sin(p.time * 42) * 0.35;
      this.flameL.scale.set(1, flicker, 1);
      this.flameR.scale.set(1, flicker * 0.9, 1);
      return;
    }

    if (p.isRolling) {
      this.bodyPivot.position.y = -0.35;
      this.torso.rotation.set(-1.15, 0, 0);
      this.leftArm.rotation.set(-1.2, 0, 0.2);
      this.rightArm.rotation.set(-1.2, 0, -0.2);
      this.leftLeg.rotation.set(-1.2, 0, 0);
      this.rightLeg.rotation.set(-1.0, 0, 0);
      return;
    }

    if (p.isHoverboard) {
      const hoverBob = 0.22 + Math.sin(p.time * 9) * 0.05;
      this.bodyPivot.position.y = hoverBob;
      this.boardGroup.position.y = hoverBob - 0.05;
      this.boardGroup.rotation.z = -p.bankAngle * 0.45;
      this.torso.rotation.set(-0.12, 0.65, 0);
      this.leftArm.rotation.set(0.2, 0, 0.65);
      this.rightArm.rotation.set(-0.2, 0, -0.65);
      this.leftLeg.rotation.set(0.2, 0, 0.15);
      this.rightLeg.rotation.set(-0.2, 0, -0.15);
      return;
    }

    this.bodyPivot.position.y = 0;

    if (!p.isGrounded) {
      // Dynamic jump pose
      const pitch = THREE.MathUtils.clamp(p.jumpVel * 0.025, -0.3, 0.3);
      this.torso.rotation.set(pitch - 0.15, 0, 0);
      this.leftArm.rotation.set(-1.6, 0, 0.3);
      this.rightArm.rotation.set(-0.8, 0, -0.3);
      this.leftLeg.rotation.set(0.7, 0, 0);
      this.rightLeg.rotation.set(-0.55, 0, 0);
      return;
    }

    // Crisp Subway Surfers sprint cycle
    const freq = 0.58 * p.speed;
    const phase = p.time * freq;
    const stride = Math.sin(phase);
    const bounce = Math.abs(Math.cos(phase)) * 0.09;
    this.bodyPivot.position.y = bounce;
    this.torso.position.y = 1.05;
    this.torso.rotation.set(-0.18, stride * 0.08, 0);

    this.leftLeg.rotation.set(stride * 0.95, 0, 0);
    this.rightLeg.rotation.set(-stride * 0.95, 0, 0);
    this.leftArm.rotation.set(-stride * 0.85, 0, 0.14);
    this.rightArm.rotation.set(stride * 0.85, 0, -0.14);
  }
}

export class ChaserRig {
  public readonly root = new THREE.Group();
  private copBody = new THREE.Group();
  private copArmL!: THREE.Mesh;
  private copArmR!: THREE.Mesh;
  private copLegL!: THREE.Mesh;
  private copLegR!: THREE.Mesh;
  private dogGroup = new THREE.Group();
  private dogLegFL!: THREE.Mesh;
  private dogLegFR!: THREE.Mesh;
  private dogLegBL!: THREE.Mesh;
  private dogLegBR!: THREE.Mesh;

  constructor() {
    const khaki = new THREE.MeshStandardMaterial({ color: 0xc29b61, roughness: 0.7 });
    const darkBlue = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.5 });
    const skin = new THREE.MeshStandardMaterial({ color: 0xb97745, roughness: 0.65 });
    const lathiMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.6 });

    // Inspector Shinde (Hawaldar)
    this.copBody.position.set(-0.35, 0, 0);
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.72, 0.4), khaki);
    torso.position.y = 1.12;
    torso.castShadow = true;

    const belt = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.12, 0.42), darkBlue);
    belt.position.y = 0.85;

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.42), skin);
    head.position.y = 1.72;
    // Signature Hawaldar mustache
    const stache = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.07, 0.08),
      new THREE.MeshStandardMaterial({ color: 0x111827 }),
    );
    stache.position.set(0, 1.66, -0.21);

    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.22, 0.16, 12), darkBlue);
    cap.position.y = 1.98;
    const capBand = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.24, 0.06, 12),
      new THREE.MeshStandardMaterial({ color: 0xdc2626 }),
    );
    capBand.position.y = 1.92;

    this.copArmL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.55, 0.18), khaki);
    this.copArmL.position.set(-0.44, 1.12, 0);
    this.copArmR = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.55, 0.18), khaki);
    this.copArmR.position.set(0.44, 1.12, 0);
    const lathi = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.85, 8), lathiMat);
    lathi.rotation.x = Math.PI / 2.5;
    lathi.position.set(0, -0.24, -0.28);
    this.copArmR.add(lathi);

    this.copLegL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.68, 0.24), khaki);
    this.copLegL.position.set(-0.17, 0.36, 0);
    this.copLegR = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.68, 0.24), khaki);
    this.copLegR.position.set(0.17, 0.36, 0);

    this.copBody.add(
      torso,
      belt,
      head,
      stache,
      cap,
      capBand,
      this.copArmL,
      this.copArmR,
      this.copLegL,
      this.copLegR,
    );
    this.root.add(this.copBody);

    // Sheru (Desi Street Dog)
    this.dogGroup.position.set(0.68, 0, -0.2);
    const fur = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.75 });
    const snoutMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.7 });
    const dogBody = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.32, 0.68), fur);
    dogBody.position.y = 0.42;
    const dogHead = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.26, 0.28), fur);
    dogHead.position.set(0, 0.6, -0.36);
    const snout = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 0.16), snoutMat);
    snout.position.set(0, 0.56, -0.52);

    this.dogLegFL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.3, 0.1), fur);
    this.dogLegFL.position.set(-0.11, 0.16, -0.22);
    this.dogLegFR = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.3, 0.1), fur);
    this.dogLegFR.position.set(0.11, 0.16, -0.22);
    this.dogLegBL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.3, 0.1), fur);
    this.dogLegBL.position.set(-0.11, 0.16, 0.22);
    this.dogLegBR = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.3, 0.1), fur);
    this.dogLegBR.position.set(0.11, 0.16, 0.22);

    this.dogGroup.add(
      dogBody,
      dogHead,
      snout,
      this.dogLegFL,
      this.dogLegFR,
      this.dogLegBL,
      this.dogLegBR,
    );
    this.root.add(this.dogGroup);
  }

  public update(time: number, speed: number): void {
    const phase = time * 0.56 * speed;
    const s = Math.sin(phase);
    this.copBody.position.y = Math.abs(Math.cos(phase)) * 0.08;
    this.copLegL.rotation.x = s * 0.85;
    this.copLegR.rotation.x = -s * 0.85;
    this.copArmL.rotation.x = -s * 0.7;
    this.copArmR.rotation.x = s * 0.55 - 0.4;

    const dogPhase = time * 0.72 * speed;
    const ds = Math.sin(dogPhase);
    this.dogGroup.position.y = Math.abs(Math.cos(dogPhase)) * 0.09;
    this.dogLegFL.rotation.x = ds * 0.85;
    this.dogLegFR.rotation.x = ds * 0.85;
    this.dogLegBL.rotation.x = -ds * 0.85;
    this.dogLegBR.rotation.x = -ds * 0.85;
  }
}
