#!/bin/bash
cd ~/SHAHWAIZ-MD-bot || exit 1
if [ -f .autopush.pid ] && kill -0 "$(cat .autopush.pid)" 2>/dev/null; then exit 0; fi
echo $$ > .autopush.pid
while true; do
  git add -A
  if ! git diff --cached --quiet; then
    git commit -qm "Auto update $(date +'%Y-%m-%d %H:%M')"
    if git push -q origin "$(git branch --show-current)"; then
      echo "$(date) ✅ pushed"
    else
      echo "$(date) ❌ push failed"
    fi
  fi
  sleep 60
done
