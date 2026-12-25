# 铭牌图鉴

直接用浏览器打开 [index.html](index.html)，无需启动游戏、编辑器或服务器。图鉴收录当前设计中的 **5 张棱彩、48 张环境和 14 张普通（无相）铭牌**，包括尚未启用的效果。其中 66 张有独立牌面与图标，「迸火」暂以纯文字展示。收录范围与游戏实装、试抽池分开。

- 「全部铭牌」连续排列棱彩、环境和普通铭牌。拖动「卡牌大小」滑杆或点加减按钮，可在 70%～170% 之间每次调整 5%，点击百分比恢复 100%。大小在当前浏览器本地保存，详情和完整列表独立排版。
- 卡牌上的名称、效果类型、简述、共鸣和品质随数据更新。默认共鸣 7 级、品质 100%，不含装备额外加成。右上角可以切换档位和完整效果列表。
- 点击卡牌查看完整效果、获取方式与关联铭牌。左右按钮或方向键在当前筛选结果内循环翻牌。关联铭牌可跨分类打开。噬魔虫群的详情支持切换灰之魔女。
- `/` 聚焦搜索，`Esc` 关闭详情。书签保存在当前浏览器本地。可直接访问 [海洋环境](index.html#environment?region=Ocean)、[鲨鱼伏击](index.html#environment?region=Ocean&card=sharkAmbush) 或 [黑日](index.html#all?card=blackSun)。

## 分享给朋友

发送 [铭牌图鉴.html](../../.vissandbox/rune-wiki/铭牌图鉴.html) 这一个文件，图片、样式、数据和脚本都在其中。请对方先保存文件，再用浏览器打开。项目入口 `index.html` 依赖旁边的目录，单独发送会缺少素材。聊天软件如果限制 HTML 文件，可先压缩为 ZIP，收到后解压打开。

分享版在禁用脚本的浏览器中也能看到默认档位的所有牌面，点击可展开说明。搜索、筛选、调节大小和数值需要浏览器允许脚本运行。部分聊天软件的内置预览还会拦截内嵌图片，建议下载后打开。

## 卡面与数据

[效果编辑器](../RunePlaqueBalance/README.md) 的「保存并同步」会更新 [catalog.generated.js](catalog.generated.js)。修改数值后刷新项目页即可。牌名、触发条件、完整效果和各档数值均取自这份数据。

[entries.js](entries.js) 用效果 ID 维护分类、关联与牌面短文案。`{值}` 读取当前共鸣和品质的数值，`|` 标记牌面断行，搜索时会合并。无相牌从条件、属性和数值生成各行。牌宽小于 268px 时显示小牌简述和来源。新增特殊铭牌时在 `compact` 中补齐不超过三行的小牌简述，按最小牌宽 136px 核对换行。大牌和详情使用 `brief`，短效果可直接用原文。长机制优先写触发方式、收益与代价，建议控制在 4 行以内。固定次数、范围或持续时间改变后，请对照完整效果复核短文案。

卡牌使用[无字合成底图](../RunePlaqueReveal/Textures/Cards)，每张 105×139，已含牌框、独立图标和闪星。[网页布局](wiki.css) 在牌面上单独排字。完整列表和关联铭牌直接读[正式图标](../../RoguelikeSystem/RunePlaques/Assets/Icons)。页头与分区沿用 [art.py](art.py) 的像素背景、书与分区图，魔力和冻结保留专用词条图标。旧版共用图集和插画不再随图鉴导出。

新增或重绘时，先读[铭牌图标规范](../../RoguelikeSystem/RunePlaques/ICON_GUIDE.md)，看[「鲨鱼伏击」青色暗面版](../RunePlaqueReveal/Art/Studies/sharkAmbushShade.png)。按[烘焙说明](../RunePlaqueReveal/README.md#贴图与索引)补齐独立像素稿。只有配置显式标注 `effectOnly: true` 的效果使用纯文字，其他 ID 需要同时出现在[索引](../RunePlaqueReveal/Textures/index.json)、正式图标和无字牌中。缺图或分类不匹配会阻止单文件导出。

## 重建与分享

在 KL 根目录执行以下命令。重画卡牌或增删铭牌时才需要运行烘焙步骤。

```powershell
node Tools/RunePlaqueBalance/sync.mjs --check
node --test Tools/RunePlaqueBalance/test.mjs
node Tools/RunePlaqueReveal/bake-cards.mjs
node Tools/RunePlaqueWiki/bundle.mjs
node Tools/RunePlaqueWiki/check.cjs
```

[bundle.mjs](bundle.mjs) 导出 `.vissandbox/rune-wiki/铭牌图鉴.html`，分享时只需要这一个文件。源数据或图片更新后需重新导出。

[check.cjs](check.cjs) 需要本机安装 Chrome，且 Node 能找到 Playwright。无头浏览器打开项目页，并把离线单文件复制到空目录、改名后断网打开。分别检查脚本启用和禁用时的图片，验证缩放、重置、阅读位置与刷新记忆，核对每张牌、所有档位、完整列表、详情、翻牌、收藏、搜索、筛选和离线资源请求。截图保存在同一目录，覆盖 1366×768、1080p、125%、4K / 200%、平板和窄屏。卡面检查会核对断行、分隔线留白和书签点击区域。1366×768 视口默认完整显示至少 12 张，70% 显示至少 24 张。1920×1080 视口对应至少 24 张和 44 张。
