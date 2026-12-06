/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import type { CropType, PlotKind, ToolType } from '../types/game';

/**
 * Shared cached crop materials & geometries to prevent GPU memory leaks and GC churn
 * during frequent crop growth refreshes and React StrictMode remounts.
 */
const CROP_MATS = {
  sprout: new THREE.MeshStandardMaterial({ color: 0xa3e635, roughness: 0.45 }),
  seedHull: new THREE.MeshStandardMaterial({ color: 0x926239, roughness: 0.85 }),
  stem: new THREE.MeshStandardMaterial({ color: 0x2f7d3a, roughness: 0.72 }),
  stake: new THREE.MeshStandardMaterial({ color: 0x9a6b3e, roughness: 0.82 }),
  lettuceOuter: new THREE.MeshStandardMaterial({ color: 0x65a30d, roughness: 0.48 }),
  lettuceInner: new THREE.MeshStandardMaterial({ color: 0xbef264, roughness: 0.42 }),
  herbLeaf: new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.5 }),
  herbTip: new THREE.MeshStandardMaterial({ color: 0x4ade80, roughness: 0.45 }),
  herbBlossom: new THREE.MeshStandardMaterial({ color: 0xe9d5ff, roughness: 0.35 }),
  tomatoLeaf: new THREE.MeshStandardMaterial({ color: 0x2e8b47, roughness: 0.56 }),
  tomatoGreen: new THREE.MeshStandardMaterial({ color: 0x84cc16, roughness: 0.35 }),
  tomatoRipe: new THREE.MeshPhysicalMaterial({
    color: 0xef4444,
    roughness: 0.22,
    clearcoat: 0.55,
    clearcoatRoughness: 0.18,
  }),
  strawberryLeaf: new THREE.MeshStandardMaterial({ color: 0x1e7e3e, roughness: 0.54 }),
  strawberryRipe: new THREE.MeshPhysicalMaterial({
    color: 0xe11d48,
    roughness: 0.26,
    clearcoat: 0.45,
    clearcoatRoughness: 0.2,
  }),
  calyx: new THREE.MeshStandardMaterial({ color: 0x4d7c0f, roughness: 0.6 }),
  flowerWhite: new THREE.MeshStandardMaterial({ color: 0xfefce8, roughness: 0.38 }),
  flowerYellow: new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.38 }),
};

Object.values(CROP_MATS).forEach((mat) => {
  mat.userData.shared = true;
});

function sharedGeo<T extends THREE.BufferGeometry>(geo: T): T {
  geo.userData.shared = true;
  return geo;
}

const CROP_GEOS = {
  mound: sharedGeo(new THREE.SphereGeometry(0.068, 7, 5)),
  sproutStem: sharedGeo(new THREE.CylinderGeometry(0.01, 0.014, 1, 5)),
  cotyledon: sharedGeo(new THREE.SphereGeometry(1, 6, 5)),
  leafSphere: sharedGeo(new THREE.SphereGeometry(1, 7, 6)),
  lettuceHeart: sharedGeo(new THREE.SphereGeometry(0.11, 8, 7)),
  herbStalk: sharedGeo(new THREE.CylinderGeometry(0.014, 0.024, 1, 6)),
  herbCrown: sharedGeo(new THREE.DodecahedronGeometry(1, 0)),
  herbSpike: sharedGeo(new THREE.ConeGeometry(0.028, 0.1, 6)),
  flowerPetals5: sharedGeo(new THREE.CylinderGeometry(0.044, 0.038, 0.012, 5)),
  flowerCenter: sharedGeo(new THREE.SphereGeometry(0.018, 6, 6)),
  berryCone: sharedGeo(new THREE.ConeGeometry(0.052, 0.105, 8)),
  calyxCap5: sharedGeo(new THREE.CylinderGeometry(1, 0.36, 0.018, 5)),
  stake: sharedGeo(new THREE.CylinderGeometry(0.014, 0.016, 1, 6)),
  tomatoStem: sharedGeo(new THREE.CylinderGeometry(0.58, 1.0, 1, 7)),
  tomatoFlower: sharedGeo(new THREE.CylinderGeometry(0.038, 0.012, 0.016, 5)),
  tomatoFruit: sharedGeo(new THREE.SphereGeometry(0.07, 9, 8)),
};

/**
 * Builds a multi-part procedural 3D first-person hand + tool rig attached to the camera.
 */
export function buildFirstPersonToolRig(): {
  root: THREE.Group;
  tools: Record<ToolType, THREE.Group>;
  waterUpgradeBadge: THREE.Group;
  fertUpgradeRing: THREE.Group;
} {
  const root = new THREE.Group();
  root.position.set(0.36, -0.31, -0.58);

  // Gloved hand + forearm
  const handGroup = new THREE.Group();
  const sleeveMat = new THREE.MeshStandardMaterial({ color: 0x3b596e, roughness: 0.75 });
  const gloveMat = new THREE.MeshStandardMaterial({ color: 0xc29568, roughness: 0.7 });
  const cuffMat = new THREE.MeshStandardMaterial({ color: 0x8f6642, roughness: 0.8 });

  const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.052, 0.28, 12), sleeveMat);
  forearm.rotation.x = Math.PI / 2.4;
  forearm.rotation.z = 0.25;
  forearm.position.set(0.08, -0.1, 0.16);
  handGroup.add(forearm);

  const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.046, 0.04, 12), cuffMat);
  cuff.rotation.x = Math.PI / 2.4;
  cuff.rotation.z = 0.25;
  cuff.position.set(0.04, -0.04, 0.05);
  handGroup.add(cuff);

  const palm = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.055, 0.085), gloveMat);
  palm.position.set(0, 0, -0.01);
  handGroup.add(palm);

  const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.015, 0.035, 4, 8), gloveMat);
  thumb.position.set(-0.04, 0.025, -0.02);
  thumb.rotation.z = 0.6;
  handGroup.add(thumb);

  root.add(handGroup);

  // 1. Trowel (Paleta de jardín)
  const trowel = new THREE.Group();
  const handleMat = new THREE.MeshStandardMaterial({ color: 0x6b3e26, roughness: 0.65 });
  const ferruleMat = new THREE.MeshStandardMaterial({ color: 0xd4a373, metalness: 0.6, roughness: 0.3 });
  const bladeMat = new THREE.MeshStandardMaterial({ color: 0xd1d5db, metalness: 0.85, roughness: 0.22 });

  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.13, 10), handleMat);
  handle.rotation.x = Math.PI / 2.3;
  handle.position.set(-0.01, 0.02, -0.03);
  trowel.add(handle);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.01, 0.06, 8), ferruleMat);
  neck.rotation.x = Math.PI / 2.3;
  neck.position.set(-0.01, 0.045, -0.1);
  trowel.add(neck);

  const bladeShape = new THREE.Shape();
  bladeShape.moveTo(0, 0);
  bladeShape.lineTo(0.048, 0.04);
  bladeShape.lineTo(0, 0.16);
  bladeShape.lineTo(-0.048, 0.04);
  bladeShape.closePath();

  const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, {
    depth: 0.006,
    bevelEnabled: true,
    bevelThickness: 0.002,
    bevelSize: 0.002,
    bevelSegments: 2,
  });
  const blade = new THREE.Mesh(bladeGeo, bladeMat);
  blade.rotation.x = -Math.PI / 2.4;
  blade.position.set(-0.01, 0.048, -0.115);
  trowel.add(blade);
  root.add(trowel);

  // 2. Watering Can (Regadera)
  const watering_can = new THREE.Group();
  const canMat = new THREE.MeshStandardMaterial({ color: 0x0ea5e9, metalness: 0.35, roughness: 0.35 });
  const spoutMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.7, roughness: 0.25 });

  const canBody = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.09, 0.16, 14), canMat);
  canBody.position.set(-0.04, 0.01, -0.11);
  watering_can.add(canBody);

  const canTop = new THREE.Mesh(new THREE.RingGeometry(0.03, 0.075, 14), canMat);
  canTop.rotation.x = -Math.PI / 2;
  canTop.position.set(-0.04, 0.09, -0.11);
  watering_can.add(canTop);

  const canHandle = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.01, 8, 16, Math.PI), canMat);
  canHandle.rotation.y = Math.PI / 2;
  canHandle.position.set(-0.04, 0.07, -0.04);
  watering_can.add(canHandle);

  const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.022, 0.18, 10), canMat);
  spout.rotation.x = Math.PI / 3;
  spout.position.set(-0.04, 0.04, -0.22);
  watering_can.add(spout);

  const rose = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.014, 0.025, 12), spoutMat);
  rose.rotation.x = Math.PI / 3;
  rose.position.set(-0.04, 0.085, -0.3);
  watering_can.add(rose);

  // Visible XL / Pressurized brass collar & nozzle ring when watering upgrades are active
  const waterUpgradeBadge = new THREE.Group();
  const tankBand = new THREE.Mesh(
    new THREE.CylinderGeometry(0.088, 0.092, 0.028, 14),
    spoutMat,
  );
  tankBand.position.set(-0.04, 0.01, -0.11);
  waterUpgradeBadge.add(tankBand);
  const nozzleRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.028, 0.005, 8, 14),
    spoutMat,
  );
  nozzleRing.rotation.x = Math.PI / 3;
  nozzleRing.position.set(-0.04, 0.095, -0.315);
  waterUpgradeBadge.add(nozzleRing);
  waterUpgradeBadge.visible = false;
  watering_can.add(waterUpgradeBadge);

  watering_can.visible = false;
  root.add(watering_can);

  // 3. Seed Packet (Bolsa de Semillas)
  const seeds = new THREE.Group();
  const paperMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.75 });
  const labelMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.6 });
  const badgeMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.4 });

  const packet = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.145, 0.022), paperMat);
  packet.position.set(-0.02, 0.03, -0.07);
  packet.rotation.y = -0.25;
  packet.rotation.x = -0.15;
  seeds.add(packet);

  const band = new THREE.Mesh(new THREE.BoxGeometry(0.112, 0.045, 0.024), labelMat);
  band.position.set(-0.02, 0.055, -0.07);
  band.rotation.y = -0.25;
  band.rotation.x = -0.15;
  seeds.add(band);

  const emblem = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 10), badgeMat);
  emblem.scale.z = 0.4;
  emblem.position.set(-0.022, 0.01, -0.08);
  seeds.add(emblem);

  seeds.visible = false;
  root.add(seeds);

  // 4. Fertilizer Bottle (Botella de Fertilizante)
  const fertilizer = new THREE.Group();
  const bottleMat = new THREE.MeshStandardMaterial({ color: 0x10b981, roughness: 0.35, metalness: 0.1 });
  const capMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.4 });

  const bottleBody = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.052, 0.14, 12), bottleMat);
  bottleBody.position.set(-0.01, 0.02, -0.06);
  fertilizer.add(bottleBody);

  const bottleNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.042, 0.035, 12), bottleMat);
  bottleNeck.position.set(-0.01, 0.105, -0.06);
  fertilizer.add(bottleNeck);

  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.026, 12), capMat);
  cap.position.set(-0.01, 0.132, -0.06);
  fertilizer.add(cap);

  const bottleLabel = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.05, 0.065, 12), paperMat);
  bottleLabel.position.set(-0.01, 0.02, -0.06);
  fertilizer.add(bottleLabel);

  // Visible golden bio-fertilizer collar when upgraded
  const fertUpgradeRing = new THREE.Group();
  const goldNeckRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.026, 0.006, 8, 14),
    capMat,
  );
  goldNeckRing.rotation.x = Math.PI / 2;
  goldNeckRing.position.set(-0.01, 0.112, -0.06);
  fertUpgradeRing.add(goldNeckRing);
  const goldBaseBand = new THREE.Mesh(
    new THREE.CylinderGeometry(0.052, 0.054, 0.02, 12),
    capMat,
  );
  goldBaseBand.position.set(-0.01, -0.03, -0.06);
  fertUpgradeRing.add(goldBaseBand);
  fertUpgradeRing.visible = false;
  fertilizer.add(fertUpgradeRing);

  fertilizer.visible = false;
  root.add(fertilizer);

  return {
    root,
    tools: {
      trowel,
      watering_can,
      seeds,
      fertilizer,
    },
    waterUpgradeBadge,
    fertUpgradeRing,
  };
}

/**
 * Builds distinct multi-stage procedural 3D plants (sprout -> mid-growth -> mature w/ fruit)
 * reusing shared unit geometries (`CROP_GEOS`) & materials (`CROP_MATS`) to keep GPU memory steady.
 */
export function buildCropCluster(
  cropType: CropType,
  growth: number,
  isReady: boolean,
  kind: PlotKind = 'bed',
  plotSeed = 0,
): THREE.Group {
  const cluster = new THREE.Group();
  cluster.name = 'crop_plant';

  const t = Math.max(0.12, Math.min(1, growth / 100));
  const scaleMod = kind === 'hydroponic' ? 0.72 : 1.0;

  const offsets =
    kind === 'hydroponic'
      ? [
          { x: -0.08, y: 0.14, z: -1.75 },
          { x: -0.08, y: 0.14, z: -0.6 },
          { x: -0.08, y: 0.14, z: 0.6 },
          { x: -0.08, y: 0.14, z: 1.75 },
        ]
      : [
          { x: -0.52, y: 0.57, z: -0.85 },
          { x: 0.52, y: 0.57, z: -0.85 },
          { x: -0.52, y: 0.57, z: 0.0 },
          { x: 0.52, y: 0.57, z: 0.0 },
          { x: -0.52, y: 0.57, z: 0.85 },
          { x: 0.52, y: 0.57, z: 0.85 },
        ];

  offsets.forEach((pos, idx) => {
    const plant = new THREE.Group();
    plant.position.set(pos.x, pos.y, pos.z);
    plant.rotation.y = idx * 1.18 + plotSeed * 0.4;
    plant.scale.setScalar(scaleMod);

    // Gentle breeze amplitude: tiny sprouts stay nearly still, grown plants sway organically
    const swayAmp =
      t < 0.28
        ? 0.005
        : cropType === 'tomato'
        ? 0.044 * t
        : cropType === 'herb'
        ? 0.056 * t
        : cropType === 'strawberry'
        ? 0.036 * t
        : 0.028 * t;
    plant.userData.swayPhase = plotSeed * 1.7 + idx * 0.92;
    plant.userData.swayAmp = swayAmp;
    plant.userData.isGrown = t >= 0.28;

    // Phase 1: Seed / Cotyledon Sprout (< 28% growth)
    if (t < 0.28) {
      const mound = new THREE.Mesh(CROP_GEOS.mound, CROP_MATS.seedHull);
      mound.scale.set(1.22, 0.44, 1.22);
      mound.position.y = 0.01;
      plant.add(mound);

      const sproutH = cropType === 'tomato' ? 0.13 : cropType === 'herb' ? 0.105 : 0.085;
      const sproutStem = new THREE.Mesh(
        CROP_GEOS.sproutStem,
        cropType === 'tomato' ? CROP_MATS.stem : CROP_MATS.sprout,
      );
      sproutStem.scale.set(1, sproutH, 1);
      sproutStem.position.y = sproutH * 0.52;
      plant.add(sproutStem);

      const leafMat =
        cropType === 'strawberry'
          ? CROP_MATS.strawberryLeaf
          : cropType === 'herb'
          ? CROP_MATS.herbTip
          : CROP_MATS.sprout;
      const cotRadius = cropType === 'lettuce' ? 0.052 : 0.044;

      [-1, 1].forEach((dir) => {
        const cotyledon = new THREE.Mesh(CROP_GEOS.cotyledon, leafMat);
        cotyledon.scale.set(
          cotRadius * (cropType === 'tomato' ? 1.55 : 1.28),
          cotRadius * 0.28,
          cotRadius * (cropType === 'lettuce' ? 1.0 : 0.72),
        );
        cotyledon.position.set(dir * 0.044, sproutH + 0.008, 0);
        cotyledon.rotation.z = -dir * (cropType === 'strawberry' ? 0.2 : 0.35);
        plant.add(cotyledon);
      });

      cluster.add(plant);
      return;
    }

    if (cropType === 'lettuce') {
      // Crisp layered butterhead/romaine lettuce rosette
      const layers = t < 0.55 ? 6 : 11;
      const rLeaf = 0.165 * t;
      for (let i = 0; i < layers; i++) {
        const ring = i < 5 ? 0 : i < 9 ? 1 : 2;
        const ringCount = ring === 0 ? 5 : ring === 1 ? 4 : 2;
        const ringIdx = ring === 0 ? i : ring === 1 ? i - 5 : i - 9;
        const angle = (ringIdx / ringCount) * Math.PI * 2 + ring * 0.65;
        const mat = ring === 0 ? CROP_MATS.lettuceOuter : CROP_MATS.lettuceInner;
        const leaf = new THREE.Mesh(CROP_GEOS.leafSphere, mat);
        leaf.scale.set(
          rLeaf * (1.32 - ring * 0.16),
          rLeaf * (0.44 + ring * 0.12),
          rLeaf * 0.96,
        );
        const radius = (0.145 - ring * 0.052) * t;
        leaf.position.set(
          Math.cos(angle) * radius,
          0.075 * t + ring * 0.058 * t,
          Math.sin(angle) * radius,
        );
        leaf.rotation.y = angle;
        leaf.rotation.z = 0.32 - ring * 0.16;
        leaf.castShadow = true;
        plant.add(leaf);
      }

      if (isReady) {
        const heart = new THREE.Mesh(CROP_GEOS.lettuceHeart, CROP_MATS.lettuceInner);
        heart.scale.set(1, 0.85, 1);
        heart.position.y = 0.19;
        heart.castShadow = true;
        plant.add(heart);
      }
    } else if (cropType === 'herb') {
      // Multi-stalk aromatic basil/mint bush with opposite leaves & flower spikes
      const stalks = t < 0.55 ? 3 : 6;
      const rLeaf = 0.075 * t;
      const rCrown = 0.088 * t;
      for (let i = 0; i < stalks; i++) {
        const angle = (i / stalks) * Math.PI * 2 + 0.25;
        const h = (0.34 + (i % 2) * 0.12) * t;
        const lean = 0.22;
        const tipX = Math.cos(angle) * (0.065 + h * 0.2) * t;
        const tipZ = Math.sin(angle) * (0.065 + h * 0.2) * t;

        const stalk = new THREE.Mesh(CROP_GEOS.herbStalk, CROP_MATS.stem);
        stalk.scale.set(1, h, 1);
        stalk.position.set(tipX * 0.5, h * 0.5, tipZ * 0.5);
        stalk.rotation.y = -angle;
        stalk.rotation.z = -lean;
        stalk.castShadow = true;
        plant.add(stalk);

        // Opposite leaf pairs along each stalk
        for (let lv = 0; lv < 2; lv++) {
          const frac = 0.5 + lv * 0.35;
          [-1, 1].forEach((side) => {
            const leaf = new THREE.Mesh(
              CROP_GEOS.leafSphere,
              lv === 1 ? CROP_MATS.herbTip : CROP_MATS.herbLeaf,
            );
            leaf.scale.set(rLeaf * 1.35, rLeaf * 0.28, rLeaf * 0.85);
            leaf.position.set(
              tipX * frac + Math.cos(angle + side * 1.4) * 0.045 * t,
              h * frac,
              tipZ * frac + Math.sin(angle + side * 1.4) * 0.045 * t,
            );
            leaf.rotation.y = angle + side * 1.2;
            leaf.castShadow = true;
            plant.add(leaf);
          });
        }

        const crown = new THREE.Mesh(CROP_GEOS.herbCrown, CROP_MATS.herbTip);
        crown.scale.setScalar(rCrown);
        crown.position.set(tipX, h, tipZ);
        crown.castShadow = true;
        plant.add(crown);

        if (isReady && i % 2 === 0) {
          const spike = new THREE.Mesh(CROP_GEOS.herbSpike, CROP_MATS.herbBlossom);
          spike.position.set(tipX, h + 0.11, tipZ);
          plant.add(spike);
        }
      }
    } else if (cropType === 'strawberry') {
      // Mounding trifoliate runner bush with white 5-petal flowers -> hanging ruby strawberries
      const leafCount = t < 0.5 ? 5 : 8;
      const rLeaf = 0.118 * t;
      for (let i = 0; i < leafCount; i++) {
        const angle = (i / leafCount) * Math.PI * 2;
        const leaf = new THREE.Mesh(CROP_GEOS.leafSphere, CROP_MATS.strawberryLeaf);
        leaf.scale.set(rLeaf * 1.25, rLeaf * 0.32, rLeaf * 0.95);
        leaf.position.set(Math.cos(angle) * 0.15 * t, 0.125 * t, Math.sin(angle) * 0.15 * t);
        leaf.rotation.y = angle;
        leaf.rotation.z = 0.18;
        leaf.castShadow = true;
        plant.add(leaf);
      }

      // White strawberry blossoms in mid-growth
      if (t >= 0.38 && !isReady) {
        for (let fl = 0; fl < 3; fl++) {
          const a = fl * 2.09 + 0.3;
          const fx = Math.cos(a) * 0.145 * t;
          const fy = 0.185 * t;
          const fz = Math.sin(a) * 0.145 * t;
          const petals = new THREE.Mesh(CROP_GEOS.flowerPetals5, CROP_MATS.flowerWhite);
          petals.position.set(fx, fy, fz);
          plant.add(petals);
          const center = new THREE.Mesh(CROP_GEOS.flowerCenter, CROP_MATS.flowerYellow);
          center.position.set(fx, fy + 0.008, fz);
          plant.add(center);
        }
      }

      // Glossy ruby strawberries with green leafy calyx cap
      if (t >= 0.62 || isReady) {
        const berryScale = isReady ? 1.05 : 0.62;
        for (let b = 0; b < 4; b++) {
          const a = b * 1.57 + 0.42;
          const bx = Math.cos(a) * 0.18;
          const by = 0.095;
          const bz = Math.sin(a) * 0.18;

          const berry = new THREE.Mesh(
            CROP_GEOS.berryCone,
            isReady ? CROP_MATS.strawberryRipe : CROP_MATS.tomatoGreen,
          );
          berry.scale.setScalar(berryScale);
          berry.rotation.x = Math.PI;
          berry.position.set(bx, by, bz);
          berry.castShadow = true;
          plant.add(berry);

          const cap = new THREE.Mesh(CROP_GEOS.calyxCap5, CROP_MATS.calyx);
          cap.scale.set(0.042 * berryScale, 1, 0.042 * berryScale);
          cap.position.set(bx, by + 0.052 * berryScale, bz);
          plant.add(cap);
        }
      }
    } else {
      // Tomato plant: wooden garden stake + climbing vine + yellow flowers -> glossy heirloom tomatoes
      const h = 0.78 * t;

      if (kind === 'bed' && t >= 0.35) {
        const stakeH = Math.max(0.45, h + 0.12);
        const stake = new THREE.Mesh(CROP_GEOS.stake, CROP_MATS.stake);
        stake.scale.set(1, stakeH, 1);
        stake.position.set(-0.04, stakeH / 2, -0.03);
        stake.castShadow = true;
        plant.add(stake);
      }

      const stem = new THREE.Mesh(CROP_GEOS.tomatoStem, CROP_MATS.stem);
      stem.scale.set(0.038 * t, h, 0.038 * t);
      stem.position.y = h / 2;
      stem.castShadow = true;
      plant.add(stem);

      const leafCount = t < 0.5 ? 4 : 7;
      const rLeaf = 0.135 * t;
      for (let i = 0; i < leafCount; i++) {
        const angle = (i / leafCount) * Math.PI * 2 + 0.4;
        const leaf = new THREE.Mesh(CROP_GEOS.leafSphere, CROP_MATS.tomatoLeaf);
        leaf.scale.set(rLeaf * 1.32, rLeaf * 0.32, rLeaf * 0.84);
        leaf.position.set(
          Math.cos(angle) * 0.155 * t,
          0.16 * t + (i / leafCount) * 0.48 * t,
          Math.sin(angle) * 0.155 * t,
        );
        leaf.rotation.y = angle;
        leaf.rotation.z = 0.15;
        leaf.castShadow = true;
        plant.add(leaf);
      }

      // Yellow star-shaped blossoms in mid-growth
      if (t >= 0.4 && !isReady) {
        for (let fl = 0; fl < 3; fl++) {
          const a = fl * 2.15;
          const flower = new THREE.Mesh(CROP_GEOS.tomatoFlower, CROP_MATS.flowerYellow);
          flower.position.set(
            Math.cos(a) * 0.155 * t,
            0.36 * t + fl * 0.09 * t,
            Math.sin(a) * 0.155 * t,
          );
          plant.add(flower);
        }
      }

      // Glossy red tomatoes with green star calyx caps
      if (t > 0.62 || isReady) {
        const fruitScale = isReady ? 1.0 : 0.62;
        for (let f = 0; f < 4; f++) {
          const angle = f * 1.57 + 0.55;
          const fx = Math.cos(angle) * 0.17;
          const fy = 0.25 + (f % 3) * 0.13;
          const fz = Math.sin(angle) * 0.17;

          const fruit = new THREE.Mesh(
            CROP_GEOS.tomatoFruit,
            isReady ? CROP_MATS.tomatoRipe : CROP_MATS.tomatoGreen,
          );
          fruit.scale.set(fruitScale, 0.9 * fruitScale, fruitScale);
          fruit.position.set(fx, fy, fz);
          fruit.castShadow = true;
          plant.add(fruit);

          const calyx = new THREE.Mesh(CROP_GEOS.calyxCap5, CROP_MATS.calyx);
          calyx.scale.set(0.034 * fruitScale, 0.9, 0.034 * fruitScale);
          calyx.position.set(fx, fy + 0.062 * fruitScale, fz);
          plant.add(calyx);
        }
      }
    }

    cluster.add(plant);
  });

  return cluster;
}

/**
 * Builds the water refill tank station (composite 6 parts with brushed metal bands).
 */
export function buildWaterTankStation(metalTex?: THREE.Texture): THREE.Group {
  const group = new THREE.Group();
  const baseMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    map: metalTex || null,
    metalness: 0.72,
    roughness: 0.34,
  });
  const tankMat = new THREE.MeshStandardMaterial({ color: 0x0369a1, roughness: 0.28, metalness: 0.45 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.85, roughness: 0.22 });
  const waterGlowMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.45,
  });

  const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.72, 0.24, 16), baseMat);
  stand.position.y = 0.12;
  stand.castShadow = true;
  stand.receiveShadow = true;
  group.add(stand);

  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 1.55, 18), tankMat);
  body.position.y = 1.0;
  body.castShadow = true;
  group.add(body);

  // Two brushed steel reinforcement hoops around the tank
  [0.52, 1.48].forEach((hy) => {
    const hoop = new THREE.Mesh(new THREE.CylinderGeometry(0.618, 0.618, 0.07, 18), baseMat);
    hoop.position.y = hy;
    group.add(hoop);
  });

  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.6, 0.16, 18), baseMat);
  cap.position.y = 1.85;
  group.add(cap);

  const gauge = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.0, 0.08), waterGlowMat);
  gauge.position.set(0.58, 1.0, 0);
  group.add(gauge);

  const faucet = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.35, 10), brassMat);
  faucet.rotation.z = Math.PI / 2;
  faucet.position.set(0.72, 0.72, 0);
  group.add(faucet);

  return group;
}

/**
 * Builds the sales counter with wooden crate and cash register.
 */
export function buildSalesCounter(woodMat: THREE.Material): THREE.Group {
  const group = new THREE.Group();
  const regBodyMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.68, roughness: 0.28 });
  const screenMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x15803d, emissiveIntensity: 0.6 });
  const crateMat = new THREE.MeshStandardMaterial({ color: 0xa16207, roughness: 0.85 });

  const counterBody = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.98, 1.05), woodMat);
  counterBody.position.y = 0.49;
  counterBody.castShadow = true;
  counterBody.receiveShadow = true;
  group.add(counterBody);

  const counterTop = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.08, 1.18), woodMat);
  counterTop.position.y = 1.02;
  counterTop.castShadow = true;
  counterTop.receiveShadow = true;
  group.add(counterTop);

  // Cash register
  const regBase = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.22, 0.48), regBodyMat);
  regBase.position.set(0.45, 1.17, 0);
  regBase.castShadow = true;
  group.add(regBase);

  const regScreen = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.24, 0.06), screenMat);
  regScreen.position.set(0.45, 1.4, -0.1);
  group.add(regScreen);

  // Harvest display crate
  const crate = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.25, 0.58), crateMat);
  crate.position.set(-0.52, 1.18, 0.05);
  crate.castShadow = true;
  group.add(crate);

  return group;
}

/**
 * Builds a single functional horizontal hydroponic pipe tier with metallic clamps,
 * procedural PVC pipe texture, 4 plant cups & status ring.
 */
export function buildHydroponicPipeTier(
  unlocked: boolean,
  pipeTex?: THREE.Texture,
  metalTex?: THREE.Texture,
): {
  group: THREE.Group;
  pipeMesh: THREE.Mesh;
  statusRing: THREE.Mesh;
} {
  const group = new THREE.Group();

  const pipeMat = new THREE.MeshStandardMaterial({
    color: unlocked ? 0xf8fafc : 0x64748b,
    map: pipeTex || null,
    metalness: 0.22,
    roughness: 0.28,
  });
  const capMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    map: metalTex || null,
    roughness: 0.34,
    metalness: 0.72,
  });
  const cupMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.65 });
  const ringMat = new THREE.MeshStandardMaterial({
    color: unlocked ? 0xf59e0b : 0x475569,
    emissive: unlocked ? 0xd97706 : 0x000000,
    emissiveIntensity: unlocked ? 0.55 : 0,
  });

  const pipeMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 4.9, 16), pipeMat);
  pipeMesh.rotation.x = Math.PI / 2;
  pipeMesh.castShadow = true;
  pipeMesh.receiveShadow = true;
  group.add(pipeMesh);

  // Metallic endcaps + middle mounting clamps
  [-2.48, -1.2, 1.2, 2.48].forEach((cz, idx) => {
    const isEnd = idx === 0 || idx === 3;
    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(isEnd ? 0.195 : 0.182, isEnd ? 0.195 : 0.182, isEnd ? 0.08 : 0.055, 16),
      capMat,
    );
    cap.rotation.x = Math.PI / 2;
    cap.position.z = cz;
    group.add(cap);
  });

  // Status indicator ring facing the player
  const statusRing = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.026, 8, 16), ringMat);
  statusRing.position.set(-0.18, 0, 2.38);
  statusRing.rotation.y = Math.PI / 2;
  group.add(statusRing);

  // 4 net-cups along top of pipe
  [-1.75, -0.6, 0.6, 1.75].forEach((cz) => {
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.08, 0.12, 10), cupMat);
    cup.position.set(-0.08, 0.14, cz);
    group.add(cup);
  });

  return { group, pipeMesh, statusRing };
}

/**
 * Builds the Harvest Packing & Sorting Table station.
 */
export function buildPackingTable(woodMat: THREE.Material): {
  group: THREE.Group;
  goldenCrateBand: THREE.Mesh;
} {
  const group = new THREE.Group();
  const basketMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.85 });
  const clothMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.85 });
  const paperMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.75 });
  const goldTrimMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    metalness: 0.75,
    roughness: 0.25,
    emissive: 0xd97706,
    emissiveIntensity: 0.25,
  });

  // Legs
  [-0.55, 0.55].forEach((lx) => {
    [-0.75, 0.75].forEach((lz) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.92, 0.1), woodMat);
      leg.position.set(lx, 0.46, lz);
      leg.castShadow = true;
      group.add(leg);
    });
  });

  const tableTop = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.08, 1.75), woodMat);
  tableTop.position.y = 0.95;
  tableTop.castShadow = true;
  tableTop.receiveShadow = true;
  group.add(tableTop);

  // Green runner cloth
  const cloth = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.02, 1.6), clothMat);
  cloth.position.set(0, 1.0, 0);
  group.add(cloth);

  // Wooden packing crate
  const crate = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.24, 0.55), basketMat);
  crate.position.set(-0.1, 1.12, -0.35);
  crate.castShadow = true;
  group.add(crate);

  const goldenCrateBand = new THREE.Mesh(new THREE.BoxGeometry(0.67, 0.05, 0.57), goldTrimMat);
  goldenCrateBand.position.set(-0.1, 1.15, -0.35);
  goldenCrateBand.visible = false;
  group.add(goldenCrateBand);

  // Order clipboard / paper sheets
  const clipboard = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.03, 0.44), paperMat);
  clipboard.position.set(0.15, 1.02, 0.42);
  clipboard.rotation.y = -0.25;
  group.add(clipboard);

  return { group, goldenCrateBand };
}
