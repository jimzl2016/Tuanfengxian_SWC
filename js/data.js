const polygon = (lng, lat, dx = 0.055, dy = 0.038) => ({
  type: "Feature",
  geometry: { type: "Polygon", coordinates: [[
    [lng - dx, lat - dy], [lng + dx * .35, lat - dy * 1.1],
    [lng + dx, lat - dy * .15], [lng + dx * .72, lat + dy],
    [lng - dx * .25, lat + dy * 1.15], [lng - dx, lat - dy],
  ]] },
});

// Demonstration outline used to visually isolate Tuanfeng County on the basemap.
export const countyBoundary = Object.freeze({
  type: "Feature",
  properties: { id: "tuanfeng-county", name: "团风县" },
  geometry: { type: "Polygon", coordinates: [[
    [114.755, 30.535], [114.790, 30.505], [114.855, 30.510],
    [114.920, 30.530], [114.995, 30.520], [115.075, 30.545],
    [115.155, 30.585], [115.185, 30.645], [115.175, 30.720],
    [115.145, 30.775], [115.080, 30.800], [115.010, 30.795],
    [114.940, 30.785], [114.875, 30.755], [114.825, 30.710],
    [114.785, 30.650], [114.760, 30.585], [114.755, 30.535],
  ]] },
});

export const layers = Object.freeze([
  { id: "irrigation", name: "灌区", icon: "灌", color: "#17a6b8", defaultVisible: true },
  { id: "reservoir", name: "水库", icon: "库", color: "#0789d1", defaultVisible: true },
  { id: "embankment", name: "堤防", icon: "堤", color: "#8c63d7", defaultVisible: true },
  { id: "pump", name: "泵站", icon: "泵", color: "#00a782", defaultVisible: true },
  { id: "flood", name: "山洪", icon: "洪", color: "#ef9b26", defaultVisible: true },
  { id: "fire", name: "防火", icon: "火", color: "#e65b43", defaultVisible: true },
  { id: "emergency", name: "应急", icon: "应", color: "#d93b55", defaultVisible: true },
]);

const regionSeeds = [
  ["tuanfeng", "团风镇", 114.880, 30.641], ["linshanhe", "淋山河镇", 114.828, 30.546],
  ["fanggaoping", "方高坪镇", 114.958, 30.594], ["huilongshan", "回龙山镇", 114.988, 30.642],
  ["macheng", "马曹庙镇", 115.035, 30.598], ["butadian", "贾庙乡", 115.082, 30.691],
  ["dupi", "杜皮乡", 115.020, 30.735], ["zongluzui", "总路咀镇", 115.108, 30.622],
  ["dandian", "但店镇", 115.122, 30.704], ["wanggang", "上巴河镇", 114.930, 30.710],
];

export const regions = Object.freeze(regionSeeds.map(([id, name, lng, lat], index) => ({
  id, name, center: [lat, lng], geojson: { ...polygon(lng, lat), properties: { id, name } },
  stats: { facilities: 12 + index * 3, warnings: index % 4 === 0 ? 2 : index % 3, onlineRate: 97 + index % 3 },
  status: index % 4 === 0 ? "warning" : "normal",
})));

const pointSeeds = [
  ["bailianhe", "白莲河水库", "reservoir", "dupi", 115.005, 30.753, "normal"],
  ["niuchehe", "牛车河水库", "reservoir", "dandian", 115.137, 30.728, "warning"],
  ["shangbahe", "上巴河水库", "reservoir", "wanggang", 114.948, 30.723, "normal"],
  ["jiangbei-dike", "江北堤防团风段", "embankment", "tuanfeng", 114.854, 30.646, "normal"],
  ["luohuozhou-dike", "罗霍洲堤段", "embankment", "linshanhe", 114.805, 30.565, "warning"],
  ["zhangwan-pump", "张湾泵站", "pump", "tuanfeng", 114.900, 30.626, "normal"],
  ["wangjiafang-pump", "王家坊泵站", "pump", "fanggaoping", 114.951, 30.608, "normal"],
  ["shawo-pump", "沙窝泵站", "pump", "macheng", 115.041, 30.584, "offline"],
  ["dandian-flood", "但店山洪监测", "flood", "dandian", 115.104, 30.692, "warning"],
  ["jiamia-flood", "贾庙山洪监测", "flood", "butadian", 115.063, 30.682, "normal"],
  ["dupi-flood", "杜皮河道监测", "flood", "dupi", 115.034, 30.744, "normal"],
  ["longwang-fire", "龙王山防火哨", "fire", "huilongshan", 115.005, 30.657, "alarm"],
  ["dabie-fire", "大别山巡护点", "fire", "butadian", 115.091, 30.713, "normal"],
  ["qingshan-fire", "青山防火点", "fire", "wanggang", 114.910, 30.729, "normal"],
  ["tuanfeng-emergency", "团风应急仓库", "emergency", "tuanfeng", 114.875, 30.633, "normal"],
  ["linshanhe-emergency", "淋山河救援站", "emergency", "linshanhe", 114.835, 30.552, "normal"],
  ["fanggao-emergency", "方高坪物资点", "emergency", "fanggaoping", 114.974, 30.584, "warning"],
  ["zonglu-emergency", "总路咀救援站", "emergency", "zongluzui", 115.105, 30.635, "normal"],
  ["huilong-reservoir", "回龙山塘坝", "reservoir", "huilongshan", 114.974, 30.669, "normal"],
  ["macheng-dike", "马曹庙河堤", "embankment", "macheng", 115.052, 30.611, "normal"],
];

export const points = Object.freeze(pointSeeds.map(([id, name, type, regionId, lng, lat, status], index) => ({
  id, name, type, regionId, lng, lat, status,
  metric: type === "reservoir" ? `水位 ${(42.1 + index / 10).toFixed(1)}m` : `在线率 ${96 + index % 4}%`,
  updatedAt: "刚刚更新", cameraId: `camera-${index % 8 + 1}`,
})));

export const cameras = Object.freeze(Array.from({ length: 8 }, (_, i) => ({
  id: `camera-${i + 1}`, name: ["白莲河坝前", "牛车河溢洪道", "江北堤防", "张湾泵站", "但店河道", "龙王山林区", "团风闸口", "淋山河堤段"][i],
  group: ["reservoir", "reservoir", "embankment", "pump", "flood", "fire", "embankment", "emergency"][i],
  regionId: regionSeeds[i % regionSeeds.length][0], status: i === 5 ? "warning" : "online",
  src: `assets/videos/water-0${i % 3 + 1}.mp4`,
})));

export const topics = Object.freeze([
  { id: "overview", name: "总览", layerIds: layers.map(({ id }) => id) },
  { id: "water", name: "水利工程", layerIds: ["reservoir", "embankment", "pump"] },
  { id: "flooding", name: "山洪预警", layerIds: ["flood", "reservoir", "emergency"] },
  { id: "forest", name: "森林防火", layerIds: ["fire", "emergency"] },
  { id: "supply", name: "安全引水", layerIds: ["reservoir", "pump"] },
  { id: "weather", name: "天气盒子", layerIds: layers.map(({ id }) => id) },
]);

export function createInitialState() {
  return {
    activeTopic: "overview", selectedRegionId: null, selectedPointId: null,
    visibleLayerIds: layers.filter((item) => item.defaultVisible).map(({ id }) => id),
    cameraGroup: "all", expandedCameraId: null, basemapStatus: "loading",
  };
}
