# The weekly table, the count of the people online, and the community

The shared table of Rocket Engineer Simulator: companies are ranked by their points for the seven contracts of the week, and
every Monday at 00:00 UTC it starts again from nothing. GitHub Pages cannot store scores, so this small service does it. It
runs on Cloudflare Workers. It also counts how many people have the game open now, and keeps the motors that players share with each other.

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
   `https://motor-table.yourname.workers.dev`. If the build fails, look at its settings first: with `/` as the root directory it takes the
   whole website. Change it under **Settings**, **Build**, and press **Retry build**.
   Everyone can see the name in the middle of the address, and it can be the first part of your email address. Change it before you use the
   address: **Workers & Pages**, **Your subdomain**, **Change**.
5. Put the address in `src/data/league.ts`, without a slash at the end, and publish the site.

After that, each push to `main` builds the service too. Each new version draws the contracts of the week again. The points that are
already on the table stay.

The website and the service are built apart, so for some minutes one of them can be older than the other, and for longer if the tests of
the website or the build of the service fail. Then their rules can differ. Each motor says which rules it was made by (`GENERATOR` in
`src/lib/game/orders.ts`), and no motor is lost without a word: if the service is the older one, the game keeps the motor and sends it
again later. If the page is the older one, it tells the player to load it again and to deliver the batch once more. So if players write
that the table “is being updated” for more than an hour, look at the last build of `motor-table` in the dashboard.

A build of the service can fail although nothing is wrong with it: it happened twice in December 2026. On GitHub the commit then has a red
cross at “Workers Builds: motor-table”. To see whether the service itself is at fault, run `npm ci` and `npm run try` in this folder: it
builds the service without publishing it. If that works, press **Retry build** in the dashboard, or wait for the next push to `main`.

## How it counts

- The browser sends the design, never a score. The service draws up the same contract, checks that the motor is allowed in it, builds
  and fires the batch with the code of the game, and works the points out itself.
- The points are those of the bid against the rival's, from 0 to 100 for each contract. The best five of seven count.
- The player's call before the first firing is left out, because only the player's own browser saw it.
- A motor that cannot be sent now waits in the player's browser (`src/lib/game/waiting.ts`), and the game sends it again by itself. The
  status of an answer says whether that makes sense: 400 means never, and everything else means later.

## The weekly fly-off

One competition a week, Monday to Sunday (UTC), the same for everybody: each company enters one motor, every motor carries the same plain
test rocket straight up, and the highest flight wins. The rules are in `src/lib/game/flyoff.ts`, which the page reads too; the books are in
`src/flyoff.ts` here. It needs nothing new in the dashboard: no binding, no secret and no migration. Its tables live in the store of
the weekly table and are made when the service starts.

- `POST /flyoff` enters a motor, or replaces the one before: the design as a code, under the name and the logo of the company. The service
  checks the motor by every check of a contract and by the class of the week, and flies it itself. It believes no height that is sent.
  With `off: true` the entry of that browser is taken back. `body` is the shape of the rocket for race day and `paint` its paint (see below).
- `GET /flyoff` is the field of this week: for each company its name, its logo and how its motor flew. No motor is sent, so nobody copies
  one while its week runs. `?of=MONDAY` is the field of a week that is over (four are kept), and `&tag=TAG` adds the row of that browser.
- The rivals that fill a field up to eight are not here: every page works them out, from the week alone, and gets the same seven.
- Limits: 12 motors a day for a browser, 150 for a line of the network, 3,000 for everyone; and 20, 250 and 300 changes of the body or the paint alone. Names go through the filter of the table, and a
  company of the weekly table keeps its name for its own browser.
- `POST /hide` with the tag of an entry takes it out of the fly-offs, as it takes a company off the table.

A page from before the fly-off never asks for it. A service from before it answers "not found", and the page then flies the player against
the rivals alone. So the service can be published before the page, or after it.

### Race day

The motor decides most, the body of the rocket that carries it decides some, and luck decides the rest. The rules are in `src/lib/game/raceday.ts`, which the
page reads too. The first week with a race day is `RACE_FROM` there; the weeks before it go by the flight on paper, as they always did.

- `body` in `POST /flyoff` is a code of three characters: the fins (`3`, `4`, `6`), the nose (`r` round, `p` pointed, `n` needle) and the igniter
  (`g` gentle, `s` standard, `p` punchy). Without one a company flies the plain body (`4ps`), or keeps the one that it has. The same motor in
  another body is not checked or flown again. The answer repeats the body, so that the page knows that it arrived. A body that the service does
  not know is refused with "please try again", because the page was published first.
- While the week runs, `GET /flyoff` has nobody's body in it, not even that of whoever asks: the tags are public, so anybody can ask with any.
- `paint` is the code of the paint of the rocket, at most 48 characters of `0-9a-z.-`. The service looks at its form alone and no race reads it.
  Everybody may see it at any time. Without one the paint stays as it is, `""` takes it off, and one of another form counts as not said.
- The luck of a race is its seed, 128 random bits. It is drawn at the first question after the week is over and kept in the table `race`, so
  nobody can know it before. Then `?of=MONDAY` has the seed, the bodies, and the best of the day first, and every page flies the same race. With
  more than 50 companies each row also has its two places, `stands`: on the day, and on paper.
- The body and the paint are columns that the service adds to its table `flyoff` once, when it first starts with a store that does not have them.
  The rows that are there stay as they are, and an older service goes on working with the store. The live store also has a column `plan`, from
  2 January 2027: nothing reads it any more. A page from before race day sends no body and settles its final by the paper. A page that finds an older service waits a day for the seed of a final, and then goes by the paper too.

## Who is online

The bar along the foot of the game says, for example, “3 online”. Each page that somebody looks at holds a line to the service (a WebSocket to
`/here`), and the object `Room` counts the lines. A page lets go when it is closed, or has been in the background for a minute. A line that
is silent for two and a half minutes is cut, because that computer sleeps or has lost its network. A dot goes over it every 50
seconds, and the count comes back. Nothing is stored. The address of a caller marks its lines while they are open, so that one computer cannot
pretend to be a crowd: 40 lines for each address, 5000 in all.

One visit costs one request, and each twenty dots another one. The room sleeps in between.

The page “Online now”, beside the weekly table, shows which companies have the game open. Only companies that have joined the table are named,
because only they have agreed to it; everyone else is a number. The page of such a company gives its key over the line. The room asks the table
for the company behind it and keeps only its public tag, for as long as the line is open. `GET /online` puts name, logo, place and points to
the tags, so a company that has left the table, or was taken off, is not shown even while its page is still open.

## The community

On the page “Community” of the company window players share motors that they have designed, like those of others and open copies to build
on. There is no chat and no free text but two names. Share stands beside Save, on Design. It needs nothing new in the dashboard: the designs
live in the store of the table, in tables of their own (`src/community.ts`), and the rules that the page shares are in
`src/lib/game/community.ts`.

- What a browser sends: the design, a name for it of at most 24 characters, and the name and the logo of the company. The service reads the
  design as a motor and keeps only that; the words on its case and whatever else was in it are dropped. Both names go through the filter of
  the table. A company of the weekly table keeps its name: only its own browser shares under it.
- No picture and no number is sent or kept. Each page draws the motor and works out its four numbers from the design, so nobody can post a
  motor that claims more than it does.
- One motor is on the shelf once. A copy that is shared names the motor that it was built on by its id, and the service reads that name from
  its own books; when the original goes, the line goes.
- A like counts once for each browser and design and can be taken back. The design of the week is the most liked of those that were shared
  in the last full week, Monday to Sunday UTC.
- A day (UTC) has limits: 6 designs from one browser, 40 from one address and 500 from everyone; 150 likes, 100 counted copies and 10
  reports from one address. Above them is a ceiling for everyone together (3,000 likes, 2,000 copies, 300 reports), so that a flood from many
  addresses cannot use up the day of the weekly table, which shares the limits of the free plan.
- 3,000 designs are kept. When one more comes, the oldest one without a like goes, then the least liked.
- A design that three browsers have reported, each from another address, is hidden until you look at it. The reporter reads “Thank you” and
  nothing else, and the maker reads on “My designs” that it is not shown. One person with three browsers at one address hides nothing.

### Looking after it

With the secret `ADMIN` (see “Taking a company off the table”), in PowerShell. What was reported or is hidden:

    (Invoke-RestMethod -Method Post -Uri https://ADDRESS/shelf -Body '{"admin":"PASSWORD"}').rows | Format-Table id, name, company, reports, hidden

`hidden` is 1 after reports and 2 when you hid it. To show a design again for good, whatever is reported after that:

    Invoke-RestMethod -Method Post -Uri https://ADDRESS/shelf -Body '{"admin":"PASSWORD","id":"ID","hidden":false}'

Without `"hidden":false` the design is hidden. With `"maker":true` after the id, the same is done to everything that its browser has shared.
Without the secret nothing can be shown again, so a design that was reported away stays away until then.

## A week that is over

From Monday 00:00 UTC everyone can look at the motors of the week before, watch them fire under the name of their maker, and open them on
their own bench. `GET /week?of=2026-12-21` gives the table of that week as it ended, and `GET /motors?week=2026-12-21&tag=…` the motors of one
company in it. While a week still runs, both answer 404, so nobody can copy a motor whose points still count. A company that has left or was
taken off is gone from the old weeks too.

## What it keeps

- The name and the logo of the company, its points for each day, the motor behind them, and a short code that tells one motor from
  another. Nobody else is given the motor before its week is over, and it is kept without the name that the player gave it. The time of the
  points is kept too, because of two companies with the same points the first one stands first, but nobody can see it.
- A hash of a random key that stands in the player's browser. No account, no email address, no internet address. Cloudflare's log of every
  visit would keep the address for some days, so it is off (`invocation_logs` in `wrangler.jsonc`), and only errors are written down.
- To stop a flood, the service holds two lists of internet addresses: the calls of the last ten minutes, and how many calls came today. Both are
  only in the memory of the server and are never written down. An address goes from the first list ten minutes after its last call, as soon as
  anybody asks the service for something, and at the latest after twenty minutes. The second list is emptied at midnight UTC. Both are gone
  sooner when the server sleeps or starts again.

- Of the community: each shared design with its name, the name and the logo of the company, and the hash of a random key of the browser that
  shared it, so that only that browser can withdraw it. For each like, report and counted copy, the id of the design and the hash of the key
  of the browser. This key is another one than that of the table, unless the company has joined the table: then the key of the table is sent
  along once with each share, to prove the name, and is not kept.
- For the limits of a day, how often each address has shared, liked, copied and reported. The address itself is not kept: it is turned into
  one of 65,536 numbers with a random word that only the store has, so that some 65,000 addresses of the internet share each number. The
  counts go the day after. With a report the number stays as long as the design, because three reports must come from three addresses.

Results are deleted after five weeks. A company without results goes a week after it was last there. A player who leaves the table is
deleted from it at once. Only the browser with the key can do that, so without it a company stays until its results are five weeks old.
Cloudflare can bring a store back to any moment of the last 30 days, so whatever is deleted is gone for good only after 30 days.

Of a company that you have taken off by hand (see below), two things stay when it leaves or has no results any more: its tag, and its name
in small letters without gaps, so that it cannot come back. The logo, the key and the points go.

## From a phone

The page `https://ADDRESS/owner` lists what players have put up: companies, entries of the fly-off and shared motors. Each has a button that
hides it or shows it again. Above them, each of three parts can be paused: the weekly table (it can still be read), the fly-off and the
community. While a part is paused the game says so in one line, and keeps the motors and the entry that it could not send. Players can
always leave and take things back.

The page does nothing without the password. To set one: dash.cloudflare.com, **Workers & Pages**, `motor-table`, **Settings**, **Variables and Secrets**,
**Add**, type **Secret**, name `ADMIN`, and as its value a long password of letters and digits that is used nowhere else. Then **Deploy**.

## Taking a company off the table


Rude and hateful names are refused (`src/names.ts`), but no list finds them all. To take a company off by hand, first add a secret called
`ADMIN` to the Worker in the dashboard, with a long password of letters and digits as its value. The two commands are for PowerShell on
Windows. This one lists the first 200 companies, each with its tag:

    (Invoke-RestMethod https://ADDRESS/week).rows | Format-Table place, name, tag

And this one takes the company with this tag off:

    Invoke-RestMethod -Method Post -Uri https://ADDRESS/hide -Body '{"admin":"PASSWORD","tag":"TAG"}'

It answers with the name of the company and `hidden` 1. “Not found” means that the password is wrong. Keep the tag, because the first
command does not list the company any more: with `"hidden":false` after it, as in `"tag":"TAG","hidden":false`, the company comes back.

## Limits of the free plan

By Cloudflare's documentation on 1 January 2027 (developers.cloudflare.com: /workers/platform/limits/ and /durable-objects/platform/pricing/), each day
from 00:00 UTC: 100,000 requests, and as many again to the objects; 5 million rows read and 100,000 rows written; 13,000 GB-s. After the
requests every answer is an error page of Cloudflare; after the rows no object starts any more, so the table, the fly-off, the community
and the count of people all stop until 00:00 UTC. Nothing is charged. The paid plan (5 dollars a month) has no daily limits: 10 million requests and
50 million written rows a month are in it.

What it costs, measured in Cloudflare's own runtime on one computer:

| | requests | rows read | rows written |
|---|---|---|---|
| a page that is opened | 1 | 1 | 0 |
| a page that stands open for an hour | none, and 4 to the object | 0 | 0 |
| a page in the background | its line closes after a minute | 0 | 0 |
| an hour of play, with some looks at the table, the fly-off and the community | 20 to 40 | about 300 | 20 to 40 |
| “Online now” left open for an hour | 30 to 70 | 0 | 0 |
| a new company / a motor that counts / an entry for the fly-off | 1 | 3 to 10 | 5 / 2 or 3 / 6 or 7 |

So the requests are the first limit, at about 2,500 to 5,000 hours of play a day, or a hundred people at once all day. The lists of the
week are held in memory and kept up to date there; before January 2027 each motor read the whole week again, and some 500 players in a day would
have used up the rows. The object stays awake for ten minutes after a call or a look. Even awake all day it uses 11,000 of the 13,000 GB-s.
When the store cannot be asked, the service gives its last good table, if it has one, and the page keeps what it could not send and tries
again after about 1, 2, 4, 8, 16 and then 30 minutes, each half as long or half as long again by chance.

Each internet address has 180 calls in ten minutes and 5,000 a day, so that a school or an office behind one address can play. An address brings
at most 40 new companies a day (2,500 for everyone), and a company has at most 40 names or logos a day. The ceilings of a day together write at
most 75,000 rows and leave the rest to the table. This stops one script on one computer. It does not stop a stranger with many addresses, and 100,000
plain requests use up the day of the free plan whatever the code does.

## Trying it here

    cd service
    npm install
    npx wrangler dev --var "ORIGINS:http://localhost:4321"

If PowerShell says that running scripts is disabled, write `npm.cmd` and `npx.cmd` instead of `npm` and `npx`. `npm test` in the main folder
also tests the service, if its packages are installed.
