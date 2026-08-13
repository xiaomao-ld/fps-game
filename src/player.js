import * as THREE from 'three';

// 玩家：第一人称视角、WASD 移动、跳跃/重力、与障碍物的圆形-AABB 碰撞。
export class Player {
  constructor(camera, colliders) {
    this.camera = camera;
    this.colliders = colliders;

    this.position = new THREE.Vector3(0, 0, 0); // 脚底位置
    this.velocity = new THREE.Vector3();
    this.radius = 0.4;
    this.eyeHeight = 1.7;

    this.yaw = 0;
    this.pitch = 0;

    this.health = 100;
    this.maxHealth = 100;
    this.alive = true;
    this.onGround = false;

    this.speed = 6;          // 走路速度
    this.sprintSpeed = 9.5;  // 冲刺速度
    this.jumpSpeed = 7;
    this.gravity = 26;
    this.mouseSensitivity = 0.0022;

    // 生命回复：一段时间未受伤后缓慢回血
    this.lastDamageTime = -100;
    this.regenDelay = 4;
    this.regenRate = 12;
    this.elapsed = 0;
  }

  update(dt, input) {
    if (!this.alive) return;

    // —— 视角 ——
    const md = input.consumeMouse();
    this.yaw -= md.x * this.mouseSensitivity;
    this.pitch -= md.y * this.mouseSensitivity;
    const lim = Math.PI / 2 - 0.02;
    this.pitch = Math.max(-lim, Math.min(lim, this.pitch));
    this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');

    // —— 移动 ——
    const a = input.axis();
    const speed = a.sprint ? this.sprintSpeed : this.speed;
    const dir = new THREE.Vector3(a.x, 0, a.z).normalize();
    const forward = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    const wish = new THREE.Vector3()
      .addScaledVector(right, dir.x * speed)
      .addScaledVector(forward, dir.z * speed);
    this.velocity.x = wish.x;
    this.velocity.z = wish.z;

    // —— 跳跃 / 重力 ——
    if (input.consumeJump() && this.onGround) {
      this.velocity.y = this.jumpSpeed;
      this.onGround = false;
    }
    this.velocity.y -= this.gravity * dt;

    // —— 积分与碰撞 ——
    this.position.x += this.velocity.x * dt;
    this.resolveCollisions();
    this.position.z += this.velocity.z * dt;
    this.resolveCollisions();
    this.position.y += this.velocity.y * dt;
    if (this.position.y <= 0) {
      this.position.y = 0;
      this.velocity.y = 0;
      this.onGround = true;
    }

    this.camera.position.set(
      this.position.x,
      this.position.y + this.eyeHeight,
      this.position.z
    );

    // —— 生命回复 ——
    this.elapsed += dt;
    if (this.elapsed - this.lastDamageTime > this.regenDelay && this.health < this.maxHealth) {
      this.health = Math.min(this.maxHealth, this.health + this.regenRate * dt);
    }
  }

  // 圆形（XZ 平面）与矩形障碍的碰撞：把玩家推出最近的障碍物。
  resolveCollisions() {
    for (const c of this.colliders) {
      const cx = THREE.MathUtils.clamp(this.position.x, c.minX, c.maxX);
      const cz = THREE.MathUtils.clamp(this.position.z, c.minZ, c.maxZ);
      const dx = this.position.x - cx;
      const dz = this.position.z - cz;
      const d2 = dx * dx + dz * dz;
      if (d2 < this.radius * this.radius) {
        if (d2 < 1e-8) {
          // 圆心在矩形内部：沿最小穿透轴推出
          const l = this.position.x - c.minX, r = c.maxX - this.position.x;
          const t = this.position.z - c.minZ, b = c.maxZ - this.position.z;
          const m = Math.min(l, r, t, b);
          if (m === l) this.position.x = c.minX - this.radius;
          else if (m === r) this.position.x = c.maxX + this.radius;
          else if (m === t) this.position.z = c.minZ - this.radius;
          else this.position.z = c.maxZ + this.radius;
        } else {
          const d = Math.sqrt(d2);
          const nx = dx / d, nz = dz / d;
          const push = this.radius - d;
          this.position.x += nx * push;
          this.position.z += nz * push;
        }
      }
    }
  }

  damage(amount) {
    if (!this.alive) return;
    this.health -= amount;
    this.lastDamageTime = this.elapsed;
    if (this.health <= 0) {
      this.health = 0;
      this.alive = false;
    }
  }

  eyePos() {
    return new THREE.Vector3(
      this.position.x,
      this.position.y + this.eyeHeight,
      this.position.z
    );
  }
}
