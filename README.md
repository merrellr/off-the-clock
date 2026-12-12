# Off the Clock

**Beta, in development, early access.** Six small, thinky browser games, served at **https://games.productadvisory.co** with GitHub Pages.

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
