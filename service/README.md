# The weekly table

The shared table of Rocket Design Simulator: companies are ranked by their points for the seven contracts of the week, and
every Monday at 00:00 UTC it starts again from nothing. GitHub Pages cannot store scores, so this small service does it. It
runs on Cloudflare Workers.

**The game works without it.** While `SERVICE` in `src/data/league.ts` is empty, the game shows no table and sends nothing.

## Switching it on

The names of the menus are from December 2026 and may have changed.

1. Open a free account at cloudflare.com.
2. In its dashboard, go to **Workers & Pages**, choose **Create**, then **Import a repository**, and pick `dashroyy/ref-db`.
3. Before the first deploy, set the **root directory** to `service`. Leave the deploy command as it is (`npx wrangler deploy`), and the
   build command empty. If it asks for a name, use `motor-table`, the name in `wrangler.jsonc`.
4. When it is deployed, Cloudflare shows an address such as `https://motor-table.yourname.workers.dev`. Put it in
   `src/data/league.ts`, without a slash at the end, and publish the site.

After that, each push to `main` deploys the service too, so the game and the table always score by the same rules.

## How it counts

- The browser sends the design, never a score. The service draws up the same contract, checks that the motor is allowed in it, builds
  and fires the batch with the code of the game, and works the points out itself.
- The points are those of the bid against the rival's, from 0 to 100 for each contract. The best five of seven count.
- The player's call before the first firing is left out, because only the player's own browser saw it.

## What it keeps

- The name and the mark of the company, its points with the time of each, and a short code that tells one motor from another.
- A hash of a random key that stands in the player's browser. No account, no email address, no internet address.
- Results are deleted after five weeks, and a company with none left goes too. A player who leaves the table is deleted at once.

Rude names are refused (`src/names.ts`). To take a company off the table by hand, add a secret called `ADMIN` to the Worker in the
dashboard, with a long password as its value. The `tag` of a company is in the answer of `/week`:

    curl -X POST https://ADDRESS/hide -d '{"admin":"PASSWORD","tag":"TAG"}'

With `"hidden":false` in it, the company comes back.

## Limits of the free plan

By Cloudflare's documentation in December 2026: 100,000 requests a day, and 30 seconds of computing for each request to the part that
works out the scores (a Durable Object); it names no smaller figure for the free plan. One batch takes 0.1 to 0.6 seconds. If a limit is passed, the game says that the table
is not available, keeps the motor, and sends it later.

## Trying it here

    cd service && npm install
    npx wrangler dev --var "ORIGINS:http://localhost:4321"

`npm test` in the main folder also tests the service, if its packages are installed.
