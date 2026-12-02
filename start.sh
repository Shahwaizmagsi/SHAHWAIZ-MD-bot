#!/bin/bash
cd ~/SHAHWAIZ-MD-bot || exit 1
(nohup bash ./autopush.sh >> autopush.log 2>&1 &)
pkill -f "[n]ode index.js" 2>/dev/null
sleep 1
exec node index.js
