// GitHub Pages 版的后端地址（静态托管只能放前端，后端要另外跑）
// 注意：Pages 是 https 页面，浏览器不允许它请求 http:// 的后端（Mixed Content）。
// 所以这里填的必须是 https 地址；想临时换：在地址后面加 ?api=https://你的域名 即可。
window.SNAKE_BACKEND = 'https://snake-online.us.ci';
window.SNAKE_STATIC = true;   // 静态托管：不改地址栏，避免 /play/xxx 刷新 404
