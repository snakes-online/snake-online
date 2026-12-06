#!/usr/bin/env bash
# 一条命令把 dist/ 同步到 GitHub Pages 仓库并推送
# 用法：./sync-site.sh ["提交说明"]
set -euo pipefail

SRC="$HOME/snake-online/dist"
DST="$HOME/snake-site"
MSG="${1:-同步网页版：$(date '+%Y-%m-%d %H:%M')}"

[ -d "$SRC" ] || { echo "找不到 $SRC"; exit 1; }
[ -d "$DST/.git" ] || { echo "找不到站点仓库 $DST"; exit 1; }

# 需要同步的静态文件（要加新文件就往这里补一行）
FILES=(
  index.html play.html mobile.html
  style.css mobile.css
  game.js mobile.js i18n.js lang-late.js shop.js groups.js route.js richtext.js
  bgm.mp3 favicon.png terms.html qr.html snake-ext.js
  贪吃蛇.dmg 贪吃蛇-win64.zip 贪吃蛇.deb 贪吃蛇.apk 贪吃蛇-unsigned.ipa 联机贪吃蛇.sb3
)

for f in "${FILES[@]}"; do
  [ -f "$SRC/$f" ] && cp "$SRC/$f" "$DST/$f"
done

# 站点版两处特殊处理（Pages 在子路径/根路径都能用）
python3 - "$DST" <<'PY'
import sys, pathlib
dst = pathlib.Path(sys.argv[1])
old_base = '<script>if(location.protocol!=="file:"){var b=document.createElement("base");b.href="/";document.head.appendChild(b);}</script>'
new_base = '<script>if(location.protocol!=="file:"){var b=document.createElement("base");b.href="./";document.head.appendChild(b);}</script>'
for name in ('play.html', 'mobile.html'):
    p = dst / name
    s = p.read_text(encoding='utf-8')
    s = s.replace(old_base, new_base)
    if 'config.js' not in s:
        s = s.replace('<script src="i18n.js', '<script src="config.js"></script>\n<script src="i18n.js', 1)
    p.write_text(s, encoding='utf-8')

# 首页的「立即玩」原来指向 /play/login，Pages 没有服务器重写，改成直接的文件名
p = dst / 'index.html'
s = p.read_text(encoding='utf-8')
s = s.replace('href="/play/login"', 'href="play.html"').replace('href="/mobile/login"', 'href="mobile.html"')
p.write_text(s, encoding='utf-8')
PY

cd "$DST"
git add -A
if git diff --cached --quiet; then
  # 本地已经提交但没推上去（上次推送失败）时，这里要补推，不能直接退出
  if [ -n "$(git log origin/main..HEAD --oneline 2>/dev/null)" ]; then
    git push origin main && echo "补推送未同步的提交" && git log --oneline -1
  else
    echo "没有改动，不用推送"
  fi
  exit 0
fi
git commit -q -m "$MSG"
git push -q origin main
echo "已推送：$MSG"
git log --oneline -1
