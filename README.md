# Infinite Maths

A dinosaur-guided mental maths game with endless questions. Select your player, choose a difficulty and an operation, then press **Start game**. Type your answer. The next question appears as soon as the number is correct. You can edit a partial answer or press Enter or **Check answer** to submit it. Choose **Pause** and **Finish game** to see your results.

## How practice works

Medium and Mixed are selected when the page opens. Each new game starts at level 1 of the chosen difficulty. The school years below describe approximate starting points for mental arithmetic.

| Difficulty | Starting point | Time per question on Auto | Level up every |
| --- | --- | --- | --- |
| Easy | Grade 4 | 30 seconds | 8 correct answers |
| Medium | Grade 4 | 25 seconds | 5 correct answers |
| Hard | Grade 5 | 20 seconds | 3 correct answers |

- Easy and Medium start with the same ranges, including multiplication tables up to 10. Hard begins with larger numbers and tables up to 22 × 14. The settings menu also offers fixed timers of 15, 30 or 60 seconds.
- Practise addition, subtraction, multiplication or division. Mixed shuffles all four operations once per group of four questions. Subtraction stays nonnegative and division is exact.
- Each correct answer earns a coin and counts toward the next level. As levels rise, the operand ranges grow without a preset ceiling. **The first wrong submission or timeout ends the run.** The results show your final score, level and best runs for this difficulty. Only a wrong submission shows the solved equation. **Try again** starts a fresh run at level 1 with the same settings.
- Open **Badges** to see the active player’s six challenges and best streak. Coins and badges carry over between runs.
- Follow the gold markers to your next level. Coins fly to the counter, the dinosaur jumps and pixel stars celebrate streaks, badges, level-ups and personal bests. The celebrations respect reduced motion.
- The music note toggles the original looping soundtrack during play. The speaker controls effects separately. Both choices are saved on this device.

## Players and leaderboard

Open the player menu at the top to choose how to play.

- **Local** works on any static host. Start as a guest, choose a nickname or use **+ Add** for up to 20 profiles per browser. Existing profiles keep their scores. Clearing site data clears these profiles.
- **Join family** appears when [family hosting](#enable-family-accounts) is configured. Enter a nickname and the family invite. Save the private player code in a password manager. New accounts start at zero. Local scores stay separate to avoid mixing up children who share a device.
- **Sign in** with that code on any device. No email or real name is needed. The code is the account key, so keep it private. The player menu lets you show or copy it while signed in. Sign out before handing over a shared device. Reloading or closing the tab also signs you out. There is no lost-code recovery.

Open the trophy to see the leaderboard overall or by difficulty. Each correct answer adds one point. The best run per player and difficulty keeps its operation and timer. Equal scores share a rank. A dash means no run yet.

Signed-in players see the family board. Finished runs sync best scores, coins and badge progress. End practice with **Pause → Finish game** before closing a tab to keep the current run. The open board refreshes every 15 seconds. If an upload fails, the game retries while open and saves pending results on that device when browser storage is available. Sign in again in the same browser on the same site to retry after closing. An interrupted upload can be retried without counting coins twice.

### Focus during play

Starting or resuming requests fullscreen where supported. Switching tabs, leaving the window or exiting fullscreen pauses the game and hides the question. Resume gives a fresh question if the last one was interrupted. A regular web page cannot disable browser or operating system shortcuts. Use managed device or kiosk controls if you need to prevent app switching.

## Run locally

Serve the static files from the repository root with Python 3.

```sh
python3 -m http.server 8000 --directory docs
```

Open [localhost:8000](http://localhost:8000/). Use HTTP because the game imports JavaScript modules. No install, build step or API keys are needed.

Run the game, account and sync tests with Node.js 24. The tests use an in-memory SQLite database.

```sh
node --test tests/*.test.mjs
```

## Deploy

Merge the game files and hosting configuration into `main` before publishing. Both hosts serve the same `docs/` directory. Asset paths are relative so a project subdirectory works too.

### Enable family accounts

Static hosting alone supports local play. For shared accounts, deploy the included [Cloudflare Worker](worker/index.js) once. It serves both the game and the API. The [Wrangler configuration](wrangler.jsonc) creates a SQLite-backed Durable Object for the family. No separate database setup is required.

1. With a Cloudflare account and Node.js 24, run these from the repository root.

   ```sh
   npx wrangler@4 login
   npx wrangler@4 deploy
   npx wrangler@4 secret put FAMILY_INVITE
   ```

2. At the secret prompt enter a long, random invite generated by a password manager (at least 16 characters). Keep it out of the repository and client configuration. Registration stays closed until the secret is set. Set a new secret to change the invite without affecting existing players.
3. Use the printed `https://…workers.dev` address directly. Open **Sign in → Join family** to register. Give each player their own private code.
4. **To keep GitHub Pages**, set `familyOrigin` in [docs/config.js](docs/config.js) to the public Worker URL without a trailing slash, then publish that change. The Worker already allows `https://reranko05.github.io`. For a different Pages or Vercel domain, set `PAGES_ORIGIN` in [wrangler.jsonc](wrangler.jsonc) to the exact site origin without the project path and deploy the Worker again. Use only a trusted Worker. All projects under a single Pages origin share that origin.

For local integration testing, create an untracked `.dev.vars` file containing `FAMILY_INVITE="your-long-random-test-invite"`, run `npx wrangler@4 dev --port 8787` and open [localhost:8787](http://localhost:8787) with an empty `familyOrigin`. This uses local storage for the Worker database. See [Wrangler](https://developers.cloudflare.com/workers/get-started/guide/), [secrets](https://developers.cloudflare.com/workers/configuration/secrets/) and [SQLite storage](https://developers.cloudflare.com/durable-objects/api/sqlite-storage-api/).

#### Privacy and limits

The server enforces 20 family accounts across devices. It stores a digest of each randomly generated player code, a nickname, progress and run IDs for duplicate detection. Signed-in players see each other's nicknames and high scores. The game keeps codes in memory and sends them in authorization headers. Use HTTPS in production. The server validates result fields and only updates the authenticated player. This is a trusted family game. A modified client could report a false score. There is no account deletion or reset screen.

### GitHub Pages

1. Open **Settings → Pages** in the repository.
2. Under **Build and deployment**, choose **Deploy from a branch**.
3. Select **main** and **/docs**, then click **Save**.
4. Wait for the Pages deployment to finish and use **Visit site**. The default project address is [reranko05.github.io/Infinite-maths/](https://reranko05.github.io/Infinite-maths/).

Further changes merged into `main` publish from the same directory. No custom workflow is needed. See [GitHub Pages publishing sources](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site).

### Vercel

Import the GitHub repository, keep the repository root as the project root, select **Other** as the framework preset and leave the build command empty. The [Vercel configuration](vercel.json) points the output directory to `docs`. Choose **Deploy**. See [Vercel build settings](https://vercel.com/docs/builds/configure-a-build).

### Quick check after deployment

Start a mixed game, type an answer, switch tabs during the next question and resume. Finish the game and reload. Verify the selected local profile and its best score. Switch players, submit a wrong answer and confirm that **Try again** starts a new run at zero. For family hosting, join on one device, finish a game, then sign in on a second device and check the same best score and coins.

## Credits

The pixel art is drawn locally by the game. The original 48-second Dino Dash music loop is bundled with the site. The bundled Latin subset of Nunito Bold is distributed under the [SIL Open Font License](docs/assets/OFL.txt).
