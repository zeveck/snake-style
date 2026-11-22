#!/usr/bin/env bash
# Balance runs for the special moves (issue #5): paired seeds, with and without
# the special, each played by tools/bot-keys.js with real keys from New Game to
# game over (no god mode). Run from the project root, with the game served.
#
#   tools/balance-run.sh <session> <port> <green|orange> <out.jsonl> <progress-file> <seed>...
#
# MODES="on" runs only the runs with the special (default "off on").
# One JSON line per run goes to <out.jsonl>; one progress line per run to <progress-file>.
set -u
SES=$1; PORT=$2; SNAKE=$3; OUT=$4; PROG=$5; shift 5
PW="playwright-cli -s=$SES"
KEY=$([ "$SNAKE" = orange ] && echo ArrowRight || echo ArrowLeft)
for SEED in "$@"; do
  for MODE in ${MODES:-off on}; do
    for TRY in 1 2 3; do
      $PW goto "http://127.0.0.1:$PORT/?test&seed=$SEED" >/dev/null 2>&1
      # wait for the title with every picture loaded, then New Game with real keys
      for i in $(seq 1 30); do
        R=$($PW --raw eval "() => !!(typeof game !== 'undefined' && game.assetsReady && __game.state().screen === 'title')" 2>/dev/null)
        [ "$R" = true ] && break; sleep 1
      done
      $PW press "$KEY" >/dev/null 2>&1
      $PW press Enter >/dev/null 2>&1
      sleep 1
      SCR=$($PW --raw eval "() => __game.state().screen" 2>/dev/null | tr -d '"')
      [ "$SCR" = game ] && break
    done
    SP=$([ "$MODE" = on ] && echo true || echo false)
    $PW eval "() => { window.__botSpecial = $SP; window.__botTarget = 999; window.__botLimit = 120; }" >/dev/null 2>&1
    START=$(date +%s)
    while :; do
      $PW run-code --filename=tools/bot-keys.js >/dev/null 2>&1
      SCR=$($PW --raw eval "() => __game.state().screen + (__game.state().dying ? '-dying' : '')" 2>/dev/null | tr -d '"')
      [ "$SCR" = game ] || break
      [ $(( $(date +%s) - START )) -gt 1500 ] && { SCR=capped; break; }
    done
    sleep 2
    RES=$($PW --raw eval "() => JSON.stringify({ snake: '$SNAKE', seed: $SEED, special: $SP, wave: __game.state().wave, score: game.score, damage: game.totalDamage, uses: game.special ? game.special.uses : 0, log: game.runLog, end: '$SCR', secs: $(( $(date +%s) - START )) })" 2>/dev/null)
    RES=$(echo "$RES" | python3 -c 'import sys,json; print(json.loads(sys.stdin.read()))')
    echo "$RES" >> "$OUT"
    echo "- balance $(date +%H:%M) $SNAKE seed $SEED special=$SP: $(echo "$RES" | python3 -c 'import sys,json; d=json.load(sys.stdin); print("wave", d["wave"], "damage", d["damage"], "specials", d["uses"], "secs", d["secs"], d["end"])')" >> "$PROG"
  done
done
