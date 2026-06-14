// 模块五 空间分析与模拟（仅保留距离测量，已删除面积功能）
let viewer = window.viewer;

// 全局变量
let measureHandler = null;
let pts = [];
let lines = [];
let labels = [];
let curType = "";

// 获取点击坐标
function getClickPos(evt) {
    let pos = viewer.scene.pickPosition(evt.position);
    if (!Cesium.defined(pos)) {
        let ray = viewer.camera.getPickRay(evt.position);
        pos = viewer.scene.globe.pick(ray, viewer.scene);
    }
    return pos;
}

// 笛卡尔坐标 转 经纬度+高程（补全原代码缺失方法）
function toLonLat(cartesian) {
    const cartographic = Cesium.Cartographic.fromCartesian(cartesian);
    return {
        lon: Cesium.Math.toDegrees(cartographic.longitude),
        lat: Cesium.Math.toDegrees(cartographic.latitude),
        height: cartographic.height
    };
}

// 清空图形、监听、数组
function clearAllDraw() {
    if (measureHandler) {
        try { measureHandler.destroy(); } catch (e) {}
        measureHandler = null;
    }
    curType = "";
    pts.forEach(e => { if (viewer.entities.contains(e)) viewer.entities.remove(e); });
    lines.forEach(e => { if (viewer.entities.contains(e)) viewer.entities.remove(e); });
    labels.forEach(e => { if (viewer.entities.contains(e)) viewer.entities.remove(e); });
    pts = [];
    lines = [];
    labels = [];
    let btnDist = document.getElementById("btnDist");
    if(btnDist) btnDist.innerText = "距离测量", btnDist.style.background = "#1677ff";
}

// 距离测量按钮
document.getElementById("btnDist").addEventListener("click", function () {
    clearAllDraw();
    curType = "dist";
    this.innerText = "测量中";
    this.style.background = "#ff4d4f";

    measureHandler = new Cesium.ScreenSpaceEventHandler(viewer.scene.canvas);
    measureHandler.setInputAction(function (e) {
        let pos = getClickPos(e);
        if (!pos) return;

        let pEnt = viewer.entities.add({
            position: pos,
            point: { pixelSize: 6, color: Cesium.Color.BLUE }
        });
        pts.push(pEnt);

        if (pts.length >= 2) {
            let p0 = pts[pts.length - 2].position.getValue(Cesium.JulianDate.now());
            let lineEnt = viewer.entities.add({
                polyline: { positions: [p0, pos], width: 3, material: Cesium.Color.CYAN }
            });
            lines.push(lineEnt);

            let dis = Cesium.Cartesian3.distance(p0, pos).toFixed(2);
            let mid = Cesium.Cartesian3.lerp(p0, pos, 0.5, new Cesium.Cartesian3());
            let labEnt = viewer.entities.add({
                position: mid,
                label: {
                    text: dis + " m",
                    font: "16px bold sans-serif",
                    fillColor: Cesium.Color.WHITE,
                    outlineColor: Cesium.Color.BLACK,
                    outlineWidth: 3,
                    disableDepthTestDistance: Number.POSITIVE_INFINITY
                }
            });
            labels.push(labEnt);
        }
    }, Cesium.ScreenSpaceEventType.LEFT_CLICK);
});

// 结束测量按钮
document.getElementById("btnStop").addEventListener("click", function () {
    if (curType === "dist" && pts.length >= 2) {
        let lastDis = labels[labels.length - 1].label.text.getValue(Cesium.JulianDate.now());
    }
    // 2秒后清空
    setTimeout(() => clearAllDraw(), 2000);
});

// 清除绘制按钮
document.getElementById("btnClearDraw").addEventListener("click", function(){
    clearAllDraw();
});

// ========== 逃生路径（保留原代码不变） ==========
let pathPoints = [], pathLine = null, pathHandler = null;
document.getElementById('btnPath').addEventListener('click', function () {
    clearPath();
    this.innerText = '停止选择';
    this.style.background = '#ff4d4f';
    pathHandler = new Cesium.ScreenSpaceEventHandler(viewer.canvas);
    pathHandler.setInputAction(e => {
        const pos = getClickPos(e);
        if (!pos) return;
        pathPoints.push(pos);
        viewer.entities.add({ position: pos, point: { pixelSize: 8, color: Cesium.Color.RED } });
        if (pathPoints.length === 2) {
            pathHandler.destroy();
            pathLine = viewer.entities.add({
                polyline: { positions: pathPoints, material: Cesium.Color.RED, width: 5 },
                label: { position: Cesium.Cartesian3.lerp(pathPoints[0], pathPoints[1], 0.5, new Cesium.Cartesian3()), text: '最短逃生路径', font: '14px sans-serif', fillColor: Cesium.Color.RED }
            });
            this.innerText = '最短逃生路径';
            this.style.background = '#1677ff';
        }
    }, Cesium.ScreenSpaceEventHandler.LEFT_CLICK);
});
document.getElementById('btnClearPath').addEventListener('click', () => {
    if (pathHandler) pathHandler.destroy();
    pathPoints.forEach(pos => viewer.entities.values.forEach(e => {
        if (e.position && Cesium.Cartesian3.equals(e.position.getValue(Cesium.JulianDate.now()), pos)) viewer.entities.remove(e);
    }));
    pathPoints = [];
    if (pathLine) viewer.entities.remove(pathLine);
    document.getElementById('btnPath').innerText = '最短逃生路径';
    document.getElementById('btnPath').style.background = '#1677ff';
});

// ========== 火灾模拟【优化版：范围缩小 + 扩散自然 + 逻辑完善】 ==========
let fireHandler = null;
let fireCenter = null, fireCircle = null, fireTimer = null, fireRadius = 0;
// 核心参数：缩小最大范围、降低扩散速度
const MAX_RADIUS = 25;   // 最大蔓延半径（25，范围大幅缩小）
const STEP = 0.4;        // 扩散步长（ 0.4，蔓延更平缓）

// 完整重置火灾
function resetFire() {
    if (fireTimer) {
        clearInterval(fireTimer);
        fireTimer = null;
    }
    if (fireHandler) {
        fireHandler.destroy();
        fireHandler = null;
    }
    if (fireCircle) {
        viewer.entities.remove(fireCircle);
        fireCircle = null;
    }
    if (fireCenter) {
        viewer.entities.values.forEach(e => {
            if (e.position && Cesium.Cartesian3.equals(e.position.getValue(Cesium.JulianDate.now()), fireCenter)) {
                viewer.entities.remove(e);
            }
        });
        fireCenter = null;
    }
    fireRadius = 0;
    const btn = document.getElementById('btnFireSim');
    if(btn){
        btn.innerText = '火灾范围模拟';
        btn.style.background = '#1677ff';
    }
}

// 绘制火灾蔓延区域
function drawFireCircle(center, radius) {
    if (fireCircle) viewer.entities.remove(fireCircle);
    let positions = [], count = 60;
    const ll = toLonLat(center);
    for (let i = 0; i <= count; i++) {
        const angle = (i / count) * Math.PI * 2;
        const newLon = ll.lon + (radius / 111000) * Math.cos(angle);
        const newLat = ll.lat + (radius / 111000) * Math.sin(angle);
        positions.push(Cesium.Cartesian3.fromDegrees(newLon, newLat, ll.height));
    }
    // 色彩渐变模拟真实火势：中心明火红 → 中层高温橙 → 外围烟气黄
    let color;
    if (radius < MAX_RADIUS * 0.3) {
        color = Cesium.Color.RED.withAlpha(0.6);    // 起火核心区
    } else if (radius < MAX_RADIUS * 0.7) {
        color = Cesium.Color.ORANGE.withAlpha(0.5);  // 高温蔓延区
    } else {
        color = Cesium.Color.YELLOW.withAlpha(0.3);  // 外围烟气区
    }
    fireCircle = viewer.entities.add({
        polygon: {
            hierarchy: new Cesium.PolygonHierarchy(positions),
            material: color,
            clampToGround: true  // 贴地显示，更贴合场景
        }
    });
}

// 火灾模拟点击事件
document.getElementById('btnFireSim').addEventListener('click', function () {
    resetFire();
    this.innerText = '选择起火点';
    this.style.background = '#ff4d4f';

    fireHandler = new Cesium.ScreenSpaceEventHandler(viewer.canvas);
    fireHandler.setInputAction(e => {
        const pos = getClickPos(e);
        if (!pos) return;
        fireHandler.destroy();
        fireCenter = pos;
        // 标记起火原点
        viewer.entities.add({
            position: fireCenter,
            point: { pixelSize: 12, color: Cesium.Color.DARKRED }
        });

        fireRadius = 0;
        // 启动火势向外连续蔓延
        fireTimer = setInterval(() => {
            fireRadius += STEP;
            if (fireRadius > MAX_RADIUS) {
                clearInterval(fireTimer);
                fireTimer = null;
                this.innerText = '火灾范围模拟';
                this.style.background = '#1677ff';
                return;
            }
            drawFireCircle(fireCenter, fireRadius);
        }, 30);
    }, Cesium.ScreenSpaceEventHandler.LEFT_CLICK);
});

// 重置火灾按钮
document.getElementById('btnResetFire').addEventListener('click', resetFire);