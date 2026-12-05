# Containers (Android)

多容器浏览器的容器管理界面。每个容器使用系统 WebView 的独立 Profile（cookie 和存储互相隔离），点击容器或 Start 即可打开。需要手机 WebView 支持 Profile API，否则容器不会打开。
每个容器是一个小浏览器：多标签、书签、历史、下载、电脑版、页面内查找。每个容器有自己的随机种子，Canvas、音频、元素尺寸、设备档案都由种子派生，不同容器互不相同，同一容器每次相同。设备档案是一组配套的 WebGL 显卡型号、CPU 核数和内存，种子只选一个档案，三者不会互相矛盾。

容器设置里每一项都可以单独开关：Canvas、Audio、Element size、Hardware（核数、内存、显卡）、Worker（默认开）、Do Not Track、WebRTC（Allow、Filter、Block）。改完设置后重新进入容器生效。

Worker：打开时，`new Worker` 和 `new SharedWorker` 会被包装，Worker 里的时区、语言、核数、内存与主线程一致，普通 Worker 和模块 Worker 都支持。网站的 CSP 不允许 blob: Worker 时，包装会被拦住，这类网站要在容器设置里把 Worker 关掉。Service Worker 不处理。

WebRTC：Filter 只保留 relay 和 .local 候选，去掉公网和局域网地址，不是密不透风，通话类网站通常会因此连不上。Block 直接去掉 RTCPeerConnection。

Client Hints：请求头和 JS 里的品牌、平台版本、型号一起改，品牌为 Google Chrome，型号固定为 K，不暴露真机型号。需要 WebView 支持 USER_AGENT_METADATA，不支持时只改 JS 部分。

电脑版：保持手机硬件，只改 UA、平台和视口。开启后页面视口固定为 1280 宽并允许双指缩放。
删除容器时，它的文件夹（配置、书签、历史、下载记录）和 WebView Profile 一起删除；下载的文件在系统“下载”目录里，不会被删。启动时、容器关闭时、系统空闲时都会核对并清掉没有对应容器的 Profile。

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
  内含 `config.json`、`bookmarks.json`、`history.json`、`downloads.json`。`id` 只在内部使用，永不复用；
  界面上显示的编号是 `slot`，取当前最小的空闲正整数。
- `data/Entry.kt`：书签、历史、下载记录的存取。
- `data/Presets.kt`：国家、语言、时区预设（来自桌面版）。
- `ContainerRuntime.kt`：记录哪些容器已打开。每个容器是独立的 Activity 和任务，在最近任务里各占一项。
- `ContainerActivity.kt`：容器页面（地址栏、多标签、菜单、查找栏），时区、语言、UA、定位在这里生效。
- `RowDialog.kt`：标签、书签、历史、下载共用的列表对话框。
- `Downloader.kt`：带该容器 cookie 和 UA 下载，保存到系统“下载”目录；`data:` 在本地解码，`blob:` 由页面脚本分块读出再交给本地保存。
- `Profiles.kt`：容器对应的 WebView Profile（名称 `c<id>`）；`purge` 删除所有没有对应容器的 Profile。
- `CleanupService.kt`：设备空闲时再清理一次。
- `Spoof.kt`、`assets/spoof.js`：UA、Client Hints、语言、时区、指纹的注入。`spoof.js` 是一个函数，同一份代码也会被写进 Worker 脚本里运行。
- `Shortcut.kt`：主屏幕快捷方式的添加与失效。
- `ui/`：列表、表单、选择器、按钮和主题（Element Plus 风格：白底、细边框、4dp 圆角）。
- `App.kt`：页面切换。

## 暂时没有的字段
代理：WebView 的代理是整个应用共用的，没法按容器设置。
语音列表：只能过滤不能凭空造，价值小，没有做。
DNT：只改 `navigator.doNotTrack`，请求头改不了。
Accept-Language 请求头和界面语言：只设置了进程默认语言，是否生效要在真机上用请求头回显页确认。
blob: 下载依赖页面能 fetch 该 blob，页面 CSP 禁止时会失败。
