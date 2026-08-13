import * as THREE from 'three';
import { Input } from './input.js';
import { Player } from './player.js';
import { World } from './world.js';
import { Weapon } from './weapon.js';
import { EnemyManager } from './enemy.js';
import { UI } from './ui.js';

// ---------- 渲染器 / 场景 / 相机 ----------
const canvas = document.getElementById('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 200);
scene.add(camera);

// ---------- 子系统 ----------
const world = new World(scene);
const input = new Input();
const player = new Player(camera, world.colliders);
const weapon = new Weapon(camera, scene);
const enemyManager = new EnemyManager(scene, world.colliders, world.spawnPoints);
const ui = new UI();

// ---------- 状态 ----------
let score = 0;
let state = 'menu'; // menu | playing | gameover
let waveDelay = null;
const clock = new THREE.Clock();

// 菜单背景视角
camera.position.set(0, 12, 24);
camera.lookAt(0, 1, 0);

// ---------- 粒子（命中火花 / 死亡爆炸） ----------
const particles = [];
function spawnBurst(point, color, count, speed, life) {
  for (let i = 0; i < count; i++) {
    const geo = new THREE.BoxGeometry(0.07, 0.07, 0.07);
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color }));
    m.position.copy(point);
    const v = new THREE.Vector3(
      Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5
    ).normalize().multiplyScalar(speed * (0.4 + Math.random() * 0.8));
    v.y = Math.abs(v.y) * 0.7 + 0.6;
    m.userData = { vel: v, life: life * (0.6 + Math.random() * 0.6) };
    scene.add(m);
    particles.push(m);
  }
}

function updateParticles(dt) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.userData.life -= dt;
    if (p.userData.life <= 0) {
      scene.remove(p);
      p.geometry.dispose();
      p.material.dispose();
      particles.splice(i, 1);
      continue;
    }
    p.userData.vel.y -= 12 * dt;
    p.position.addScaledVector(p.userData.vel, dt);
    if (p.position.y < 0.04) { p.position.y = 0.04; p.userData.vel.y *= -0.4; }
    p.scale.setScalar(Math.max(0.25, p.userData.life * 2.5));
  }
}

function clearParticles() {
  for (const p of particles) {
    scene.remove(p);
    p.geometry.dispose();
    p.material.dispose();
  }
  particles.length = 0;
}

// ---------- 命中处理 ----------
function onHit(result) {
  if (result.type === 'enemy') {
    const e = result.enemy;
    if (!e.alive) return;
    const died = e.takeDamage(weapon.damage);
    spawnBurst(result.point, 0xffe08a, 5, 3, 0.3);
    ui.showHitMarker();
    if (died) {
      spawnBurst(e.position.clone().setY(1.2), e.color, 20, 5, 0.8);
      score += e.score;
    }
  } else {
    spawnBurst(result.point, 0x8899aa, 4, 2.5, 0.25);
  }
}

// ---------- 游戏流程 ----------
function requestPointerLock() {
  if (document.pointerLockElement !== canvas) canvas.requestPointerLock();
}

function startGame() {
  score = 0;
  waveDelay = null;

  player.position.set(0, 0, 0);
  player.velocity.set(0, 0, 0);
  player.yaw = 0;
  player.pitch = 0;
  player.health = player.maxHealth;
  player.alive = true;
  player.lastDamageTime = -100;
  camera.rotation.set(0, 0, 0, 'YXZ');
  camera.position.set(0, player.eyeHeight, 0);

  weapon.ammo = weapon.magSize;
  weapon.reloading = false;
  weapon.reloadTimer = 0;
  weapon.cooldown = 0;
  weapon.recoil = 0;

  for (const e of enemyManager.enemies) e.dispose();
  enemyManager.enemies = [];
  enemyManager.startWave(1);

  clearParticles();
  state = 'playing';
  ui.startPlaying();
  ui.announce('WAVE 1');
  requestPointerLock();
}

function gameOver() {
  state = 'gameover';
  ui.showGameOver(score, enemyManager.wave);
  if (document.pointerLockElement === canvas) document.exitPointerLock();
}

document.addEventListener('click', () => {
  if (state === 'menu' || state === 'gameover') startGame();
  else if (state === 'playing') requestPointerLock();
});

document.addEventListener('pointerlockchange', () => {
  if (state === 'playing') ui.showPaused(document.pointerLockElement !== canvas);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// ---------- 主循环 ----------
function loop() {
  requestAnimationFrame(loop);
  const dt = Math.min(clock.getDelta(), 0.05);
  ui.update(dt);
  updateParticles(dt);

  if (state === 'playing' && document.pointerLockElement === canvas) {
    player.update(dt, input);

    if (input.consumeReload()) weapon.startReload();

    weapon.targets = enemyManager.meshes();
    weapon.blockers = world.blockerMeshes;
    const moving = player.velocity.x !== 0 || player.velocity.z !== 0;
    weapon.update(dt, input.firing, moving, onHit);

    enemyManager.update(dt, player.position);

    // 敌人贴身伤害
    for (const e of enemyManager.enemies) {
      if (e.alive && e.position.distanceTo(player.position) < 1.05) {
        player.damage(e.dps * dt);
        ui.flashDamage(e.dps * dt);
      }
    }

    // 波次推进
    if (enemyManager.isWaveCleared()) {
      if (waveDelay === null) waveDelay = 2.0;
      waveDelay -= dt;
      if (waveDelay <= 0) {
        const next = enemyManager.wave + 1;
        enemyManager.startWave(next);
        ui.announce('WAVE ' + next);
        waveDelay = null;
      }
    }

    if (!player.alive) gameOver();
  }

  renderer.render(scene, camera);
}

ui.showMenu();
loop();
