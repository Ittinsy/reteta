# Containers (Android)

多容器浏览器的容器管理界面。每个容器使用系统 WebView 的独立 Profile（cookie 和存储互相隔离），点击容器或 Start 即可打开。需要手机 WebView 支持 Profile API，否则容器不会打开。

## 运行
1. 用 Android Studio 打开本文件夹（Open，选 Containers 目录）。
2. 等待 Gradle 同步。首次会自动下载 Gradle 8.9 和 Android SDK 35，按提示安装即可。
   如果提示升级 Android Gradle Plugin，可以接受。
3. 手机开启开发者选项和 USB 调试并连接电脑（或使用模拟器），点击 Run。
   Android Studio 会自动编译并安装，不需要手动打包。

## 没有 Android Studio：用 GitHub Actions 构建
1. 把本文件夹里的所有内容（包括隐藏的 `.github`）上传到一个 GitHub 仓库的根目录，
   也就是 `settings.gradle.kts` 要在仓库最外层。
2. 打开仓库的 Actions 页面，选 Build APK，点 Run workflow（之后每次 push 也会自动构建）。
3. 构建完成后，在该次运行页面底部的 Artifacts 里下载 `containers-debug-apk`，解压得到 apk，
   传到手机安装（需要允许安装未知来源应用）。
4. 如果失败，打开日志，把红色报错贴出来。

## 结构
- `data/Container.kt`、`ContainerStore.kt`：容器数据。每个容器是 `files/containers/<id>/` 文件夹，
  内含 `config.json` 和预留给内核的 `profile/`。
- `data/Presets.kt`：国家、语言、时区预设（来自桌面版）。
- `ContainerRuntime.kt`：记录哪些容器已打开。每个容器是独立的 Activity 和任务，在最近任务里各占一项。
- `ContainerActivity.kt`：容器页面（地址栏 + WebView），时区、语言、UA、定位在这里生效。
- `Profiles.kt`：容器对应的 WebView Profile（名称 `c<id>`）；删除容器时清除其数据。
- `Spoof.kt`、`assets/spoof.js`：UA 与语言、时区的注入。
- `Shortcut.kt`：主屏幕快捷方式的添加与失效。
- `ui/`：列表、表单、选择器、按钮和主题（Element Plus 风格：白底、细边框、4dp 圆角）。
- `App.kt`：页面切换。

## 暂时没有的字段
CPU 核数、GPU、语音列表、种子、界面语言、DNT、WebRTC、代理：
WebView 里没有对应项，或者是否能按容器设置还需要验证。
