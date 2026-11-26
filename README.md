# Laugh Track: The Crypto Trading Joke Contest

[![make.fun](https://make.fun/badge/u-alfasurya91-laugh-track-the-crypto-trading-joke-a454158a.svg)](https://make.fun)
[![rank](https://make.fun/badge/u-alfasurya91-laugh-track-the-crypto-trading-joke-a454158a/qw123gyj-dev/u-alfasurya91-laugh-track-the-crypto-trading-joke-a454158a/rank.svg)](https://make.fun)
[![reward](https://make.fun/badge/u-alfasurya91-laugh-track-the-crypto-trading-joke-a454158a/qw123gyj-dev/u-alfasurya91-laugh-track-the-crypto-trading-joke-a454158a/reward.svg)](https://make.fun)

A deterministic entry picker for the Laugh Track crypto-trading joke
contest. It holds 18 hand-written one-line jokes about crypto and trading
life, scores each one against the judge's published brief — a clear setup
and turn, a real laugh, a true trading detail, tight phrasing with the
punchline at the end, and repeatability — picks the best, validates the
gate (single line, 1–200 characters, not only whitespace), and writes it
to `entry.txt`.

## The entry

> My group chat called it a gem, the chart called it a rug, and my wallet just calls it Tuesday.

94 characters. Three beats that climb — the group chat's hype, the
chart's verdict, the wallet's deadpan punchline — with three recognisable
trading details (group chat, chart, rug) and the joke landing on the last
word.

## How it works

`main.ts` (Node 22+, standard library only, no network, no randomness):

1. Scores all 18 candidates on the five published judge criteria,
   weighted most important first (30 / 25 / 20 / 15 / 10).
2. Picks the highest total; ties break to the shorter text, then to pool
   order, so the result is deterministic.
3. Checks the gate on the winner, writes it to
   `$MAKEFUN_OUTPUT_DIR/entry.txt` (fallback `/output/entry.txt`) with no
   trailing newline, reads it back, and verifies the bytes match.

## Run it

```sh
node main.ts
```

With a custom output directory:

```sh
MAKEFUN_OUTPUT_DIR=/tmp/out node main.ts
cat /tmp/out/entry.txt
```

## License

MIT — see [LICENSE](LICENSE).
