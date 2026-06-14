// ====================== 消防设施模块（最终无错版）========================
let fireViewer;
let fireEntities = [];
let fireShowed = false;

// 固定经纬度
const LEFT_EXTINGUISHER  = { lon: 102.848715, lat: 24.862240 };
const RIGHT_EXTINGUISHER = { lon: 102.848826, lat: 24.861703 };
const ALARM             = { lon: 102.848829, lat: 24.862002 };
const HYDRANT            = { lon: 102.848844, lat: 24.861965 };

// 楼层高度
const FLOOR_GROUND_HEIGHT = {
    1: 3.60,  2: 7.24,  3: 10.84,  4: 14.51,  5: 18.10
};

// 本地SVG图标（不依赖外网图片，100%显示）
const ICON_SVG = {
    extinguisher: 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjgiIGhlaWdodD0iMjgiIHZpZXdCb3g9IjAgMCAyOCAyOCI+PHBhdGggZmlsbD0iIzJCMzM1MCIgZD0iTTE0IDRDOS41OCA0IDYgNy41OCA2IDEyczMuNTggOSA5IDkgOS0zLjU4IDktOS0zLjU4LTktOS05ek0xNCAxN2MtMi4yMSAwLTQtMS43OS00LTRzMS43OS00IDQtNCA0IDEuNzkgNCA0LTEuNzkgNC00IDR6Ii8+PC9zdmc+',
    alarm: 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjgiIGhlaWdodD0iMjgiIHZpZXdCb3g9IjAgMCAyOCAyOCI+PHBhdGggZmlsbD0iI0YwMDAwMCIgZD0iTTEyIDJoNHY0aC00ek00IDEydjRoMTZ2LTR6bTQgOGg4djRoLTR2LTRoLTR6Ii8+PC9zdmc+',
    hydrant: 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjgiIGhlaWdodD0iMjgiIHZpZXdCb3g9IjAgMCAyOCAyOCI+PHBhdGggZmlsbD0iIzAwNjRGRiIgZD0iTTE0IDRDOC40OCA0IDQgOC40OCA0IDE0czQuNDggMTAgMTAgMTAgMTAtNC40OCAxMC0xMFMxOS41MiA0IDE0IDR6bTAgMThjLTQuNDEgMC04LTMuNTktOC04czMuNTktOCA4LTggOCAzLjU5IDggOC0zLjU5IDgtOCA4eiIvPjwvc3Zn+'
};

// 生成点位
function getFloorFirePoints(floor) {
    const groundH = FLOOR_GROUND_HEIGHT[floor];
    const displayFloor = floor + 1;
    const points = [];
    const pointConfig = [
        { ...LEFT_EXTINGUISHER, type: "extinguisher" },
        { ...ALARM, type: "alarm" },
        { ...HYDRANT, type: "hydrant" },
        { ...RIGHT_EXTINGUISHER, type: "extinguisher" }
    ];
    pointConfig.forEach((config) => {
        const typeNames = { extinguisher: "干粉灭火器", alarm: "火灾报警器", hydrant: "室内消防栓" };
        const shortNames = { extinguisher: "灭火器", alarm: "报警器", hydrant: "消防栓" };
        points.push({
            lon: config.lon, lat: config.lat, height: groundH,
            type: config.type,
            name: `${displayFloor}楼${shortNames[config.type]}`,
            info: `楼层：${displayFloor}楼\n高度：${groundH}m\n类型：${typeNames[config.type]}`
        });
    });
    return points;
}

// 楼层联动显隐
function updateFireDisplay(sliderValue) {
    const targetFloor = Number(sliderValue);
    fireEntities.forEach(entity => {
        entity.show = (entity.displayFloor === targetFloor);
    });
}

// 初始化
function initFireModule(viewer) {
    fireViewer = viewer;
    const floorMinSlider = document.getElementById('floorMinSlider');
    floorMinSlider.addEventListener('input', function () {
        if (!fireShowed) return;
        updateFireDisplay(this.value);
    });
}

// 显示消防设施（核心修复）
function showFirePoint() {
    if (fireShowed) {
        alert("消防设施已显示");
        return;
    }
    fireShowed = true;

    for (let floor = 1; floor <= 5; floor++) {
        const points = getFloorFirePoints(floor);
        const displayFloor = floor + 1;
        points.forEach(item => {
            const entity = fireViewer.entities.add({
                floor: floor,
                displayFloor: displayFloor,
                position: Cesium.Cartesian3.fromDegrees(item.lon, item.lat, item.height),
                billboard: {
                    image: ICON_SVG[item.type],
                    width: 28, height: 28,
                    verticalOrigin: Cesium.VerticalOrigin.BOTTOM
                },
                label: {
                    text: item.name,
                    font: "12px Arial",
                    fillColor: Cesium.Color.WHITE,
                    outlineColor: Cesium.Color.BLACK,
                    outlineWidth: 2,
                    pixelOffset: new Cesium.Cartesian2(0, -32)
                }
            });
            fireEntities.push(entity);
        });
    }

    fireEntities.forEach(e => e.show = true);
    window.fireEntities = fireEntities;
    alert("已加载 2~6 楼消防设施，拖动楼层滑块即可切换！");
}

// 清除
function clearFirePoint() {
    if (fireEntities.length === 0) {
        alert("无消防设施可清除");
        return;
    }
    fireEntities.forEach(e => fireViewer.entities.remove(e));
    fireEntities = [];
    window.fireEntities = [];
    fireShowed = false;
    alert("已清除所有消防设施");
}

window.initFireModule = initFireModule;
window.showFirePoint = showFirePoint;
window.clearFirePoint = clearFirePoint;