# 铭牌图鉴

用浏览器打开 [index.html](index.html)，无需启动游戏、编辑器或服务器。默认按棱彩、环境、普通（无相）排列。点击铭牌查看完整效果、获取方式和关联铭牌，也可以切到列表一次读完。`/` 聚焦搜索，`Esc` 关闭详情；书签只保存在当前浏览器本地。分类和单张铭牌可用 `#environment?region=Ocean`、`#all?card=blackSun` 等地址直接打开。

这是玩家视角的离线图鉴，数值按当前设计展示，不代表已经接入游戏。默认共鸣 7 级、品质 100%，不含装备等额外加成。卡面及详情可切换共鸣与品质；噬魔虫群的详情还可切换灰之魔女。

## 更新与分享

- [效果编辑器](../RunePlaqueBalance/README.md) 的「保存并同步」会更新 `catalog.generated.js`，刷新图鉴即可。它使用同一套数值、单位和魔力规则，包含棱彩和未启用的效果，不改变试抽池。未录入的讨论稿不出现在图鉴中。
- [entries.js](entries.js) 用稳定 ID 维护效果类型、简述和关联。新牌无简述时直接显示完整效果，无专用插画时按类型共用一个技能图标，未分类时使用铭牌原图。新增铭牌无需制作插画。改动持续时间、次数等固定条件时要逐项审阅简述，自动检查不能判断文案是否准确。
- `art.py`（Pillow、NumPy）生成 `art/` 下的页头 `book.png`、`horizon.png`，三张分区标识 `prismatic.png`、`environment.png`、`ordinary.png`，棱彩插画 `king.png`、`fixed_star.png`、`eclipse.png`、`twins.png`，以及 `Corruption.png`、`Hallow.png`、`Crimson.png`、`Jungle.png`、`Blizzard.png`、`Sandstorm.png`、`Underworld.png`、`Ocean.png`、`Dungeon.png`、`Sky.png` 十张共用环境背景。`emblems.py`（Pillow）生成共用图集 `art/emblems.png` 和 `art/emblems.css`，无需逐卡绑定。`art/magic.png` 是伊蕾娜 `Snippets/MagicStarIcon.png` 的原样副本。铭牌和冻结图标直接引用 KL 的资源。

在 KL 根目录执行：

```powershell
node Tools/RunePlaqueBalance/sync.mjs --check
node --test Tools/RunePlaqueBalance/test.mjs
node Tools/RunePlaqueWiki/bundle.mjs
node Tools/RunePlaqueWiki/check.cjs
```

`bundle.mjs` 将当前图鉴、脚本和图片打包为 `.vissandbox/rune-wiki/铭牌图鉴.html`，可以只发送这一个文件。更新后需重新导出。最后一条是可选的无头浏览器回归，需 Node 能找到 Playwright 且本机已安装 Chrome。检查两种入口的全部卡牌、档位、搜索、筛选、收藏、详情跳转和离线资源，并在同一输出目录保存 1080p、1366×768、125%、4K/200% 和窄屏截图。
