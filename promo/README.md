# Snake Online 宣传页

`promo/` 是独立于游戏服务端的纯静态宣传页，可直接部署到任意静态托管或虚拟主机（如 Dewlance 免费虚拟主机、GitHub Pages、Cloudflare Pages）。

## 目录

```
promo/
├── index.html              # 单文件页面（样式和切换脚本均内联）
├── assets/
│   ├── i18n.js             # 多语言文案（英/简中/繁中/日/韩/西/法/德）
│   ├── favicon.svg         # 站点图标
│   ├── promo.mp4           # 中文版实机演示视频（约 19 秒）
│   ├── promo-poster.jpg    # 中文版视频封面
│   ├── promo-en.mp4        # 英文版实机演示视频
│   └── promo-poster-en.jpg # 英文版视频封面
└── README.md
```

## 多语言

- 默认显示英文；右上角语言选择器可切换 8 种语言，选择结果会记在浏览器本地。
- 也可用 `?lang=zh-CN`、`?lang=ja`、`?lang=en` 等 URL 参数直接指定语言。
- 修改文案只需编辑 `assets/i18n.js`，所有语言使用同一组 key。

## 部署到虚拟主机 / 静态托管

1. 将 `promo/` 目录内的 `index.html` 和 `assets/` 整个上传到网站根目录（DirectAdmin 通常是 `public_html/`）。
2. 把域名解析到主机提供的地址，等待 DNS 生效并开启 SSL。
3. 访问域名即可，无需安装依赖、无需构建。

## 本地预览

```bash
cd promo
python3 -m http.server 8080
# 打开 http://localhost:8080
```

## 说明

- 页面不依赖外部字体、CDN 或框架，离线环境也能正常显示。
- “立即开玩”和下载按钮指向线上站点 `https://snake-online.us.ci/`；如果主站域名变更，批量替换 `index.html` 中的该域名即可。
- 视频和封面来自仓库 `ha-redis` 分支的 `dist/promo.mp4` 与 `dist/promo-poster.jpg`，保持与游戏内实际界面一致。
