let viewerGlobal;
let dangerList = [];
let dangerHandler = null;
let isAddDanger = false;

// 三级风险配置：正常(绿)、警告(橙)、危险(红)
const RISK_CONFIG = [
    { name: "正常", color: Cesium.Color.GREEN, icon: "https://cdn-icons-png.flaticon.com/512/1828/1828843.png" },
    { name: "警告", color: Cesium.Color.ORANGE, icon: "https://cdn-icons-png.flaticon.com/512/1828/1828884.png" },
    { name: "危险", color: Cesium.Color.RED, icon: "https://cdn-icons-png.flaticon.com/512/1828/1828919.png" }
];
// 默认：危险（红色）
let currentRiskLevel = 2;

function initModule4(viewer) {
    viewerGlobal = viewer;
    bindBtn();
}

function bindBtn() {
    // 1. 切换宿舍楼模型 显示/隐藏
    document.getElementById("toggleBuilding").onclick = function () {
        let building = viewerGlobal.entities.values.find(e => e.name === "八栋宿舍楼");
        if (building) {
            building.show = !building.show;
            this.innerText = building.show ? "隐藏模型" : "显示模型";
        }
    };

    // 2. 隐藏消防设施
    document.getElementById("toggleFireHide").onclick = function () {
        let fireArr = window.fireEntities;
        if (!fireArr || fireArr.length === 0) {
            alert("请先点击【显示消防设施】");
            return;
        }
        fireArr.forEach(item => {
            item.show = false;
        });
    };

    // 3. 添加/停止 隐患点（核心修复）
    document.getElementById("addDanger").onclick = function () {
        // 先销毁旧事件，防止叠加
        if (dangerHandler) {
            dangerHandler.destroy();
            dangerHandler = null;
        }

        if (isAddDanger) {
            // 退出添加模式
            isAddDanger = false;
            this.innerText = "添加隐患点";
            return;
        }

        // 进入添加模式
        isAddDanger = true;
        this.innerText = "停止添加";

        dangerHandler = new Cesium.ScreenSpaceEventHandler(viewerGlobal.scene.canvas);
        dangerHandler.setInputAction(function (move) {
            // 兼容地形+模型拾取，保证一定拿到坐标
            let ray = viewerGlobal.camera.getPickRay(move.position);
            let worldPos = viewerGlobal.scene.globe.pick(ray, viewerGlobal.scene);
            if (!worldPos) {
                worldPos = viewerGlobal.scene.pickPosition(move.position);
            }
            if (!worldPos) return;

            // 获取当前选中风险样式
            let risk = RISK_CONFIG[currentRiskLevel];
            let ent = viewerGlobal.entities.add({
                position: worldPos,
                billboard: {
                    image: risk.icon,
                    width: 32,
                    height: 32,
                    color: risk.color,
                    verticalOrigin: Cesium.VerticalOrigin.BOTTOM
                },
                label: {
                    text: risk.name,
                    font: "13px Arial",
                    fillColor: risk.color,
                    outlineColor: Cesium.Color.BLACK,
                    outlineWidth: 2,
                    pixelOffset: new Cesium.Cartesian2(0, -40)
                }
            });
            dangerList.push(ent);
        }, Cesium.ScreenSpaceEventType.LEFT_CLICK);
    };

    // 4. 清除所有隐患点
    document.getElementById("clearDanger").onclick = function () {
        dangerList.forEach(item => {
            viewerGlobal.entities.remove(item);
        });
        dangerList = [];
    };
}

window.initModule4 = initModule4;