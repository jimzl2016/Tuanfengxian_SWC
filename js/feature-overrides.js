export const irrigationLayer = { id: "irrigation", name: "灌区", icon: "灌", color: "#17a6b8", defaultVisible: true };
export const irrigationPoints = [
  { id: "jushui-irrigation", name: "举水灌区监控", type: "irrigation", regionId: "tuanfeng", lng: 114.905, lat: 30.655, status: "normal", metric: "在线率 98%", updatedAt: "刚刚更新", cameraId: "camera-1", cameraType: "bullet" },
  { id: "xiangshuitan-irrigation", name: "响水潭灌区监控", type: "irrigation", regionId: "huilongshan", lng: 114.978, lat: 30.684, status: "normal", metric: "在线率 99%", updatedAt: "刚刚更新", cameraId: "camera-2", cameraType: "dome" },
  { id: "bahe-irrigation", name: "巴河灌区监控", type: "irrigation", regionId: "zongluzui", lng: 115.086, lat: 30.647, status: "warning", metric: "在线率 96%", updatedAt: "刚刚更新", cameraId: "camera-5", cameraType: "bullet" },
];
export const cameraGroups = ["全部", "举水监控", "响水潭水库", "龙潭河水库", "冯家墩泵站", "巴河监控", "五桂河监控"];
