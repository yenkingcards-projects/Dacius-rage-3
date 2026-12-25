# PRD: Tokyo After Dark (Dacius Rage 3)

Ben asked (Dec 24 2026): heighten the experience until it has a real wow factor. Write a PRD, then
loop: take the next open item, build it, run the game, look at it, fix it, tick it, repeat.

## The problem
26 solid games on flat brown screens. The subtitle says "Tokyo Brain Drift" and there is no Tokyo and
no drift anywhere. Matches vanish without a burst, there is no music, and screens cut from one to the next.

## The goal
Somebody picks up the phone and says "whoa" in the first five seconds, then again at the first match,
the first FULL RAGE and the first win.

## Must stay true
- Fewest buttons, least clutter. No new buttons on home or in a game.
- Pieces still stand out (test/contrast.mjs). The backdrop is always darker than the pieces.
- Smooth on a phone: the backdrop is capped at 30 frames a second, stops when hidden or covered, holds
  still in action games, and turns itself off if it is slow or fails. Effects never break a game.
- Respects "reduce motion", and Settings can stop the moving background and the music.
- All original, all drawn and synthesised in code. No new downloads. Works offline.

## Items
Status: [ ] open, [x] built and checked on screen.

1. [x] **Fix what is broken.** Mug Shot's screen is squashed (another game's style leaks in). Espresso
   Yourself's score sits in a stray purple box. Check every game for the same kind of leak.
2. [x] **Living Tokyo night.** Home opens on a neon street in the rain (snow in December): moon, skyline,
   signs, wet road with reflections, and a silver sedan that drifts past with tyre smoke.
3. [x] **Every game has its own mood.** Behind each game: city lights out of focus through a wet café
   window, in that game's colour. Tiles on home carry the same colour.
4. [x] **Boards look made of something.** Wood grain, rim light, soft shadow and a colour glow.
5. [x] **Every match bursts.** One shared particle layer: sparks, crumbs, rings and floating words, used by
   every game at the spot where it happened.
6. [x] **Anime Rage.** FULL RAGE brings a slanted cut-in with the champion, speed lines and their name.
7. [x] **Wins feel big.** Fireworks, ducks that fly into the prize line, a bigger card.
8. [x] **Sound.** Quiet lo-fi café music made in code, room echo, fuller effects. Music switch in Settings.
9. [x] **Tiles open into games.** The tile grows into the game and shrinks back; home keeps its place.
10. [x] **Action games pass.** Hold Your Rage, Brick Rage, Foam Pop, Sugar Sand: scenery, trails, impacts.
11. [x] **Proof.** Every test passes, a new test/glow.mjs covers the new parts, and every game is
    looked at on a small phone, a normal phone and a desktop.

## Left out on purpose
- Numbers counting up on the win card: the flying ducks say it better and faster.
- Vibration changes: already good.
