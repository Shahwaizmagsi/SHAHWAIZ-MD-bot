#!/bin/bash
cd ~/SHAHWAIZ-MD-bot || exit 1
git rm -r --cached session node_modules 2>/dev/null || true
git add -A
if git diff --cached --quiet; then
  echo "✅ Sab files pehle se GitHub par up-to-date hain!"
  exit 0
fi
MSG="${1:-Bot update $(date +'%Y-%m-%d %H:%M')}"
git commit -m "$MSG"
BRANCH=$(git branch --show-current)
git push -u origin "${BRANCH:-main}"
echo "🚀 Saari files GitHub par upload ho gayin!"
