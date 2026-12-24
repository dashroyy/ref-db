# The weekly table, and the count of the people online

The shared table of Rocket Design Simulator: companies are ranked by their points for the seven contracts of the week, and
every Monday at 00:00 UTC it starts again from nothing. GitHub Pages cannot store scores, so this small service does it. It
runs on Cloudflare Workers. It also counts how many people have the game open now.

**The game works without it.** While `SERVICE` in `src/data/league.ts` is empty, the game shows neither, and sends nothing.

## Switching it on

The names of the menus are from December 2026 and may have changed.

1. Open a free account at cloudflare.com, and confirm the email address.
2. In its dashboard, go to **Workers & Pages**, choose **Create application**, then **GitHub**. GitHub asks whether it may let the app
   “Cloudflare Workers and Pages” in: choose **Only select repositories**, and `ref-db`.
3. Pick `ref-db` from the list, and fill in the form:
   - Project name: `motor-table`, the name in `wrangler.jsonc`.
   - Build command: empty. Deploy command: as it is, `npx wrangler deploy`.
   - Path, under **Advanced settings** (other pages call it root directory): `service`. Without it Cloudflare finds the whole website, and
     would try to publish that.
   - Builds for other branches, also called preview builds: off. Each would put a copy of the service with its own address on the internet.
4. Choose **Save and Deploy**. After a minute or two the page of the project shows an address such as
   `https://motor-table.yourname.workers.dev`. Everyone can see that name in the middle. To change it: **Workers & Pages**, **Your subdomain**,
   **Change**.
5. Put the address in `src/data/league.ts`, without a slash at the end, and publish the site.

After that, each push to `main` deploys the service too, so the game and the table always score by the same rules. Each new version draws
the contracts of the week again. The points that are already on the table stay.

## How it counts

- The browser sends the design, never a score. The service draws up the same contract, checks that the motor is allowed in it, builds
  and fires the batch with the code of the game, and works the points out itself.
- The points are those of the bid against the rival's, from 0 to 100 for each contract. The best five of seven count.
- The player's call before the first firing is left out, because only the player's own browser saw it.

## How many are online

The bar along the foot of the game says, for example, “3 online”. Each page that somebody looks at holds a line to the service (a WebSocket to
`/here`), and the object `Room` counts the lines. A page lets go when it is closed, or has been in the background for a minute. A line that
is silent for two and a half minutes is cut, because that computer sleeps or has lost its network. Nothing goes over it but a dot every 50
seconds, and the count. Nothing is stored. The address of a caller marks its lines while they are open, so that one computer cannot
pretend to be a crowd: 40 lines for each address, 5000 in all.

One visit costs one request, and each twenty dots another one. The room sleeps in between.

## What it keeps

- The name and the logo of the company, its points with the time of each, and a short code that tells one motor from another.
- A hash of a random key that stands in the player's browser. No account, no email address, no internet address. Cloudflare's log of every
  visit would keep the address for some days, so it is off (`invocation_logs` in `wrangler.jsonc`), and only errors are written down.
- Results are deleted after five weeks, and a company with none left goes too. A player who leaves the table is deleted at once.

Rude names are refused (`src/names.ts`). To take a company off the table by hand, add a secret called `ADMIN` to the Worker in the
dashboard, with a long password as its value. The `tag` of a company is in the answer of `/week`:

    curl -X POST https://ADDRESS/hide -d '{"admin":"PASSWORD","tag":"TAG"}'

With `"hidden":false` in it, the company comes back.

## Limits of the free plan

By Cloudflare's documentation in December 2026: 100,000 requests a day, 5 million rows read from the store a day, and 30 seconds of
computing for each request to the part that works out the scores (a Durable Object); it names no smaller figure for the free plan. One
batch takes 0.1 to 0.6 seconds, and to draw a contract up to about 2. The table stays in memory, so the store is read only after something
has changed. If a limit is passed, nothing is charged: the game says that the table is not available, keeps the motor, and sends it later.

## Trying it here

    cd service && npm install
    npx wrangler dev --var "ORIGINS:http://localhost:4321"

`npm test` in the main folder also tests the service, if its packages are installed.
