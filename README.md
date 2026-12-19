<div align="center">

# The Architecture of Memory · 记忆的建筑

**A digital exhibition in nine rooms — drawn live in the browser.**  
*一场由九间展厅组成的交互式数字艺术展：关于我们在重建记忆时留下的、改写的与遗失的一切。*

[![Live Exhibition](https://img.shields.io/badge/Live%20Exhibition-Visit%20Now-D3371B?style=flat-square&logo=githubpages&logoColor=white)](https://quasarforge-boy.github.io/architecture-of-memory/)
[![TypeScript](https://img.shields.io/badge/TypeScript-Zero%20Frameworks-3178C6?style=flat-square&logo=typescript&logoColor=white)](#)
[![MIT License](https://img.shields.io/badge/License-MIT-17150F?style=flat-square)](LICENSE)

<br />

<a href="https://quasarforge-boy.github.io/architecture-of-memory/">
  <img src="docs/preview/00-threshold.jpg" alt="00 Threshold — The Architecture of Memory" width="100%" />
</a>

<sub><b>Sheet 00 · Threshold</b> — Six rooms cut across the exhibition title, drawn live on an architectural paper sheet.</sub>

</div>

---

## Live Exhibition / 在线逛展

👉 **[Enter the Exhibition · 进入在线展览](https://quasarforge-boy.github.io/architecture-of-memory/)**

> Best experienced on desktop or mobile with scrolling & pointer interaction; also includes a complete **Motion off (`prefers-reduced-motion`)** drafting-sheet mode in the top bar.  
> 推荐在桌面或移动端通过滚动与交互逐室游览；顶栏内置 **Motion on/off** 开关，完整支持减弱动态偏好。

---

## Exhibition Gallery / 九室实机预览

All screenshots below are captured directly from the live production build (`1440×900` desktop & `390×844` mobile) — zero pre-rendered video, every floor plan, shadow, and perspective corridor is drawn procedurally in real time.

<table>
  <tr>
    <td width="50%">
      <img src="docs/preview/01-first-room.jpg" alt="01 The First Room" width="100%" /><br />
      <sub><b>01 · The First Room</b> — Curatorial thesis, Bartlett's reconstructive memory notes & comparative plan diagram.</sub>
    </td>
    <td width="50%">
      <img src="docs/preview/02-house.jpg" alt="02 Plan for a House I Never Lived In" width="100%" /><br />
      <sub><b>02 · Plan for a House I Never Lived In</b> — Procedural floor plan that shifts partitions across 4 generations of recall; click <i>Rebuild</i> to draft a new house.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%">
      <img src="docs/preview/03-window.jpg" alt="03 Window, 4:17 PM" width="100%" /><br />
      <sub><b>03 · Window, 4:17 PM</b> — Real-time 3D perspective sunlight projection, dust motes & chair shadows across a winter day; drag the time ruler.</sub>
    </td>
    <td width="50%">
      <img src="docs/preview/04-index.jpg" alt="04 Index of Absent Things" width="100%" /><br />
      <sub><b>04 · Index of Absent Things</b> — Walnut oak card drawer with 24 double-sided catalog cards, category tabs & flip-to-read modal.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%">
      <img src="docs/preview/05-palimpsest.jpg" alt="05 Palimpsest" width="100%" /><br />
      <sub><b>05 · Palimpsest</b> — Five sheets of tracing paper (1987–2026) stacked in multiply blend; click any year or tab to solo a single memory layer.</sub>
    </td>
    <td width="50%">
      <img src="docs/preview/06-rooms.jpg" alt="06 Rooms I Have Left" width="100%" /><br />
      <sub><b>06 · Rooms I Have Left</b> — Five large-format photographs on a scroll-driven surveyor's chain with live elapsed time since departure.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%">
      <img src="docs/preview/07-longroom.jpg" alt="07 The Long Room" width="100%" /><br />
      <sub><b>07 · The Long Room</b> — Blueprint one-point perspective corridor of ten inscribed doorways (2026 → 1984) receding into a white room.</sub>
    </td>
    <td width="50%">
      <img src="docs/preview/08-whiteroom.jpg" alt="08 The White Room" width="100%" /><br />
      <sub><b>08 · The White Room</b> — Name any room you remember and watch it plotted live with one uncertain piece in vermilion pencil, pinned to the visitor wall.</sub>
    </td>
  </tr>
</table>

<details>
<summary><b>View Title Block (Sheet 09/09) & Mobile Responsive Previews (390×844) · 查看建筑图签页脚与移动端实机图</b></summary>
<br />

<img src="docs/preview/09-exit.jpg" alt="09 Title Block Exit" width="100%" />
<sub><b>Sheet 09 / 09 · Architectural Title Block</b> — Ruled exhibition colophon and return-to-threshold mark.</sub>

<br /><br />

<table>
  <tr>
    <td width="25%"><img src="docs/preview/mobile-threshold.jpg" alt="Mobile 00 Threshold" width="100%" /></td>
    <td width="25%"><img src="docs/preview/mobile-palimpsest.jpg" alt="Mobile 05 Palimpsest" width="100%" /></td>
    <td width="25%"><img src="docs/preview/mobile-longroom.jpg" alt="Mobile 07 Long Room" width="100%" /></td>
    <td width="25%"><img src="docs/preview/mobile-whiteroom.jpg" alt="Mobile 08 White Room" width="100%" /></td>
  </tr>
  <tr>
    <td align="center"><sub>00 Threshold</sub></td>
    <td align="center"><sub>05 Palimpsest</sub></td>
    <td align="center"><sub>07 Long Room</sub></td>
    <td align="center"><sub>08 White Room</sub></td>
  </tr>
</table>

</details>

---

## Highlights & Architecture / 设计与技术亮点

- **Zero UI Frameworks / 零前端框架**：Built purely with **TypeScript, HTML5 Canvas 2D, SVG, and modern CSS** (bundled via Vite). Production JS is only ~35 kB gzipped.
- **Unified Architectural Drawing Engine / 统一建筑制图渲染引擎**：`src/lib/plan.ts` + `src/lib/sink.ts` decouple architectural primitives (poché walls, door swings, window glazing, dimension strings, grid bubbles, north arrows, scale bars, 20 furniture plan symbols) from rendering targets (`Draft` plotter on Canvas with draw-on/distortion fields, and `SvgSink` for crisp vector sheets).
- **Procedural Room Generator with 2D Collision Avoidance / 带二维避障的程序化房间生成器**：`src/lib/roomgen.ts` parses natural-language room descriptions (English & Chinese keywords, dimensions & modifiers), lays out doors/windows/furniture with 2D AABB clearance checks, and marks one remembered element in uncertain vermilion dashed ink.
- **Native Scroll Choreography & Accessibility / 原生滚动编排与无障碍**：No scroll hijacking — sticky tracks (`src/lib/track.ts`) sync with adaptive room-themed chrome, keyboard navigation, ARIA dialogs, and full `prefers-reduced-motion` support (including a 10-door readable directory for *The Long Room* and native horizontal scroller for *Rooms I Have Left*).
- **Typography & Material System / 字体与纸墨材质**：Bundled offline with **Fraunces Variable** & **IBM Plex Mono**, procedural paper grain overlay, and five room palettes (`paper`, `paper-hi`, `night`, `walnut`, `blueprint`, `white`).

---

## Project Structure / 目录结构

```text
architecture-of-memory/
├── index.html              # Nine-room semantic exhibition markup & title block
├── public/plates/          # Curated photography plates (Rooms 01 & 06)
├── src/
│   ├── main.ts             # Font preloading, scene bootstrap & relayout orchestration
│   ├── data/rooms.ts       # Exhibition catalog, 24 index cards, 10 inscriptions, visitor rooms
│   ├── lib/
│   │   ├── sink.ts         # Renderer-agnostic architectural drawing interface
│   │   ├── draft.ts        # Animated Canvas plotter with lens distortion field
│   │   ├── svgsink.ts      # Crisp vector SVG renderer
│   │   ├── plan.ts         # Architectural symbols (walls, dims, bubbles, 20 furniture kinds)
│   │   ├── roomgen.ts      # Sentence-to-plan generator with 2D furniture clearance
│   │   ├── track.ts        # Sticky track scroll engine
│   │   ├── motion.ts       # Easing, damping & prefers-reduced-motion store
│   │   └── reveal.ts       # Line-mask reveals & responsive parallax
│   ├── scenes/             # 9 independent room modules (threshold → whiteroom)
│   ├── ui/chrome.ts        # Adaptive topbar, 9-room enfilade strip, index drawer, cursor
│   └── styles/             # Modular CSS design tokens & per-room stylesheets
└── tools/shots.mjs         # Automated Puppeteer screenshot capture helper
```

---

## Local Development / 本地运行

Requires **Node.js ≥ 20**.

```bash
# Install dependencies
npm install

# Start local dev server (http://127.0.0.1:5173)
npm run dev

# Type-check & production build
npm run build

# Preview production build
npm run preview
```

---

## License

[MIT](LICENSE) © 2026 [Winters (@QuasarForge-boy)](https://github.com/QuasarForge-boy)
