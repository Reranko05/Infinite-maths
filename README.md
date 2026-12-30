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

## Family leaderboard

Select the player name on the home screen to switch between three profiles. Each player can pick a nickname. Renaming a profile keeps its scores. If you played the earlier version, Player 1 keeps the previous rewards. New leaderboard records start with your next game.

Open **Leaderboard** (the trophy) to compare best runs overall or filter by Easy, Medium or Hard. Each correct answer adds one point. The board updates as you play and keeps each player’s highest score per difficulty, together with the operation and timer. Equal scores share a rank. A dash means the player has yet to answer a question on that difficulty.

Everyone should use the same site in the same browser on one device. Profiles and scores are stored locally and do not sync between devices or between the downloaded game and a hosted site. Clearing site data removes saved progress. If storage is blocked, progress lasts only until the page closes or reloads.

The game uses no accounts, tracking scripts or external asset requests.

### Focus during play

Starting or resuming requests fullscreen where supported. Switching tabs, leaving the window or exiting fullscreen pauses the game and hides the question. Resume gives a fresh question if the last one was interrupted. A regular web page cannot disable browser or operating system shortcuts. Use managed device or kiosk controls if you need to prevent app switching.

## Run locally

Serve the static files from the repository root with Python 3.

```sh
python3 -m http.server 8000 --directory docs
```

Open [localhost:8000](http://localhost:8000/). Use HTTP because the game imports JavaScript modules. No install, build step or API keys are needed.

Run the maths and progression tests with Node.js 22.12 or newer.

```sh
node --test
```

## Deploy

Merge the game files and hosting configuration into `main` before publishing. Both hosts serve the same `docs/` directory. Asset paths are relative so a project subdirectory works too.

### GitHub Pages

1. Open **Settings → Pages** in the repository.
2. Under **Build and deployment**, choose **Deploy from a branch**.
3. Select **main** and **/docs**, then click **Save**.
4. Wait for the Pages deployment to finish and use **Visit site**. The default project address is [reranko05.github.io/Infinite-maths/](https://reranko05.github.io/Infinite-maths/).

Further changes merged into `main` publish from the same directory. No custom workflow is needed. See [GitHub Pages publishing sources](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site).

### Vercel

Import the GitHub repository, keep the repository root as the project root, select **Other** as the framework preset and leave the build command empty. The [Vercel configuration](vercel.json) points the output directory to `docs`. Choose **Deploy**. See [Vercel build settings](https://vercel.com/docs/builds/configure-a-build).

### Quick check after deployment

Start a mixed game, type an answer, switch tabs during the next question and resume. Finish the game and reload. Verify the selected profile and its best score. Switch players, submit a wrong answer and confirm that **Try again** starts a new run at zero.

## Credits

The pixel art is drawn locally by the game. The bundled Latin subset of Nunito Bold is distributed under the [SIL Open Font License](docs/assets/OFL.txt).
