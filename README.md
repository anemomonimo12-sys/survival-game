# Emberhold

A small original 2D canvas survival game, built for the make.fun best survival
game bounty.

You are the keeper of a forest clearing. Gather wood, stone and berries by day,
build a campfire and spike fences before dark, and survive the wolves that hunt
at night. Hunger drains; berries feed you; the firelight is the only safe ground.

## Play

- **WASD / arrows** — move
- **Click** — walk to a spot (gathers on arrival)
- **E** — gather the nearest pine, boulder or bramble
- **Space** — swing the lantern at wolves
- **B** — build a campfire (5 wood, 3 stone)
- **V** — build a spike fence (4 wood)
- **Q** — eat a berry
- **P / Esc** — pause

Survive as many days as you can. Rain comes every third day; dawn grows the
clearing back.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

No build step, no network requests: `game/` is plain static files.
