# 和弦按法与资料核对

和弦库提供 **42 种结构 × 12 个根音**。程序按实音搜索，标准调弦下的 504 组查询均能找到按法。另有 **80 张标准调弦指法图**的六弦品位在至少两份公开图表中一致，覆盖 79 个和弦名称。E♭maj7 有两个核对过的把位。每张图都在本地重绘。

## 核对范围

先统一根音的等音写法，再比较和弦类别及六弦至一弦的品位。下表逐行计新增的按法，同一组品位只计一次。数字是品位，`x` 为不弹，`0` 为空弦。左手指号可有多种选择，核对标记仅表示品位一致。

| 按法 | 两份或以上公开资料 | 数量 |
| --- | --- | ---: |
| 大三 9、小三 8、属七 9、大七 7、小七 8、挂四 9、挂二 7、减三 2、增三 3 | 比较 [GOONS 的 120 个和弦表](https://djgoons.com/guitar-chords/?from=learn-guitar) 与 [Chord Transposer Online 的 12 调和弦图](https://chordtransposeronline.com/chords/guitar/) 中共同的 9 类、108 个同名条目，取品位完全相同的条目 | 62 |
| D♭、E♭、A♭、Cm、C♯m、E♭m、Gm、Ddim、Aadd9 | [GOONS](https://djgoons.com/guitar-chords/?from=learn-guitar) 和 Guitar Upscale 的[大三](https://guitar-upscale.com/chords/major)、[小三](https://guitar-upscale.com/chords/minor)、[减三](https://guitar-upscale.com/chords/diminished)、[加九](https://guitar-upscale.com/chords/add9)图 | 9 |
| D♭maj7、E♭maj7 `x68786` | [GOONS](https://djgoons.com/guitar-chords/?from=learn-guitar) 和 [Guitar Upscale 大七](https://guitar-upscale.com/chords/major-7th) | 2 |
| E♭maj7 `xx1333`、F♯maj7、Gmaj7、A♭maj7 | [Chord Transposer Online](https://chordtransposeronline.com/chords/guitar/) 和 [Guitar Upscale 大七](https://guitar-upscale.com/chords/major-7th) | 4 |
| Cm7、Em7 | [Chord Transposer Online](https://chordtransposeronline.com/chords/guitar/) 和 [Chord Fingering 的 35 个和弦表](https://chordfingering.com/guitar/chart/) | 2 |
| Cadd9 `x32030` | [GOONS](https://djgoons.com/guitar-chords/?from=learn-guitar) 和 [Roberto Barlocci 开放和弦图](https://www.robertobarlocci.com/assets/pdf/open-chords-guitar-chart.pdf#page=1) | 1 |

[FaChords 的 24 张常用图](https://www.fachords.com/guitar-chords-chart-pdf/)和 [FretCompare 的开放与横按和弦表](https://fretcompare.com/learn/first-chords)也用于复核常见按法。例如 C、D、E、G、A、Am、Dm、Em、F、Bm、F♯m 的品位在两表中一致。E7 的 `020130` 与 `020100` 都包含 E、G♯、B、D，程序优先推荐少按一根弦的 `020100`。

## 如何理解结果

- 标准调弦从六弦到一弦为 E2、A2、D3、G3、B3、E4。变调夹所在位置是新的 0 品。选择和弦时使用实际听到的根音，例如夹 3 品选 E♭，可得到常用的 C 指型 `x32010`。
- 先根据[和弦构成音](https://guitar-upscale.com/chords)逐弦筛选候选音，再按四个连续品位搜索。空弦可以保留。优先显示根音在低音声部、便于扫弦、少跳弦的按法。转位按最低实际音高判断。
- 常见的 C7 `x32310` 和 Cm7 `x3134x` 都省略纯五度 G。三和弦要求包含全部构成音。部分七和弦和扩展和弦允许省略纯五度，十一和十三和弦还可省略九度，小十三也可省略十一度。结果的 `omitted` 字段记录省去的半音距离。
- 左手指号 1 至 4 分别为食指、中指、无名指和小指。横按可跨过按在更高品上的弦。换调弦、夹变调夹和其他把位的按法按实音推算，未逐一请演奏者实测。极端调弦或可用的品位很少时，可能找不到符合手型限制的按法。

在项目根目录运行 `node tests/chords.cjs` 可复核全部 80 个核对标记、变调夹移调、四种调弦下各组查询的音高、指号、横按、转位、缺音和品位范围。
