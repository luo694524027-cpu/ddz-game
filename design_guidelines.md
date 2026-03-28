# 趣味斗地主小程序设计指南

## 一、品牌定位

**应用定位**：多人在线休闲斗地主游戏  
**设计风格**：欢乐、轻松、游戏化、易上手  
**目标用户**：休闲游戏玩家、斗地主爱好者

## 二、配色方案

### 主色板

| 颜色名称 | 色值 | Tailwind 类名 | 用途 |
|---------|------|--------------|------|
| 主色-牌桌绿 | #1B7F37 | `bg-green-600`, `text-green-600` | 牌桌背景、主要按钮 |
| 主色-深绿 | #145A28 | `bg-green-700`, `text-green-700` | 按钮hover、强调元素 |
| 辅色-欢乐金 | #FFB800 | `bg-amber-500`, `text-amber-500` | 欢乐豆、奖杯、高亮 |
| 辅色-深金 | #E6A600 | `bg-amber-600`, `text-amber-600` | 金色文字强调 |

### 中性色

| 颜色名称 | 色值 | Tailwind 类名 | 用途 |
|---------|------|--------------|------|
| 标题文字 | #1F2937 | `text-gray-800` | 标题、重要信息 |
| 正文文字 | #4B5563 | `text-gray-600` | 正文、描述 |
| 辅助文字 | #9CA3AF | `text-gray-400` | 提示、说明 |
| 边框线 | #E5E7EB | `border-gray-200` | 分割线、边框 |
| 页面背景 | #F9FAFB | `bg-gray-50` | 页面底色 |
| 卡片背景 | #FFFFFF | `bg-white` | 卡片、弹窗背景 |

### 语义色

| 颜色名称 | 色值 | Tailwind 类名 | 用途 |
|---------|------|--------------|------|
| 成功 | #10B981 | `text-emerald-500` | 成功提示、胜利标识 |
| 警告 | #F59E0B | `text-amber-500` | 警告提示、倒计时 |
| 错误 | #EF4444 | `text-red-500` | 错误提示、失败标识 |
| 地主标识 | #DC2626 | `text-red-600`, `bg-red-600` | 地主身份、地主牌 |

## 三、字体规范

- **H1 页面标题**: `text-2xl font-bold text-gray-800`
- **H2 区块标题**: `text-xl font-semibold text-gray-800`
- **H3 卡片标题**: `text-lg font-semibold text-gray-700`
- **Body 正文**: `text-base text-gray-600`
- **Caption 说明文字**: `text-sm text-gray-400`

## 四、间距系统

- **页面边距**: `p-4` (16px)
- **卡片内边距**: `p-4` (16px)
- **列表项间距**: `gap-3` (12px)
- **组件间距**: `gap-2` (8px)

## 五、组件使用原则

### 组件选型约束

**通用 UI 组件优先使用 `@/components/ui/*`，禁止用 View/Text 手搓：**

- **按钮**: Button（主按钮用绿色，次按钮用灰色）
- **输入框**: Input（房间号输入、搜索）
- **弹窗**: Dialog（确认弹窗、规则说明）
- **抽屉**: Drawer（游戏设置、个人信息）
- **卡片**: Card（房间列表项、用户信息卡）
- **标签**: Badge（房间状态、用户等级）
- **标签页**: Tabs（大厅/战绩切换）
- **进度条**: Progress（游戏进度、经验值）
- **提示**: Toast（操作反馈）

### 页面组件规划原则

创建或重写页面前，先判断页面需要哪些 UI 单元，优先映射到 `@/components/ui/*`：

- 登录页：Button + Card + Input（微信授权按钮用 Button）
- 大厅页：Card + Badge + Button + Tabs
- 游戏房间：Button + Dialog + Toast

### 扑克牌组件说明

**扑克牌**属于游戏业务组件，不在通用 UI 组件库中，需自行实现为业务组件（如 `src/components/game/PokerCard.tsx`），每个扑克牌元素用 View + Text 组合，配合 Tailwind 类名控制样式。

## 六、导航结构

### TabBar 配置

```typescript
tabBar: {
  color: '#9CA3AF',
  selectedColor: '#1B7F37',
  backgroundColor: '#FFFFFF',
  list: [
    { pagePath: 'pages/lobby/index', text: '大厅' },
    { pagePath: 'pages/record/index', text: '战绩' },
    { pagePath: 'pages/profile/index', text: '我的' }
  ]
}
```

### 页面路由

- **登录页**: `pages/login/index` - 未登录用户进入
- **游戏大厅**: `pages/lobby/index` - TabBar 主页，房间列表
- **游戏房间**: `pages/room/index` - 游戏主界面（不显示TabBar）
- **战绩页**: `pages/record/index` - TabBar 页面
- **个人中心**: `pages/profile/index` - TabBar 页面

## 七、小程序约束

- **主包体积**: ≤ 2MB（游戏逻辑代码放主包）
- **图片策略**: 使用 CDN 加载游戏资源图片，扑克牌用代码绘制
- **性能优化**: 
  - 房间列表使用虚拟滚动
  - 游戏动画使用 CSS Animation
  - 及时清理不用的定时器
- **实时通信**: 使用 WebSocket 实现游戏状态同步

## 八、游戏界面布局原则

### 牌桌区域

- 背景: `bg-green-600` 或渐变 `bg-gradient-to-b from-green-600 to-green-700`
- 圆角: `rounded-lg`
- 阴影: `shadow-xl`

### 扑克牌

- 尺寸: 宽度 `w-12` (48px)，高度 `h-16` (64px)
- 圆角: `rounded`
- 背景: `bg-white`
- 边框: `border border-gray-300`
- 阴影: `shadow`
- 花色颜色: 黑桃/梅花 `text-gray-800`，红心/方块 `text-red-600`
- 大小王: 小王 `text-blue-600`，大王 `text-red-600`

### 玩家位置

- 上方玩家: 顶部居中
- 左右玩家: 左右侧居中（如需支持4人斗地主）
- 自己: 底部区域
- 用户信息卡: 显示头像、昵称、欢乐豆数量、身份标识

### 交互按钮

- 出牌/不出/叫地主/不叫: 使用 Button 组件
- 主要操作: `bg-green-600 text-white`
- 次要操作: `bg-gray-200 text-gray-700`
- 禁用状态: `opacity-50 cursor-not-allowed`
