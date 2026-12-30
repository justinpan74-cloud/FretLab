# 音阶、调式与把位图

程序收录 **50 种不同的十二平均律音阶结构**，每种都可选 12 个主音。自然大调与伊奥尼亚、自然小调与爱奥利亚各合为一项。宫和羽分别与大调五声和小调五声共用一项。旋律小调采用爵士常用的固定音列，上下行都用自然六级和自然七级。

## 查阅与核对

| 范围 | 公开参考 | 核对内容 |
| --- | --- | --- |
| 主要音阶与调式 | [FaChords 音阶表和指板图](https://www.fachords.com/guitar-scale/) · [Guitar Encyclopaedia 指法图索引](https://www.guitar.ch/en/guitars/scales/scales.html) | 逐项比对 FaChords 总表去重后得到的 37 组音级公式，全部收录。不同资料可能用不同名称表示同一组音级，例如该表的 Indian 与本程序的都节音阶。 |
| 常用音阶复核 | [Chord Library 音阶指南](https://www.chord-library.com/guitar-scales/) · [Tonal Prism 指板图](https://tonalprism.com/) | 对照自然大调的七种调式、大小五声、小调布鲁斯、和声大调、和声及旋律小调的音级。 |
| A 小调五声 | [Roberto Barlocci 五种指型图](https://www.robertobarlocci.com/assets/pdf/pentatonic-scale-guitar-patterns.pdf#page=1) · [Fender A 小调五声图解](https://www.fender.com/articles/scales/a-minor-pentatonic-guitar-scale) | 按六弦至一弦顺序核对 5–8、7–10、9–13、12–15、14–17 品五种指型，共 60 个位置。第五把位的左手用指再与 Fender 核对。 |
| 中国五声调式 | [黄冈师范学院音乐学院教学材料，第 87 页](https://music.hgnu.edu.cn/_upload/article/files/09/d4/faf43ffb4e08b61cf64ee0adaf16/3c659895-66b2-4132-b97d-0e846674178d.pdf#page=87) | 用宫、商、角、徵、羽分别作主音推导五种调式。 |
| 比博普与扩展五声 | [Guitar Command 比博普指板图](https://www.guitarcommand.com/bebop-scale-guitar/) · [Jazz Guitar Licks 五声音阶](https://www.jazz-guitar-licks.com/pages/guitar-scales-modes/pentatonic-scales/) | 属、大调和多利亚比博普的经过音，属七与多利亚五声的构成。多利亚比博普选用加大三度的版本。 |
| 其他音阶 | [Premier Guitar 日本五声](https://www.premierguitar.com/lessons/world-gone-shred-japanese-pentatonics) · [Musicnotes 日本音阶](https://www.musicnotes.com/blog/japanese-scales-in-music-theory/) · [Fretly 调式与半音表](https://fretly.app/help/reference/scale-names-lexicon) | 平调子、岩户、阴旋、都节、匈牙利小调、那不勒斯大小调及波斯音阶等的半音位置。部分名称在不同教材中对应不同音列，请以程序显示的音级为准。 |

## 读图与计算

图由程序根据当前调弦、变调夹和所选音阶生成，可离线使用。公开参考用于查阅和核对，程序没有嵌入第三方图片。音阶库涵盖常用结构和部分扩展音阶，未穷举所有地方音律或指法流派。

- 空弦音高包含变调夹的移调，按下第 n 品再升高 n 个半音。图中 0 表示空弦，左手指号 1 至 4 分别为食指、中指、无名指及小指。
- 标准调弦及整体移调沿用五声音阶的五个相邻指型。其余音阶和自定义调弦按当前六弦的实际音高生成四至五品宽的局部练习图。左手指号为建议，必要时可伸指或小幅移把。
- 特殊调弦时，单个把位可能无法覆盖所有音级。可以换把或查看完整指板。左手指号和每个自定义把位均由算法推导，没有逐一请演奏者实测。

在项目根目录运行 `node tests/scales.cjs` 可复核四组母音阶的调式推导、五个参考指型、可按品位、音级归属、指号顺序与全指板覆盖。
