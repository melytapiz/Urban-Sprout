/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import type { QualityLevel } from '../types/game';

export type BurstKind = 'soil' | 'water' | 'fertilizer' | 'harvest' | 'coin';

interface ParticleSlot {
  mesh: THREE.Mesh;
  active: boolean;
  age: number;
  life: number;
  vx: number;
  vy: number;
  vz: number;
  gravity: number;
  baseScaleX: number;
  baseScaleY: number;
  baseScaleZ: number;
  spinSpeed: number;
}

const POOL_SIZE = 112;

const MAX_ACTIVE_BY_QUALITY: Record<QualityLevel, number> = {
  low: 28,
  medium: 64,
  high: 112,
};

const BURST_COUNT_BY_QUALITY: Record<QualityLevel, number> = {
  low: 5,
  medium: 12,
  high: 22,
};

export class ParticleBurstManager {
  private pool: ParticleSlot[] = [];
  private activeCount = 0;
  private sharedGeo: THREE.BoxGeometry;
  private materials: Record<BurstKind, THREE.MeshBasicMaterial>;
  private altMaterials: Partial<Record<BurstKind, THREE.MeshBasicMaterial>>;

  constructor(scene: THREE.Scene) {
    this.sharedGeo = new THREE.BoxGeometry(0.052, 0.052, 0.052);
    this.sharedGeo.userData.shared = true;
    this.materials = {
      soil: new THREE.MeshBasicMaterial({ color: 0x7c4d2e }),
      water: new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.88 }),
      fertilizer: new THREE.MeshBasicMaterial({ color: 0x34d399 }),
      harvest: new THREE.MeshBasicMaterial({ color: 0xfacc15 }),
      coin: new THREE.MeshBasicMaterial({ color: 0xfbbf24 }),
    };
    this.altMaterials = {
      soil: new THREE.MeshBasicMaterial({ color: 0x52311c }),
      water: new THREE.MeshBasicMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.92 }),
      fertilizer: new THREE.MeshBasicMaterial({ color: 0xa7f3d0 }),
      harvest: new THREE.MeshBasicMaterial({ color: 0x4ade80 }),
      coin: new THREE.MeshBasicMaterial({ color: 0xfef08a }),
    };
    (Object.values(this.materials) as THREE.Material[]).forEach((m) => {
      m.userData.shared = true;
    });
    (Object.values(this.altMaterials) as THREE.Material[]).forEach((m) => {
      if (m) m.userData.shared = true;
    });

    for (let i = 0; i < POOL_SIZE; i++) {
      const mesh = new THREE.Mesh(this.sharedGeo, this.materials.soil);
      mesh.visible = false;
      scene.add(mesh);
      this.pool.push({
        mesh,
        active: false,
        age: 0,
        life: 0.6,
        vx: 0,
        vy: 0,
        vz: 0,
        gravity: 9.0,
        baseScaleX: 1,
        baseScaleY: 1,
        baseScaleZ: 1,
        spinSpeed: 4,
      });
    }
  }

  emit(x: number, y: number, z: number, kind: BurstKind, quality: QualityLevel) {
    const maxActive = MAX_ACTIVE_BY_QUALITY[quality];
    if (this.activeCount >= maxActive) return;

    const count = BURST_COUNT_BY_QUALITY[quality];
    const primaryMat = this.materials[kind];
    const secondaryMat = this.altMaterials[kind] || primaryMat;
    let spawned = 0;

    for (let i = 0; i < this.pool.length && spawned < count && this.activeCount < maxActive; i++) {
      const p = this.pool[i];
      if (p.active) continue;

      p.active = true;
      this.activeCount++;
      p.age = 0;
      p.life =
        kind === 'water'
          ? 0.52 + Math.random() * 0.16
          : kind === 'fertilizer'
          ? 0.78 + Math.random() * 0.2
          : 0.58 + Math.random() * 0.2;
      p.mesh.material = spawned % 3 === 0 ? secondaryMat : primaryMat;
      p.mesh.visible = true;

      const angle = Math.random() * Math.PI * 2;
      const spread = 0.42 + Math.random() * 1.15;

      if (kind === 'water') {
        p.mesh.position.set(
          x + (Math.random() - 0.5) * 0.65,
          y + 0.45 + Math.random() * 0.12,
          z + (Math.random() - 0.5) * 0.65,
        );
        p.vx = Math.cos(angle) * spread * 0.42;
        p.vy = 0.55 + Math.random() * 0.85;
        p.vz = Math.sin(angle) * spread * 0.42;
        p.gravity = 7.8;
        p.baseScaleX = 0.65;
        p.baseScaleY = 1.85;
        p.baseScaleZ = 0.65;
        p.spinSpeed = 1.5;
      } else if (kind === 'fertilizer') {
        p.mesh.position.set(
          x + (Math.random() - 0.5) * 0.55,
          y + 0.18,
          z + (Math.random() - 0.5) * 0.55,
        );
        p.vx = Math.cos(angle) * spread * 0.45;
        p.vy = 1.1 + Math.random() * 1.1;
        p.vz = Math.sin(angle) * spread * 0.45;
        p.gravity = 0.7;
        p.baseScaleX = 0.85;
        p.baseScaleY = 0.85;
        p.baseScaleZ = 0.85;
        p.spinSpeed = 5.5;
      } else if (kind === 'coin') {
        p.mesh.position.set(
          x + (Math.random() - 0.5) * 0.45,
          y + 0.22,
          z + (Math.random() - 0.5) * 0.45,
        );
        p.vx = Math.cos(angle) * spread * 0.5;
        p.vy = 1.7 + Math.random() * 1.3;
        p.vz = Math.sin(angle) * spread * 0.5;
        p.gravity = 2.6;
        p.baseScaleX = 1.15;
        p.baseScaleY = 1.15;
        p.baseScaleZ = 0.35;
        p.spinSpeed = 7.5;
      } else if (kind === 'harvest') {
        p.mesh.position.set(
          x + (Math.random() - 0.5) * 0.55,
          y + 0.24,
          z + (Math.random() - 0.5) * 0.55,
        );
        p.vx = Math.cos(angle) * spread * 0.9;
        p.vy = 1.65 + Math.random() * 1.45;
        p.vz = Math.sin(angle) * spread * 0.9;
        p.gravity = 5.2;
        p.baseScaleX = 1.25;
        p.baseScaleY = 0.45;
        p.baseScaleZ = 0.95;
        p.spinSpeed = 6.5;
      } else {
        // soil clods
        p.mesh.position.set(
          x + (Math.random() - 0.5) * 0.55,
          y + 0.16,
          z + (Math.random() - 0.5) * 0.55,
        );
        p.vx = Math.cos(angle) * spread * 0.95;
        p.vy = 1.55 + Math.random() * 1.35;
        p.vz = Math.sin(angle) * spread * 0.95;
        p.gravity = 9.2;
        const clod = 0.7 + Math.random() * 0.7;
        p.baseScaleX = clod;
        p.baseScaleY = clod * 0.85;
        p.baseScaleZ = clod;
        p.spinSpeed = 5.0;
      }

      p.mesh.scale.set(p.baseScaleX, p.baseScaleY, p.baseScaleZ);
      spawned++;
    }
  }

  update(delta: number) {
    if (this.activeCount === 0) return;

    for (let i = 0; i < this.pool.length; i++) {
      const p = this.pool[i];
      if (!p.active) continue;

      p.age += delta;
      if (p.age >= p.life) {
        p.active = false;
        p.mesh.visible = false;
        this.activeCount = Math.max(0, this.activeCount - 1);
        continue;
      }

      p.vy -= p.gravity * delta;
      p.mesh.position.x += p.vx * delta;
      p.mesh.position.y += p.vy * delta;
      p.mesh.position.z += p.vz * delta;
      p.mesh.rotation.x += delta * p.spinSpeed;
      p.mesh.rotation.y += delta * (p.spinSpeed * 0.8);

      const remaining = Math.max(0.12, 1 - p.age / p.life);
      p.mesh.scale.set(
        p.baseScaleX * remaining,
        p.baseScaleY * remaining,
        p.baseScaleZ * remaining,
      );
    }
  }

  dispose() {
    this.activeCount = 0;
    this.pool = [];
    this.sharedGeo.dispose();
    (Object.keys(this.materials) as BurstKind[]).forEach((k) => {
      this.materials[k].dispose();
    });
    (Object.keys(this.altMaterials) as BurstKind[]).forEach((k) => {
      this.altMaterials[k]?.dispose();
    });
  }
}
