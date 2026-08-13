import * as THREE from 'three';

// 单个敌人：追踪玩家、躲避障碍、互相分离、受击/死亡。
class Enemy {
  constructor(scene, position, type, colliders) {
    this.scene = scene;
    this.position = position.clone();
    this.type = type;
    this.colliders = colliders;
    this.radius = 0.55;
    this.alive = true;

    if (type === 'runner') {
      this.health = 55;
      this.speed = 6.6;
      this.dps = 12;         // 接触伤害（每秒）
      this.color = 0xff4d5e;
      this.score = 25;
      this.scale = 0.85;
    } else {
      this.health = 100;
      this.speed = 3.0;
      this.dps = 18;
      this.color = 0x39c6ff;
      this.score = 15;
      this.scale = 1.0;
    }

    this.buildMesh();
  }

  buildMesh() {
    const group = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({
      color: this.color, roughness: 0.3, metalness: 0.5,
      emissive: this.color, emissiveIntensity: 0.18,
    });
    this.mat = mat;

    const body = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.0, 0.5), mat);
    body.position.y = 1.05; body.castShadow = true;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.44, 0.44), mat);
    head.position.y = 1.9; head.castShadow = true;

    const eyeMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const e1 = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 0.03), eyeMat);
    e1.position.set(-0.11, 1.95, -0.23);
    const e2 = e1.clone(); e2.position.x = 0.11;

    const legMat = new THREE.MeshStandardMaterial({ color: 0x15181d, roughness: 0.6 });
    const l1 = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.9, 0.18), legMat);
    l1.position.set(-0.2, 0.45, 0);
    const l2 = l1.clone(); l2.position.x = 0.2;

    group.add(body, head, e1, e2, l1, l2);
    group.scale.setScalar(this.scale);
    group.position.copy(this.position);
    group.traverse((o) => {
      if (o.isMesh) {
        o.userData.isTarget = true;
        o.userData.enemy = this;
      }
    });

    this.mesh = group;
    this.scene.add(group);
  }

  update(dt, playerPos, others) {
    if (!this.alive) return;

    const dir = new THREE.Vector3(
      playerPos.x - this.position.x, 0, playerPos.z - this.position.z
    );
    const dist = dir.length();
    dir.normalize();

    // 与其他敌人分离，避免叠在一起
    for (const o of others) {
      if (o === this || !o.alive) continue;
      const dx = this.position.x - o.position.x;
      const dz = this.position.z - o.position.z;
      const d = Math.sqrt(dx * dx + dz * dz);
      const min = this.radius + o.radius;
      if (d < min && d > 1e-5) {
        const push = (min - d) * 0.5;
        this.position.x += (dx / d) * push;
        this.position.z += (dz / d) * push;
      }
    }

    this.position.x += dir.x * this.speed * dt;
    this.resolveCollisions();
    this.position.z += dir.z * this.speed * dt;
    this.resolveCollisions();

    // 视觉：面向玩家 + 轻微上下浮动
    this.mesh.position.copy(this.position);
    this.mesh.position.y += Math.abs(Math.sin(performance.now() * 0.006)) * 0.12;
    this.mesh.rotation.y = Math.atan2(dir.x, dir.z);

    // 受击闪白衰减
    if (this.mat.emissiveIntensity > 0.18) {
      this.mat.emissiveIntensity = Math.max(0.18, this.mat.emissiveIntensity - dt * 8);
    }
  }

  resolveCollisions() {
    for (const c of this.colliders) {
      const cx = THREE.MathUtils.clamp(this.position.x, c.minX, c.maxX);
      const cz = THREE.MathUtils.clamp(this.position.z, c.minZ, c.maxZ);
      const dx = this.position.x - cx;
      const dz = this.position.z - cz;
      const d2 = dx * dx + dz * dz;
      if (d2 < this.radius * this.radius) {
        if (d2 < 1e-8) {
          const l = this.position.x - c.minX, r = c.maxX - this.position.x;
          const t = this.position.z - c.minZ, b = c.maxZ - this.position.z;
          const m = Math.min(l, r, t, b);
          if (m === l) this.position.x = c.minX - this.radius;
          else if (m === r) this.position.x = c.maxX + this.radius;
          else if (m === t) this.position.z = c.minZ - this.radius;
          else this.position.z = c.maxZ + this.radius;
        } else {
          const d = Math.sqrt(d2);
          this.position.x += (dx / d) * (this.radius - d);
          this.position.z += (dz / d) * (this.radius - d);
        }
      }
    }
  }

  // 返回是否死亡
  takeDamage(amount) {
    if (!this.alive) return false;
    this.health -= amount;
    this.mat.emissiveIntensity = 1.6; // 受击闪白
    if (this.health <= 0) {
      this.die();
      return true;
    }
    return false;
  }

  die() {
    this.alive = false;
    this.scene.remove(this.mesh);
  }

  dispose() {
    this.die();
  }
}

// 敌人管理器：波次生成、更新、清理。
export class EnemyManager {
  constructor(scene, colliders, spawnPoints) {
    this.scene = scene;
    this.colliders = colliders;
    this.spawnPoints = spawnPoints;
    this.enemies = [];
    this.wave = 0;
    this.toSpawn = 0;
    this.spawnTimer = 0;
  }

  startWave(wave) {
    this.wave = wave;
    this.toSpawn = 5 + wave * 3;
    this.spawnTimer = 0.5;
  }

  update(dt, playerPos) {
    this.spawnTimer -= dt;
    if (this.toSpawn > 0 && this.spawnTimer <= 0) {
      this.spawn(playerPos);
      this.toSpawn--;
      this.spawnTimer = Math.max(0.35, 1.15 - this.wave * 0.07);
    }

    for (const e of this.enemies) e.update(dt, playerPos, this.enemies);
    this.enemies = this.enemies.filter((e) => e.alive);
  }

  spawn(playerPos) {
    // 优先选离玩家远的出生点
    const far = this.spawnPoints.filter((p) => p.distanceTo(playerPos) > 14);
    const pool = far.length ? far : this.spawnPoints;
    const p = pool[Math.floor(Math.random() * pool.length)];
    const runnerChance = Math.min(0.4, 0.18 + this.wave * 0.03);
    const type = Math.random() < runnerChance ? 'runner' : 'walker';
    this.enemies.push(new Enemy(this.scene, p, type, this.colliders));
  }

  meshes() {
    return this.enemies.map((e) => e.mesh);
  }

  isWaveCleared() {
    return this.toSpawn === 0 && this.enemies.length === 0;
  }
}
