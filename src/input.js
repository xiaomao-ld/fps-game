// 输入状态：键盘 + 鼠标（指针锁定视角）。
// 所有事件监听集中在这里，游戏循环通过 consume* 方法消费一次性事件。
export class Input {
  constructor() {
    this.keys = new Set();
    this.mouseDelta = { x: 0, y: 0 };
    this.firing = false;        // 鼠标左键是否按住
    this.reloadPressed = false; // 一次性：按下 R
    this.jumpPressed = false;   // 一次性：按下空格

    window.addEventListener('keydown', (e) => {
      if (e.code === 'Space' || e.code === 'Tab') e.preventDefault();
      this.keys.add(e.code);
      if (e.code === 'KeyR') this.reloadPressed = true;
      if (e.code === 'Space') this.jumpPressed = true;
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));

    window.addEventListener('mousemove', (e) => {
      this.mouseDelta.x += e.movementX;
      this.mouseDelta.y += e.movementY;
    });
    window.addEventListener('mousedown', (e) => {
      if (e.button === 0) this.firing = true;
    });
    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) this.firing = false;
    });
    window.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  // 返回移动方向与冲刺状态。
  axis() {
    let x = 0, z = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) z += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) z -= 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) x -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) x += 1;
    const sprint = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
    return { x, z, sprint };
  }

  consumeMouse() {
    const d = { x: this.mouseDelta.x, y: this.mouseDelta.y };
    this.mouseDelta.x = 0;
    this.mouseDelta.y = 0;
    return d;
  }

  consumeJump() {
    const j = this.jumpPressed;
    this.jumpPressed = false;
    return j;
  }

  consumeReload() {
    const r = this.reloadPressed;
    this.reloadPressed = false;
    return r;
  }
}
