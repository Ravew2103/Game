# Salt & Lead

A roguelike drawn in ASCII art, played in the browser: a long walk across the
floor of a dead sea, after a man in a black slicker, toward a lighthouse nobody
has ever seen lit.

The sea left in one night. A hundred years later there is salt where the ocean
was, and the rust of the world before: cars nose-down in the dunes, pumps with
no fuel in them, telephones that still ring in empty rooms. You kept the High
Light, the last lamp on the old shore, until a man with a snuffer on a long
pole climbed your stairs and put it out. Ninety miles out, at the lowest place
of the dry sea, stands the Low Light. He is walking toward it. You go after
him with a hand lamp and a six-shot revolver.

The game grew out of wanting a roguelike with the mood of Stephen King's *The
Dark Tower*: a lone pursuer, a figure in black always a little ahead, a world
that has moved on and left its machines behind, a tower at the end of the road.
The debt stops at structure and mood. The world, the characters, the names and
every line of text are this game's own, and nothing from the books is used.

## Running it

The game is static files in plain JavaScript: no dependencies and no build
step. It only has to be served over HTTP, because it uses ES modules.

```sh
npm start             # local server at http://localhost:8080
PORT=3000 npm start
```

Any static file server pointed at the root of the repository works as well.
Node (20 or newer) is needed only for the local server, the tests and the bot.

## The game

- **A crossing of ten stretches** in six regions: the Old Shore, the Flats,
  the Ship Graveyard, the Dead Reef, the Trench and the Low Light. Maps are
  generated from a seed, and the same seed gives the same crossing. To choose
  yours, fill in "Seed" on the title screen. Every stretch runs the way the
  road does, west to east: the way on is never west of the way in.
- **The man ahead, and sometimes behind.** On most stretches his tracks lead
  to the way on, and where he stopped to wait for you he leaves a can of oil.
  On three stretches of every crossing there are no tracks: he has doubled
  back and comes up behind you. If he reaches you he snuffs your lamp, pours
  out the oil that was in it and takes a can from your belt. Nothing hurts
  him out there, but he will not cross salt, and he does not follow past the
  way on.
- **The tower on the horizon.** A strip above the map shows the road in
  profile: you, the wreckage of the region, the man ahead of you or at your
  back, and the Low Light growing as the miles run out. On the last stretch
  it stands on the map itself, five squares of masonry with one door.
- **Lead.** The revolver has six chambers and reloading takes turns. Every gun
  uses the same lead. Gunfire is loud and wakes whatever is near; the blade is
  quiet, and stabbing a sleeper does triple damage.
- **Focus.** Kills give focus, which pays for the dead shot (cannot miss and
  wounds double), the fan (empties the cylinder into whatever is in sight)
  and the roll.
- **Salt.** It is the money of the dry sea, taken by the Peddler. It also
  pours a circle that the drowned will not cross.
- **Flame.** The farther out, the darker. The lamp burns oil; hooded, you see
  less and are seen less. Little oil lies about out there: most of what you
  burn is what he leaves for you.
- **Two bosses, two endings**, nine telephones that ring with calls from
  people who are not there any more, skills with every level of experience,
  and relics along the way.
- **Death is final.** The crossing under way is kept in the browser; whoever
  dies starts another.

## How it is drawn

Nothing on screen is a single letter standing for a thing. Every square of the
map is a small picture, five characters wide and three lines tall, and so is
everything standing on it: the keeper with the lamp, creatures, doors, fuel
drums, car wrecks, fuel pumps, road signs. The horizon strip, the title and the
pictures at the head of the windows are drawn the same way, with one typeface
and a handful of colours. The `-` key swaps the close view for a pocket map of
the whole stretch.

## Controls

| Action | Keyboard |
| --- | --- |
| Walk | arrows, number pad, `w a s d q e z c` or `h j k l y u b n` |
| Roll two squares (1 focus) | `Shift` + direction |
| Fire | `f` aims at the nearest enemy; `Tab` changes target; `f` or `Enter` fires |
| Reload | `r` |
| Swap weapon (or draw the blade) | `x` |
| Dead shot (1 focus) | `t` |
| Fan (2 focus) | `v` |
| Pour a circle of salt | `p` |
| Belt: poultice, rum, dynamite, flare, oil | `1` to `5` |
| Pick up gear | `g` or `,` |
| Press on, pick up, or walk to the way on | `Enter` or `>` |
| Wait a turn | `.` or space |
| Hood or unhood the lamp | `o` |
| Explore by yourself (stops when creatures show up, keeps off what hurts) | `Tab` |
| Look around | `;` |
| Gear, journal, help | `i`, `m`, `?` |
| Close view or pocket map | `+` and `-`, or the mouse wheel |
| Cancel, or open the menu | `Esc` |

**Mouse:** click a square to walk there, an enemy to fire (or to strike, with
the blade in hand) and yourself to press on, pick up or wait. Hover, or
right-click, to learn what is on a square.

**Touch:** the same gestures, with a long press to look. The bar at the bottom
holds the main actions; "Belt" and "More" open the rest.

## Layout

```
index.html          the page
styles/main.css     the look
assets/fonts/       Courier Prime (Latin subset)
src/core/           seeded random numbers, grid, field of view, paths
src/data/           regions, creatures, items, skills, wreckage, text
src/game/           rules: turns, combat, creatures, maps, the chase, autopilot
src/ui/             map drawing, the pictures, horizon, panel, windows, title, storage
src/main.js         ties it together: keyboard, mouse, touch and the saved crossing
tools/              local server and the bot that plays by itself
test/               automated tests
```

`src/core`, `src/data` and `src/game` do not depend on the browser: they are
the same rules that the bot and the tests run in Node.

## Tests and tools

```sh
npm test                         # core, tables, maps, rules, the chase, whole crossings
npm run bot -- 200               # the bot plays 200 crossings and sums up how they ended
npm run bot -- 1 tide-bone-417   # one seed, with the end of its log
node tools/balance.mjs 100       # the shape the bot is in at each stretch, and where it dies
node tools/balance.mjs 100 --ignore-chase   # the same, with a bot that lets him catch it
node tools/balance.mjs 100 --flee-at=6      # or one that only runs when he is this near
```

The bot plays reasonably, not well. It is there to make sure every crossing
has a beginning, a middle and an end, and to measure the difficulty curve.
By default it runs for the way on when the man behind it is within ten steps,
and wins a little under one crossing in five. Told to let him catch it, it
wins one in three: leaving a stretch half explored costs the bot more than a
lamp of oil does. A person may well find the dark harder to bear than the bot
does.

## Saved crossings

The crossing under way, the records and the preferences are kept in the
browser's local storage. The first version of the game was in Portuguese and
went by another name, *Sal & Chumbo*: its records still show in the list, but
a crossing saved by it cannot be continued and is replaced when a new one
starts.

## Font

The game uses Courier Prime (The Courier Prime Project Authors), under the SIL
Open Font License 1.1. The licence is in `assets/fonts/OFL.txt`.
