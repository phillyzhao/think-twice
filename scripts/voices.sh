#!/bin/zsh
# scripts/voices.sh cast | record [scene ...]   runs voices.py, stops while somebody is playing, and carries on when they are done
cd "${0:A:h:h}"
playing() { pgrep -xq 'ThinkTwice|DryRun|Understudy' || return 1; local s=$(ioreg -c IOHIDSystem -r -d 1 | awk '/HIDIdleTime/ {print int($NF/1e9); exit}'); (( ${s:-0} < 300 )) }
while :; do
  while playing; do sleep 20; done
  nice -n 2 .work/ttsenv/bin/python -u scripts/voices.py "$@"; code=$?
  [ $code -eq 75 ] || exit $code
done
