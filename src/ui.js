// UI：HUD 更新、命中提示、受伤红屏、菜单/暂停/结算与波次公告。
export class UI {
  constructor() {
    this.hud = document.getElementById('hud');
    this.healthFill = document.getElementById('health-fill');
    this.healthText = document.getElementById('health-text');
    this.ammo = document.getElementById('ammo');
    this.score = document.getElementById('score');
    this.wave = document.getElementById('wave');
    this.hitmarker = document.getElementById('hitmarker');
    this.damage = document.getElementById('damage');
    this.reloadTip = document.getElementById('reload-tip');

    this.menu = document.getElementById('menu');
    this.gameover = document.getElementById('gameover');
    this.paused = document.getElementById('paused');
    this.finalStats = document.getElementById('final-stats');
    this.announce = document.getElementById('announce');

    this.hitTimer = 0;
    this.damageOpacity = 0;
    this.announceTimer = 0;
  }

  update(dt) {
    if (this.hitTimer > 0) {
      this.hitTimer -= dt;
      if (this.hitTimer <= 0) this.hitmarker.style.opacity = 0;
    }
    if (this.damageOpacity > 0) {
      this.damageOpacity = Math.max(0, this.damageOpacity - dt * 2.5);
      this.damage.style.opacity = this.damageOpacity.toFixed(3);
    }
    if (this.announceTimer > 0) {
      this.announceTimer -= dt;
      this.announce.style.opacity = Math.min(1, this.announceTimer).toFixed(3);
    }
  }

  updateHUD(health, maxHealth, ammo, score, wave, reloading) {
    const pct = Math.max(0, (health / maxHealth) * 100);
    this.healthFill.style.width = pct + '%';
    this.healthFill.style.background =
      pct > 50 ? 'linear-gradient(90deg,#2ee6a0,#35e0c0)'
        : pct > 25 ? 'linear-gradient(90deg,#ffb347,#ffd166)'
          : 'linear-gradient(90deg,#ff4d5e,#ff7080)';
    this.healthText.textContent = Math.ceil(health);
    this.ammo.innerHTML = ammo + '<small> / ∞</small>';
    this.score.textContent = score;
    this.wave.textContent = 'WAVE ' + wave;
    this.reloadTip.classList.toggle('hidden', !reloading);
  }

  showHitMarker() {
    this.hitmarker.style.opacity = 1;
    this.hitTimer = 0.09;
  }

  flashDamage(amount) {
    this.damageOpacity = Math.min(1, 0.35 + amount / 40);
    this.damage.style.opacity = this.damageOpacity.toFixed(3);
  }

  showMenu() {
    this.hud.classList.add('hidden');
    this.menu.classList.remove('hidden');
    this.gameover.classList.add('hidden');
    this.paused.classList.add('hidden');
  }

  startPlaying() {
    this.hud.classList.remove('hidden');
    this.menu.classList.add('hidden');
    this.gameover.classList.add('hidden');
    this.paused.classList.add('hidden');
  }

  showGameOver(score, wave) {
    this.hud.classList.add('hidden');
    this.gameover.classList.remove('hidden');
    this.finalStats.innerHTML = '得分 <b>' + score + '</b> · 波次 <b>' + wave + '</b>';
  }

  showPaused(show) {
    this.paused.classList.toggle('hidden', !show);
  }

  announce(text) {
    this.announce.textContent = text;
    this.announce.style.opacity = 1;
    this.announceTimer = 1.6;
  }
}
