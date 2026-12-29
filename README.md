# Mafia

A social deduction game for 5 to 25 friends. Everyone on their own phone, or one
phone passed around the table. No accounts, no server, no install needed.

- **26 roles** with working abilities: seven Mafia, twelve Town, seven Neutral.
- **Online rooms** with a six-character code or an invite link.
- **Pass and play** with a cover screen around every secret.
- **The app as moderator**, with optional narration, or **a person**, with a private dashboard.
- **Six role presets, seven game modes**, and full control over roles, timers, voting and win conditions.
- **Quick play** against bots, who only know what a player in their seat would.
- Profiles, achievements, leaderboards, friends, chat, reactions and rematches.

## Run it

```bash
npm install
npm run dev            # development server
npm test               # rules, protocol, and 1,000 simulated games
npm run test:browser   # whole games in real browsers, including five "phones" online
npm run build          # production build in dist/
```

`test:browser` needs Chromium; set `CHROMIUM_PATH` if it isn't at `/opt/pw-browsers/chromium`.

## Put it online

Pushing to `main` builds and deploys to GitHub Pages (`.github/workflows/deploy.yml`).
On a free GitHub plan, Pages needs the repository to be **public**. The game then
lives at `https://<user>.github.io/<repo>/`, and that link is all anyone needs.
On a phone, "Add to Home Screen" installs it like an app.

## How it fits together

```
src/engine/   the rules. Pure functions, no screen, no network, no clock.
  roles.js      every role: its text, its choices at night, its strength
  night.js      who may do what tonight, and what happens when it all collides
  engine.js     phases, voting, winning: reduce(state, action) → state
  view.js       what one person is allowed to know
  setup.js      presets, modes, dealing, validation, balance
  bots.js       stand-in players
src/guide.js  How to play: rulings and tips for every role
src/session/  table.js runs a game on one device; guest.js is a seat at another
src/net/      WebRTC rooms and message checking
src/ui/       screens, artwork, the city
src/store.js  profile, friends and records, kept on the device
```

**Adding a role:** describe it in `roles.js`, including a `night` function that
returns its choices, and give it an effect in `night.js`. The night screen, the
moderator's dashboard, validation and the gallery all read from that. Then draw
it in `ui/art.jsx` and write its rulings and tip for How to play in `guide.js`.

### How a night resolves

1. The Jailor locks someone up. They can't act or be reached.
2. The Witch redirects someone, including whoever carries out the Mafia's kill.
3. Everyone else sets out, and visits are recorded.
4. The Silencer, Framer and Arsonist's petrol take effect.
5. Protection is worked out: Doctor, Bodyguard, vests, alerts.
6. All attacks land at once. An attack kills only if it's stronger than the defence.
7. The Janitor cleans up.
8. Investigations read what happened.
9. The Medium hears from the dead, and the Amnesiac becomes one of them.

### Secrets

One device runs an online game: the host's. It sends each phone only that
player's view (`view.js`), so a phone can't reveal what it was never sent. The
browser suite records everything each phone receives and checks it.

## Limits, honestly

- **The host's phone is the server.** If the host leaves, the game ends. If their
  phone locks, everyone waits until it wakes; the game itself is saved.
- **A determined host could cheat** by digging through their own browser's
  memory. Preventing that needs a real server.
- **Records are per device.** Leaderboards rank people you've played with, not the world.
- A few mobile networks block direct connections; PeerJS's free relay is tried then.
- Online, only the host can be the human moderator.
- Not built yet: voice chat, custom win conditions beyond the options in Settings,
  and friend presence ("who's online now"), which would need a server.
