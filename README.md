# 织构设计器 Weave Draft Android

一个面向安卓手机和平板的织物组织结构设计原型。项目目标是把机织组织设计、织机运动模拟、布面预览和移动端学习工具结合起来，让用户在手机上理解和编辑 `threading + tie-up + treadling = drawdown` 的织物组织逻辑。

## 项目状态

当前版本：`v0.6`

这是一个可运行的开源原型，包含：

- Material Design 3 风格移动端界面
- 平纹、斜纹、缎纹、山形斜纹、破斜纹模板
- 穿综图 `threading`、纹板图 `tie-up`、踏纬图 `treadling`、组织效果图 `drawdown`
- 彩色布面预览和浮长检查
- 经纱/纬纱两色选择
- JSON / WIF 导入导出
- 照片抽象成组织结构的实验功能
- 可旋转三维织机动画：综框、综丝眼、经纱穿综、梭子引纬、筘打纬、同步布面
- APK 内 WebView 离线运行，不依赖服务器

## 快速使用

### 方式一：安装 APK

在 `release/` 目录中找到：

```text
release/织构设计器-v0.6.apk
```

复制到安卓手机后点击安装。若系统提示未知来源，需要允许文件管理器安装应用。

### 方式二：直接打开 HTML

在浏览器中打开：

```text
release/织构设计器-单文件版.html
```

或开发模式打开：

```text
web/index.html
```

## 设计图怎么看

织物组织设计区由四部分组成：

- 左上角：`tie-up`，纹板图，表示踏板和综框的连接关系。
- 上方横向区域：`threading`，穿综图，表示每根经纱穿在哪一片综框上。
- 左侧竖向区域：`treadling`，踏纬图，表示每一纬踩哪个踏板。
- 右下大图：`drawdown`，最终组织效果图，由前三者实时计算。

三者关系：

```text
threading + tie-up + treadling = drawdown
```

## 目录结构

```text
web/                         浏览器/PWA 原型源码
android/app/                 Android WebView 包装层
release/                     已构建 APK 和单文件 HTML
docs/                        开发文档
NOTICE                       署名说明
LICENSE                      开源协议
```

## 开源和署名

本项目以 Apache License 2.0 开源。你可以学习、修改、转载和二次开发，但请保留本项目的版权声明和 `NOTICE` 署名信息。

如果转载、二次制作、打包发布、课程展示或商业化改造，请注明：

```text
基于“织构设计器 Weave Draft Android”开源项目二次开发。
项目发起人来自安徽工程大学，2023 年毕业。
```

## 开发文档

详细开发说明见：

- [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md)
- [docs/USER_GUIDE.md](docs/USER_GUIDE.md)

---

项目发起人：来自安徽工程大学，2023 年毕业。
