# Off the Clock

**Beta, in development, early access.** Six small, thinky browser games and chess, served at **https://games.productadvisory.co** with GitHub Pages.

| Game | What it is | Link |
| --- | --- | --- |
| Merge Jar | Drop orbs; two of a size merge into the next. Keep the pile below the line. | `/#merge` |
| Strata | Drop sliding slabs to build a tower; overhang is trimmed. | `/#strata` |
| Stackwise | Falling blocks in three colors; a one-color row scores triple. | `/#stack` |
| Bloom | One tap a round starts a chain reaction of blooms. | `/#bloom` |
| Roadmap | Fit the most valuable features into five sprints; same backlog for everyone each day. | `/#roadmap` |
| Daily Flip | One shared lights-off puzzle a day. | `/#flip` |

The whole site is one file, `index.html`: plain HTML, CSS and JavaScript, with no build step and no dependencies
beyond Google Fonts. `/merge`, `/bloom` and so on also work: `404.html` forwards them to the game.

## What's in it

- **Tutorials:** each game has a four-step animated lesson. It opens the first time someone starts that game, and again from "How to play" or "Watch the tutorial".
- **Score higher:** each game lists scoring rules and strategy tips beside the board.
- **Your scores:** every finished game is saved: best ever, today, this week, games played, and recent runs.
- **Save and resume:** a game in progress is saved every few seconds and when the player pauses or leaves, so they can pick it up later.
- **Leaderboards:** today, this week and all time, shared online, one row per player. Anyone can play without an account (scores stay on the device, and the end screen says where they would rank). Signing in with a **Product Advisory account** (the same one as the assessment: email and password, Google, and two-step codes) posts scores to the boards and keeps history and saved games on every device. Names are filtered and capped at 12 characters.
- **Difficulty:** Easy, Normal and Hard for Merge Jar, Strata, Stackwise and Bloom. There's one board per game: points are multiplied by the game's live speed, shown beside the score. Roadmap and Daily Flip are the same for everyone.
- **Sound:** effects (on by default) and four original music styles (off by default), all made live in the browser with Web Audio. The music speeds up as the game does.
- **Sharing:** a share card image, Copy result, and Save image, which opens the share sheet on phones.
- **Comfort:** pause, restart, auto-pause when the tab is hidden, light and dark looks, keyboard play for every game, screen reader announcements, reduced motion.

## Lobby

The home page (`/`, no game in the address) is a lobby. It shows the date and a greeting, then the best streak and
games this week. Today has the Daily Flip puzzle, a game to pick up (the newest save) or one to try, and chess lesson
progress. All games is a card per game with its colour, best score and its own streak (days in a row with a finished
game), filtered by Quick, Thinky, New each day or Play a friend. A card opens that game's play screen (`/#merge` and so on).
There, **All games** or Back returns to the lobby, and on wide screens How to play, Your scores and the Leaderboard are
tabs beside the board.

## Chess

Chess is a card in the lobby with the other games (`/#chess`; the code loads the first time it opens). 13 hands-on lessons teach it on a real board: each piece (collect the stars), capturing, check, getting out
of check, checkmate and castling, with **Show me** for a hint; progress is kept on the device. Learning mode (on by
default, for games against the computer or on one screen) marks risky squares, warns before a move that loses a piece,
says what is threatened, and gives a **Hint** with its reason. There are three ways to play: two people on one screen,
a friendly computer at three levels, and online with a friend. Online games are for signed in players: each gets an easy tag the
site makes up (BRAVE-OWL-42), and invites a friend by their tag or by a link. The only messages are a fixed list of
friendly phrases, so nothing typed is ever sent; there is no public lobby, and a player can turn tag invites off.
There is no clock: a game waits until the other player moves.

**Parents.** A kid chooses **Get a code for my parent** (8 letters and numbers, good for 30 minutes) and a parent enters
it on the parent page (`/#chess/parent`), signed in as themselves. Up to two parents can link. A parent sees who their
child played and who won, and chooses: invites by tag on or off, whether new opponents need their OK first (on when
they link; moves wait until they say yes), and whether preset messages show. The rules enforce all of it, and the kid
can't change these or unlink.

**Family and clubs.** Anyone signed in makes a group (family or club) and shares its join code or join link
(`/#chess/join/CODE`). Members see the member list, challenge each other with one tap, and see games and wins this
month. The maker can close joining, make a new code and remove members, who can't join again.

- `chess-core.js`: the rules (legal moves, castling, en passant, promotion, check, checkmate, stalemate, the draws), move
  names and the computer opponent. Tested by `tests/chess.test.mjs` against standard move counts.
- `chess.js`: the page. Online games live in Firestore under `chessTags` and `chessGames`, parents under `chessLinks`
  and `chessKids`, groups under `chessGroups` and `chessJoin`, and each player's own list under `chessMine`; the Chess section of
  PAAssessment's `firestore.rules` decides who can read and write them (only the two players, their parents and group members; one move at
  a time, on your turn; messages only from the fixed list). `tests/chess-online.mjs` and `tests/chess-family.mjs` run
  against the Firebase emulators with those rules. When either file changes, raise its `?v=` number where it is loaded
  (`index.html` loads `chess.js?v=…`, which loads `chess-core.js?v=…`), so phones fetch the new copy.

## Setup (once)

1. **GitHub Pages:** Settings → Pages → Source: *Deploy from a branch*, branch `main`, folder `/ (root)`. The custom domain comes from `CNAME`. Tick **Enforce HTTPS** once it is offered.
2. **DNS:** at the DNS host for productadvisory.co, add a `CNAME` record: name `games`, value `merrellr.github.io`.

3. **Accounts and leaderboards:** these use the Product Advisory Firebase project (`product-advisory-lms`). Its security rules, including the `gameBoards` and `gamePlayers` rules and their tests, live in the PAAssessment repository's `firestore.rules`. In the Firebase console → Authentication → Settings → Authorized domains, add `games.productadvisory.co`.

To try the online parts locally, run the Firebase emulators (auth on 9099, Firestore on 8080) with PAAssessment's rules and open `http://localhost:…/?emulator`. Opened from `localhost` without `?emulator`, the page stays offline and never touches the real project.

## Files

| File | Purpose |
| --- | --- |
| `index.html` | The games |
| `404.html` | Sends unknown addresses to the games (`/bloom` opens Bloom) |
| `CNAME` | The custom domain |
| `images/og.png` | Link preview image (1200 × 630) |
| `images/icons/` | Browser and home-screen icons |
| `robots.txt`, `sitemap.xml` | For search engines |
