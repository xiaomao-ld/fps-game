# NEON STRIKE — 第一人称射击游戏

一个用 **Three.js** 构建的浏览器端第一人称射击（FPS）游戏。无需安装任何依赖、无需构建，打开 `index.html` 即可游玩，也可以一键部署到 GitHub Pages。

## 🎮 玩法

在霓虹竞技场中抵御**无尽波次**的敌人。击杀敌人得分，坚持得越久波次越强（数量更多、出现更快、更凶猛的「疾行者」）。生命值见底则游戏结束。

| 按键 | 功能 |
| --- | --- |
| `W A S D` / 方向键 | 移动 |
| 鼠标 | 瞄准 |
| 鼠标左键 | 射击（自动） |
| `R` | 换弹 |
| `Shift` | 冲刺 |
| `空格` | 跳跃 |

## ✨ 特性

- 第一人称视角 + 指针锁定（Pointer Lock）瞄准
- WASD 移动、跳跃、重力、与障碍物的碰撞
- 命中扫描（raycast）射击、后坐力、枪口闪光
- 两种敌人：普通「步行者」与高速「疾行者」，带简单 AI 与互相分离
- 波次系统、得分、生命回复、受伤红屏、命中提示
- 霓虹风格场景、实时阴影、粒子特效（命中火花 / 击杀爆炸）

## 🚀 运行

直接在浏览器打开 `index.html` 即可（建议使用 Chrome / Edge / Firefox）。

> 提示：因为游戏使用了 ES Module 从 CDN 加载 Three.js，需要联网。首次加载会从 jsdelivr 拉取 `three@0.160.0`。

或者用任意静态服务器：

```bash
# Python
python -m http.server 8000
# Node.js（若有 npx）
npx serve .
```

然后访问 `http://localhost:8000`。

## 📦 项目结构

```
fps-game/
├── index.html        # 入口 + HUD + 覆盖层（菜单/暂停/结算）
├── src/
│   ├── main.js       # 初始化、游戏状态机、主循环、粒子特效
│   ├── input.js      # 键盘 / 鼠标输入
│   ├── player.js     # 玩家移动、视角、碰撞、生命
│   ├── world.js      # 场景构建（地板/墙体/掩体/灯光/出生点）
│   ├── weapon.js     # 枪械模型、射击、弹药、后坐力
│   ├── enemy.js      # 敌人 + 波次管理器
│   └── ui.js         # HUD 与界面
└── README.md
```

## 🛠 技术栈

- [Three.js](https://threejs.org/) 0.160.0（通过 import map 从 CDN 加载）
- 原生 JavaScript（ES Modules），零依赖、零构建

## 📄 许可

MIT License
