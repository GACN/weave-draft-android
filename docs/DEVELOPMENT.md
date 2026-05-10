# 开发文档

## 1. 技术架构

本项目分为两层：

```text
web/          核心应用，HTML/CSS/JavaScript/Canvas 实现
android/app/  Android WebView 包装层
release/      构建好的 APK 和单文件 HTML
```

核心逻辑全部在 `web/app.js` 中，Android APK 只是把单文件 HTML 放入 WebView 离线运行。

## 2. 核心数据结构

一个组织设计包含：

```text
shafts       综框数
 treadles    踏板数
ends         经纱根数
picks        纬纱根数
threading    穿综：每根经纱属于哪片综框
treadling    踏纬：每一纬踩哪个踏板
tieUp        纹板：踏板和综框的连接关系
warpColors   经纱颜色
weftColors   纬纱颜色
drawOverride 照片抽象/提花式直接组织矩阵
```

## 3. Drawdown 计算

传统踏板模式：

```text
for each pick:
    treadle = treadling[pick]
    liftedShafts = tieUp[treadle]
    for each warp end:
        shaft = threading[end]
        drawdown[pick][end] = liftedShafts[shaft]
```

`true` 表示经纱在上，`false` 表示纬纱在上。

## 4. 三维织机动画逻辑

动画阶段：

1. Shedding：综框升降，形成梭口。
2. Picking：梭子带纬纱穿过梭口。
3. Beat-up：筘向织口运动，把新纬推紧。
4. Cloth forming：右侧布面增加一纬。

v0.6 的三维模型包含：

- 矩形综框
- 简化综丝眼
- 经纱穿过综丝眼
- 梭子在筘前方运动
- 筘打纬
- 同步布面预览

## 5. 重新打包 APK

当前 Termux 环境使用：

- `javac`
- `dx`
- `aapt2`
- `zipalign`
- `apksigner`
- Android platform jar

打包流程大致为：

```sh
# 1. 生成单文件 HTML 到 android/app/assets/index.html
# 2. javac 编译 MainActivity.java
# 3. dx 生成 classes.dex
# 4. aapt2 link 生成 unsigned.apk
# 5. zip 加入 classes.dex
# 6. zipalign 对齐
# 7. apksigner 签名
```

后续建议迁移到标准 Gradle Android 项目，便于持续维护和 GitHub Actions 自动构建。

## 6. 后续开发方向

- 更精细的 WebGL 织机模型
- WIF 标准兼容性增强
- 多色纱线和纱线库
- 浮长修正建议
- 照片转组织的更多算法：平纹/斜纹/缎纹区域映射、浮长约束、色彩量化
- 平板/桌面版布局优化

## 7. 署名要求

本项目开源，但转载、二次开发、打包发布、课程展示或商业化改造时，请保留 `NOTICE` 中的署名信息：

```text
基于“织构设计器 Weave Draft Android”开源项目二次开发。
项目发起人来自安徽工程大学，2023 年毕业。
```
