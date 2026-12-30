# FretLab
An open-source guitar tool that allows you to quickly look up fretboard note names, chords, and scales—whether using standard tuning, other preset tunings, or custom tunings. It also features rhythm training exercises, covering concepts such as syncopation, eighth notes, sixteenth notes, and more.

## FretLab 吉他指板工作室

开发者 [Justin Pan](https://github.com/justinpan74-cloud) · AI 辅助开发 ChatGPT（OpenAI）

一个可以离线使用的六弦吉他工具。点指板听音，换调弦查和弦，用自己编的节奏型练习扫弦。

**[下载单文件版 FretLab.html](https://github.com/justinpan74-cloud/FretLab/raw/refs/heads/main/FretLab.html)** · [MIT 许可证](LICENSE)

下载后用 Chrome 或 Edge 打开，无需安装。音高计算、图形与四种合成吉他音色都在本地运行，仅访问资料链接需要联网。

![FretLab 指板探索界面，标准调弦下高亮所有 C 音](docs/fretboard.png)

## 从指板开始

- 初始状态为六弦吉他标准调弦，6 弦至 1 弦依次为 E2 A2 D3 G3 B3 E4。指板最上面是 1 弦。右下角可以切换为 0–12 品、12–24 品或全部品位，窄屏可横向滚动。
- 点任一位置试听实音，查看弦号、品位与频率。按 `/` 打开音名输入框，输入 `C` 跨八度查找，输入 `C4` 精确找音，输入 `F#3 A3 C#4` 同时查三个音。点击位置数量可展开结果并跳转。
- 点「标准调弦」切换 14 组预设，或单独调整每根弦的音高。可另存一组自定义调弦。变调夹范围为 0–12 品，以夹子为新 0 品，琴颈仍止于实际第 24 品。
- 频率按十二平均律计算，A4 = 440 Hz。♯ 和 ♭ 决定等音显示，级数参照当前主音或首个查询音。唱名采用固定唱名。显示的等音拼写可能与谱面上的调号不同。

## 图谱与练习

| 页面 | 用法 |
| --- | --- |
| 音阶图谱 | 选择根音与音阶，点把位小图，再把「音名」切换为「指法」。例如选 A 小调五声和 5–8 品，可查看第一指型并按音高顺序试听。 |
| 和弦图谱 | 输入 `Am7`、`Bbmaj7` 或点下拉菜单。夹 2 品时，按实音查 D 对应 C 指型，按指型查 G 对应实音 A。图中 × 不弹，○ 空弦，1–4 代表食指至小指，横条表示横按。 |
| 音程查询 | 以 C4 起始，输入 `M3 P5` 或 `大三度 纯五度`。相对起点得到 C4、E4、G4，逐音累加得到 C4、E4、B4。也可用半音数或负音程。旋律顺序播放，和声同时播放。 |
| 节奏练习 | 可从和弦页带入所选按法。设定 30–280 BPM、拍号与每拍 1–4 格，选择符号后点格子。空格键控制一小节循环，Esc 停止。6/8 中 BPM 按八分音符计拍。 |

设置保存在当前浏览器的本地存储中。无痕模式、文件换位置或清除浏览数据可能使设置丢失。无声时请检查页顶音量、浏览器标签的静音状态和设备音量。

## 资料与边界

- [音阶图与资料说明](src/scale-sources.md)记录了 50 种音阶结构的覆盖范围，包括 FaChords 总表中的 37 组音阶公式，以及 A 小调五声的五个指型。
- [和弦核对记录](src/chord-sources.md)列出了 80 组经公开资料交叉核对的标准调弦按法。共支持 42 种和弦类型、12 个根音，每次最多展示 24 个候选。有些扩展和弦允许省音，页面会标明。
- 变调夹、其他把位和非标准调弦按实际音高推算，左手用指为建议。极端调弦可能没有合适的和弦按法。音程查询会区分超出音域和无紧凑同按方案两种情况。

## 开发与测试

直接打开 `index.html` 可以调试 `src` 中的脚本与样式。使用 Node.js 22 或更新版本运行以下命令。构建与单元测试无第三方依赖。

```sh
node build.cjs
node tests/theory.cjs
node tests/scales.cjs
node tests/chords.cjs
node tests/audio.cjs
```

浏览器测试在断网模式下分别检查开发版和单文件版。运行前请安装本机 Chrome 和 Playwright。

```sh
npm install --no-save --package-lock=false playwright
node tests/ui.cjs
```

欢迎提交 Issue 或 Pull Request。反馈指法时，请附上六弦至一弦的调弦、变调夹品位、根音和预期按法。修改源码后请重新生成 `FretLab.html` 并运行测试。
