# 团风智慧水利 GIS 大屏原型

纯前端交互 HTML 原型，包含在线 GIS 地图、乡镇区域、六类水利点位、低频地图动效和六路模拟实时监控，不包含服务端。

## 运行

```powershell
npm.cmd install
node scripts/server.mjs --port 4188 --strictPort
```

访问：`http://127.0.0.1:4188/`

Leaflet 运行依赖已保存在项目内。在线地图瓦片需要网络；瓦片连续加载失败时，页面自动切换到本地示意底图，区域、点位和监控交互仍可使用。

## 主要交互

- 点击地图区域或底部乡镇按钮，聚焦区域并查看态势详情。
- 使用左侧图层控制显示或隐藏水库、堤防、泵站、山洪、防火、应急点位。
- 点击点位查看模拟指标，并打开关联监控。
- 使用顶部专题快速切换图层组合。
- 监控画面支持分组、播放暂停、静音和单路放大。
- 右上角按钮进入浏览器全屏。

## 验证

```powershell
npm.cmd run test:source
npm.cmd run test:browser
```

浏览器测试优先调用本机 Google Chrome，并覆盖区域重置、点位图层、监控放大及 1920x1080、1536x864 两档桌面视口。

## 地图与素材说明

- 地图交互使用 Leaflet 1.9.4，许可证见 `vendor/leaflet/LICENSE`。
- 在线底图来自 OpenStreetMap，并在地图中保留贡献者署名。公共瓦片仅用于低流量原型演示；正式部署应替换为满足授权、访问量和稳定性要求的商业或自建瓦片服务。
- `water-01.mp4`：*White Water Payette River*，U.S. Geological Survey，Public Domain，来源 Internet Archive。
- `water-02.mp4`：*Spillway waterfall - Maroondah Reservoir Park*，Alpha，CC BY-NC-SA 2.0，来源 Internet Archive。
- `water-03.mp4`：*Relax At The River Lake CC BY Nature Clip*，NatureClip，CC BY 3.0，来源 Internet Archive。

视频仅用于非商业原型展示。改变使用场景或继续分发前，应重新核对来源页面的最新许可条件。

## 原型边界

乡镇边界、点位坐标、设施数量、告警和监测指标均为演示数据，不具备测绘精度，不得用于生产调度、风险判断或行政决策。项目不包含登录、数据库、实时设备接口、视频流转码和数据持久化。
