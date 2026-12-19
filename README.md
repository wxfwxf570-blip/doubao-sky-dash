# 豆包大飞行 · Doubao Sky Dash

[![make.fun](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/c/best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/wxfwxf570-blip/doubao-sky-dash/rank.svg)](https://make.fun/c/best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/wxfwxf570-blip/doubao-sky-dash/reward.svg)](https://make.fun/c/best-flight-game-20261219-1200)

戴大金链子的豆包开着小红飞机，穿过河谷上空的 14 个金环，赶在天黑前
对准跑道平稳降落回家。一款完整、原创、离线可玩的浏览器飞行游戏，
为 [make.fun](https://make.fun) 的 best-flight-game 赏金而作。

![追逐视角](screenshots/1-play.jpg)

## 玩法

- **← → / A D** 压坡转弯，**↑ ↓** 或**鼠标/触摸拖动**升降
- **W / S** 油门，**Shift** 加速，**P** 暂停，**M** 静音，**R** 重飞
- 穿环得分并 +4 秒，连击有额外加分；擦边也有安慰分
- 金环收完后对准跑道：收油门、放慢速度、轻轻落下才算到家
- 小心山坡和地面，撞上就摔屁股墩；天黑（计时结束）也算失败

## 特色

- 追逐视角：河谷、河流、田野、村庄、雪山、云层全是程序化地形
- 仪表盘亮着：姿态仪、高度表、速度表、罗盘、油门象限、警告灯
- HUD 实时显示高度（ft）、速度（kt）、航向（°）和罗盘带
- 豆包飞行员：胖黄奶娃、大金链子、飞行帽护目镜、红围巾、捧腹大笑
- 全部音效 WebAudio 合成：螺旋桨、风声、穿环铃、豆包的笑声
- 黄昏渐变：越接近跑道天色越暖，跑道边灯闪烁迎接回家

## 运行

静态文件，无构建、无网络请求。任意静态服务器指向 `game/` 即可，
或在仓库根目录：

```sh
node serve.ts        # http://localhost:8080
```

交稿检查（Node 22）：

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## 结构

- `game/index.html` — 页面外壳
- `game/src/main.js` — 飞行模型与游戏流程
- `game/src/world.js` — 地形、金环赛道、云、树、村庄、跑道数据
- `game/src/render.js` — 追逐视角渲染、仪表盘与 HUD
- `game/src/audio.js` — WebAudio 合成音效
- `main.ts` — make.fun 交稿程序（生成 dossier）
- `vendor/makefun-game.ts` — make.fun kit 原样副本

MIT 许可证，见 [LICENSE](LICENSE)。
