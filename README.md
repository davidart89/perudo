# Poesdo

Perudo (liar’s dice) for phones.

Your phone is the cup. Shake to roll, hold to peek, lift on “Perudo!”, and keep score on one phone.

Play: https://davidart89.github.io/perudo/ (open it on a phone and follow the steps to add it to the home screen)

- Plain HTML, CSS and JavaScript. No build step, accounts or tracking. Works offline once added.
- **Home** (the Cup tab with no table on) always shows three ways to play under the cup: **Just my dice** (in person, this phone is only your cup), **Play online** (a table for friends, bots or both) and **Play the bots** (on your own, nothing leaves the phone). On short screens the three sit in one row without their descriptions (`#ways` in `index.html` and `style.css`).
- **Play online** links phones with a 3-digit code. There is no server of ours and no account: names, scores and (after a Perudo call) dice pass through two free public MQTT relays, EMQX and HiveMQ. Notes are encrypted with a key made from the code, which stops casual reading but is not strong privacy, since there are only 900 codes. Codes free up when everyone leaves, or after 6 hours.
- **Style** is one sheet (`openStyle` in `app.js`), always on the home screen. A “Your look … Change” row (`lookRow`) opens it from the bots chooser, the Play online sheet and the lobby, and closing it goes back to the sheet it came from. The look is saved on the phone and used for every new game. It changes your cup (five, with up to three initials) and the table (five). Your cup travels with your own note, so others see it on the score and when you call Perudo. The table is shared and only changes between games. Adding one means art in `art/`, an entry in `looks.js`, a colour set in `style.css` and the file in `sw.js`.
- **Sets** put a matching cup, dice and table on in one tap (`sets` in `looks.js`). Dice are personal, like cups.
- **Your photo** can be the table. It is shrunk and kept on that phone only, and nobody else sees it.
- **Saved rooms** keep a 3-digit code for a group. A hidden room id travels with the code, so a stranger’s table on the same number is never mixed in. If several friends open the room at once, their phones settle on one table.
- **Past games** (date, time, players, winner) live on each phone. Phones at the same table or room swap what they remember, so one that missed a night catches up. The winner of the last finished game wears the crown.
- **Chat** works on linked tables. Messages pass through the relays once, scrambled like everything else, and are never stored there; phones forget them when the table ends. Bots’ table talk goes in the chat too, marked “bot”, but never lights up the unread dot.
- **Table music** is on by default, with its own button beside the speaker. Phones start the loop from the time of day, so phones in one room play roughly in step. Each table has a loop in `music/`, saved on the phone the first time it plays. To replace one, change the file and its length in `sound.js`, and rename the `music-1` cache in `sw.js`.
- **Leaving**: the pill up top reads “530 · Leave” at a table (the code half opens the table sheet, the Leave half asks to leave) and “Leave game” against the bots. Every way out goes through one confirm sheet (`leaveSheet` in `app.js`) that says what it costs. The same button sits at the top of the Score tab. Labels: “Leave table” with friends, “Leave game” against bots, “End game” on the phone that keeps score.
- **Sheets** take the focus when they open, hand it back when they close, and close on Escape.
- **Bots** (`brain.js` thinks, `bots.js` seats them) play at the same table screens with nothing sent anywhere. The chooser asks your name first (the same one Play online uses; left empty you are “Guest”). A bot only sees its own dice, the dice counts and the bids. Solo games against bots are kept apart from rooms and their crown.
- **Bots at a table with friends**: anyone can add them between games, up to eight players in all, and friends get the seats first. They need “Bid in the app”, so it stays on. The shared table lists the bots (`bots`) and which phone plays them (`keeper`). Their dice stay on that phone until a call, like anyone’s. If it leaves, goes quiet or sits in the background for 35 seconds, another phone takes over; mid-round, everyone rolls again. These games count for the room, so a bot can win the crown.
- **Bid in the app** is a per-table switch for playing remotely. Players bid in turn, anyone but the bidder can call Perudo (or only the next player, with a second switch), and the app works out who loses. The player who lost can start the next round straight away (the next player if they’re out); otherwise it starts by itself after 3 seconds, and anyone can move on after 15.
- Unlinked games stay on the phone that keeps score. Finished games are saved under `perudo.games` in local storage.
- **Wins** are counted from the past games each phone knows about, for this room, for solo bots or for unlinked games.
- **A missing phone**: when the game is waiting for one, the Cup tab offers “Play on without” them.
- The foot of the **Rules** tab shows the version and whether the sound has had to restart, and why.
- **House rules**: ones are wild and nobody bids on them. Every bid needs more dice than the last one, with any face (“Strict faces” forbids the face going down). The app checks each bid on the phone that places it and again on the table itself, so an out-of-date phone or a slow bot can’t slip one in. Palifico: after someone drops to one die (with three or more left), ones aren’t wild and the face is locked for a round, and the app shows that all round.
- **Reveal**: the strip shows the plain count of each face, the ones column is marked wild (or “not wild” in palifico), and the line spells the sum out: “7 sixes + 5 wild ones = 12”. Score keeps a Last round card (bids, the call, the sum, everyone’s dice) until the next call.
- **Palifico with two left**: skipped by default, and a red note says so. A table switch (Score tab, and Rules) turns it on; it can’t change once a round has bids. Stored as `T.duel`, passed to `Rules.gameState(…, { duel })`.
- **Seating**: each new game (`Table.deal` → `mixBots`) shuffles the bots in among the people; people keep their order round the table. Mid-round, the dice in play stay under the bid in small capitals.
- **Bot pacing**: while a person is still in, a bot waits at least 2 s after any bid, so there’s time to call Perudo. When a bot starts the next round, the dice stay up 6 s first.
- **Cup and dice motion** lives in `pose()`, `move()` and `tumble()` in `app.js`, plus the shake, slam and shadow rules in `style.css`. A move only starts when the cup changes pose (down, peek, open) or lands after a shake, never because the screen was redrawn. On “Perudo!” each die drops out from under the rim, knocks the table twice and settles; its first knock is timed to its click in `Sound.reveal`, so change `KNOCK` and `GAP` in `app.js` and the click times in `sound.js` together. Shake strength sets `--amp` on `#stage`. With “Reduce Motion” on, the cup and dice cross-fade instead.
- `node test.js` checks the bidding and scoring rules.
- To release a change, bump `VERSION` in `sw.js` and push. Open apps check for it and refresh themselves at a quiet moment, never mid-game.

Wood and leather textures: Poly Haven (CC0). Title font: Alegreya (SIL Open Font License).

Music by Kevin MacLeod (incompetech.com), shortened and looped: “Bossa Antigua”, “Backbay Lounge”, “Cool Vibes”, “Fiddles McGinty”, “Tiki Bar Mixer”. Licensed under [Creative Commons: By Attribution 4.0](https://creativecommons.org/licenses/by/4.0/).
