# Starlit Pines

denglizi 的交互式圣诞树。松枝后方的 B1 灯影缓缓流动，双击鼠标右键可以把树散成带有碎银流星的银河。

[打开圣诞树](https://starlit-pines-wechat-denglizi.biggersmile16.chatgpt.site/) · [微信贺卡](https://starlit-pines-wechat-denglizi.biggersmile16.chatgpt.site/wechat/index.html)

手机上单指旋转、双指缩放，点右上角可以切换银河。底部「松针调色」可分别调整树底和树梢。微信贺卡会先显示从实际场景渲染的树景，兼容的浏览器可以点进三维场景。

## 本地运行

在包含 `package.json` 的目录，使用 Node.js 22.12 或更新版本运行以下命令。

```sh
npm ci
npm run dev
```

`npm run build` 生成可部署于域名根路径的 `dist/`。摄像头手势需要 HTTPS 或 localhost，以及用户主动授权。

## 素材

树形背景使用 [Annie Spratt 的灯影摄影](https://unsplash.com/photos/EFp9UmGeJ6w)。模型、纹理与字体的署名和许可见 [装饰制作说明](public/ornaments/selected-credits.txt)、[素材库](public/materials/) 和 [字体许可](public/fonts/OFL.txt)。
