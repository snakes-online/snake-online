#!/usr/bin/env node
// 把 bot/qtable.json 打包成浏览器能直接 <script> 的 dist/pai-table.js
// 用法：node tools/pack-qtable.js
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const raw = JSON.parse(fs.readFileSync(path.join(root, 'bot', 'qtable.json'), 'utf8'));
const out = '/* 自动生成，别手改：node tools/pack-qtable.js（来源 bot/qtable.json） */\n' +
  'window.PAI_TABLE = ' + JSON.stringify({ v: raw.v || 1, keys: raw.keys, vals: raw.vals }) + ';\n';
fs.writeFileSync(path.join(root, 'dist', 'pai-table.js'), out);
console.log('dist/pai-table.js', (out.length / 1024).toFixed(1) + 'KB', '状态数', raw.keys.length);
