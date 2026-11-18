#!/usr/bin/env bash
# Stops the server this worktree started on 3132 (by listener PID), rebuilds, restarts.
cd "$(dirname "$0")/../../../.."
PID=$(ss -ltnp 2>/dev/null | grep ':3132 ' | sed -n 's/.*pid=\([0-9]*\).*/\1/p' | head -1)
[ -n "$PID" ] && kill "$PID" && sleep 1
npm run build > /tmp/s2-build.log 2>&1 || { tail -30 /tmp/s2-build.log; exit 1; }
setsid nohup npx next start -p 3132 > /tmp/s2-server.log 2>&1 < /dev/null &
for i in $(seq 1 30); do curl -s -o /dev/null http://127.0.0.1:3132/ && break; sleep 1; done
echo "server pid: $(ss -ltnp | grep ':3132 ' | sed -n 's/.*pid=\([0-9]*\).*/\1/p' | head -1)"
