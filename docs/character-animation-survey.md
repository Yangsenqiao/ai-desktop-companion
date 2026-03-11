# 🎨 AI Desktop Companion 角色动画方案调研

## 总结推荐

| 方案 | 可爱度 | 集成难度 | 文件大小 | 交互性 | 推荐度 |
|------|--------|----------|----------|--------|--------|
| **Live2D (Hiyori)** | ⭐⭐⭐⭐⭐ | 中等 | ~5-10MB | 极强 | 🏆 首选 |
| **Rive 社区角色** | ⭐⭐⭐⭐ | 简单 | <100KB | 强 | 🥈 备选 |
| **Lottie 动画** | ⭐⭐⭐ | 最简单 | <50KB | 弱 | 可选 |
| **SVG+CSS（当前）** | ⭐⭐ | 已完成 | 0 | 弱 | 临时方案 |

---

## 方案一：Live2D（强烈推荐 🏆）

### 为什么选 Live2D？
- **最可爱**：日系二次元角色，表情丰富，眼睛会跟随鼠标，头发/衣服物理模拟
- **行业标准**：VTuber、游戏（崩坏、明日方舟）都用 Live2D
- **完美契合"桌面伴侣"概念**

### 免费模型候选

#### 1. **Hiyori Momose（桃瀬ひより）** ⭐ 首推
- Live2D 官方 Sample 模型，FREE 版可用
- 可爱高中女生，棕色长发
- 支持：眨眼、嘴型、头部转动、身体摆动、点击 Body/Head 反应
- 带 physics 物理模拟（头发飘动）
- 下载：https://www.live2d.com/en/learn/sample/
- 许可：小规模商用可（需读 License Agreement）

#### 2. **Koharu（こはる）** — SD Q版女孩
- 2-3 头身 chibi 风格，超可爱
- 眼睛闪亮、流口水、挥旗等丰富表情
- 更适合"桌面宠物"的 Q 版调性
- 带 PSD 源文件

#### 3. **Epsilon** — 标准女性模型
- FREE 版可用
- 有泪、怒标等表情效果
- 结构简单，适合学习/修改

#### 4. **Mark-kun** — 简笔画风格
- 最简单的 Live2D 模型，适合初学
- 变形角色风格，不够可爱

#### 5. **Hatsune Miku（初音未来）**
- 超知名 IP，FREE 版可下载
- ⚠️ 受 Crypton 使用条款限制，商用可能有问题

#### 6. 第三方免费模型
- **ShiraLive2D** (shiralive2d.com)：Lisette、Komi 等模型，28000+ 下载
- ⚠️ 仅限非商用

### 技术集成方案
```
pixi-live2d-display (或 lipsync patch fork)
├── pixi.js v6/v7 — WebGL 渲染
├── Live2D Cubism Core (SDK) — 官方 WASM
└── React 包裹 canvas 组件
```

**关键代码（已验证可行）：**
```tsx
import { Application, Ticker, DisplayObject } from "pixi.js";
import { Live2DModel } from "pixi-live2d-display/cubism4";

const app = new Application({
  width: 300, height: 400,
  view: canvasRef.current,
  backgroundAlpha: 0,  // 透明背景！
});

const model = await Live2DModel.from("/live2d/hiyori/hiyori.model3.json", {
  ticker: Ticker.shared
});
app.stage.addChild(model);

// 点击互动
model.on("hit", (hitAreas) => {
  if (hitAreas.includes("Body")) model.motion("Tap@Body");
});
```

**优点：**
- 背景透明 (`backgroundAlpha: 0`) 完美配合 Tauri 透明窗口
- 鼠标跟踪（眼睛跟随光标）
- 点击交互（不同区域触发不同动作）
- 物理模拟（头发、衣物自然飘动）
- 支持 lip sync（嘴唇同步 TTS 音频）

**注意事项：**
- 需要下载 Live2D Cubism Core WASM（~1MB）
- pixi.js 版本兼容性：推荐 v6.x（v7 可能需要额外配置）
- SDK 有使用条款：年营收 < 1000万日元的个人/小团队可免费商用

---

## 方案二：Rive 社区角色

### 候选素材

#### 1. **Cat Playing Animation**
- 链接：https://rive.app/community/files/8315-15931-cat-playing-animation/
- 可爱猫咪玩耍动画
- 作者 Animoox Studio（可能需要联系授权商用）

#### 2. **RoboCat — Expressive Faces**
- 链接：https://rive.app/community/files/12335-23415-robocat-expressive-faces-interactive-fun/
- 机器猫，4 种表情状态
- 支持滑块交互、鼠标跟随
- 很适合"AI 助手"概念

#### 3. **Cat Saying Hi**
- 链接：https://rive.app/community/files/10432-19901-cat-saying-hi/
- 打招呼的猫

#### 4. **Avatar Creator**
- Rive 官方教程素材
- 可自定义头像（换发型、表情等）
- 需要自己在 Rive Editor 制作

### 技术集成
```
@rive-app/react-canvas
├── Rive WASM Runtime (~200KB)
└── State Machine 控制表情/动作切换
```

```tsx
import { useRive, useStateMachineInput } from "@rive-app/react-canvas";

const { RiveComponent, rive } = useRive({
  src: "/character.riv",
  stateMachines: "main",
  autoplay: true,
});

// 通过 input 控制状态
const moodInput = useStateMachineInput(rive, "main", "mood");
moodInput.value = 1; // happy
```

**优点：**
- 文件极小（.riv 通常 <100KB）
- State Machine 可视化控制动画状态
- GPU 加速渲染，120fps
- 集成超简单（React 组件）

**缺点：**
- 社区免费角色选择有限，多为猫/机器人，缺少日系可爱女孩
- 需要自己在 Rive Editor 制作角色（学习成本）
- 没有 Live2D 那种精致的物理模拟

---

## 方案三：Lottie 动画

### 素材来源
- **LottieFiles**：lottiefiles.com/free-animations/characters
- **IconScout**：22,989 个 cute anime girl 动画可选
- **MotionElements**：16,000+ Lottie 文件

### 技术集成
```
@lottiefiles/react-lottie-player 或 lottie-react
└── 纯 SVG 渲染，无需 WebGL
```

**优点：**
- 最轻量（JSON 格式，通常 <50KB）
- 集成最简单
- 海量免费素材

**缺点：**
- 不支持交互（只能播放/暂停）
- 没有鼠标跟踪、点击反馈
- 大多是 motion graphic 风格，缺少二次元可爱感
- 不能做 lip sync

---

## 📋 下一步建议

### 推荐路线：Hiyori Live2D 模型
1. 下载 Hiyori FREE 版 model 文件
2. 安装 `pixi.js@6` + `pixi-live2d-display`
3. 替换当前 SVG Character 组件为 Live2D Canvas
4. 配置鼠标跟踪 + 点击交互
5. 后续对接 TTS lip sync

### 备选路线：Rive RoboCat
- 如果想要更轻量、快速上线
- 等后续有专业美术师设计原创角色后再切换

### 许可证总结
| 模型 | 商用许可 |
|------|----------|
| Hiyori (Live2D 官方) | ✅ 小规模可（年营收<1000万JPY）|
| Koharu (Live2D 官方) | ✅ 同上 |
| ShiraLive2D 模型 | ❌ 仅非商用 |
| Hatsune Miku | ⚠️ 受 Crypton 条款限制 |
| Rive 社区作品 | ⚠️ 需联系作者确认 |
| LottieFiles 免费 | ✅ 需署名（Premium 免署名）|
