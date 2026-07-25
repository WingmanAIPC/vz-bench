# VZ Bench

A floor tool for Verizon reps. It answers one question fast: **what does this
customer actually qualify for, and what is it worth?**

Built for a phone in a pocket and a MacBook on a counter. It never submits an
order. It stores nothing about a customer unless a rep presses Save, and then
only what they typed.

## Running it

```bash
npm install
cp .env.example .env.local   # then fill it in
npm run dev
```

`.env.local` needs:

| Variable            | What it is                                                    |
| ------------------- | ------------------------------------------------------------- |
| `REP_PINS`          | `rep:pin,rep:pin` — 4 to 8 digits each                         |
| `SESSION_SECRET`    | 32 random bytes: `openssl rand -hex 32`                        |
| `SUPABASE_URL`      | Optional. Blank runs the app without saved quotes.             |
| `SUPABASE_SECRET_KEY` | Optional, but see below — the publishable key will not do.   |

```bash
npm test        # engine acceptance tests
npm run lint
npm run build
```

## Saved quotes, and why the key matters

Everything works without Supabase. Quotes just live in the tab, and Settings
says so.

To turn saved quotes on, run `supabase/migrations/20260725210000_saved_quotes.sql`
in the SQL editor and set `SUPABASE_URL` and `SUPABASE_SECRET_KEY`. Then
`/settings` will report the connection and how many quotes are stored, and
`GET /api/health/supabase` gives the same answer as JSON.

**It has to be the secret key** (`sb_secret_…`), not the publishable one, and it
must not carry a `NEXT_PUBLIC_` prefix. The reason is worth understanding rather
than working around:

Reps sign in with a PIN and a cookie this app signs itself. There is no Supabase
Auth, so Postgres only ever sees the `anon` role, and row level security has no
identity to write a policy against. A publishable key is designed to be public —
it ships in the JS bundle. So a policy loose enough to let that key read
`saved_quotes` is a policy that publishes every customer's name, carrier and
bill to anyone who opens devtools. Leave RLS closed and the publishable key can
do nothing at all. There is no setting in between.

Hence: RLS on, **no policies**, and all access from server routes with the
secret key, which bypasses RLS. Do not add a permissive policy to that table.

The rep id always comes from the session cookie, never from the request body,
and every query is filtered by it. Since the secret key bypasses RLS, that
filter is the only thing separating one rep's pipeline from another's.

A saved quote keeps both the wizard inputs and a frozen snapshot of the headline
numbers. That redundancy is deliberate: promos turn over weekly, so replaying a
three-week-old quote against today's table gives a different answer, and the
customer is standing there holding the old one.

## Deploying

Push to a private GitHub repo and import it in Vercel. Set the same environment
variables in the Vercel project.

Turn on **Vercel Deployment Protection** as well. The PIN gate is the app's own
lock, but its rate limiter lives in process memory, so it resets on cold start
and is not shared between serverless instances. Deployment Protection is the
control that actually holds at the edge.

## How eligibility works

`lib/engine` is the part that matters. Everything else is a screen on top of it.

Promos are evaluated **per buy device**, because Verizon's offers attach to a
purchase rather than to an order. A three-line order with an iPhone and a Galaxy
gets each handset its own offer. The whole basket stays visible so cross-device
conditions like "with the purchase of any 5G iPhone" can be checked.

### The four categories

Every offer sorts into one of the four buckets reps use on the floor, and the
guide's exclusion language is written in those same terms — "not stackable with
trade offers or other standalone device offers":

| Category           | What defines it                               |
| ------------------ | --------------------------------------------- |
| `trade`            | Requires a trade-in                           |
| `new-line`         | Requires a new line; upgrades excluded        |
| `connected-device` | A watch or tablet attached to a phone         |
| `standalone`       | Device discount with no new line and no trade |

Category drives **grouping, not stacking**. The obvious move is to derive
conflicts from it, and it is wrong: the Switcher gift card is a new-line offer
that rides on top of a trade, and Pay Off Your Phone stacks with everything.
There is a fifth internal bucket, `rebate`, for those account-level gift cards,
which are not device discounts and do not belong in the rep's four.

What is enforced instead is an invariant, checked in the tests: every promo
outside `rebate` must declare a conflict rule. A new offer added without one
fails the build rather than silently stacking with a trade and overstating a
quote by four figures.

Conflicts themselves are **scoped**, because the guide's exclusions are scoped:

| Field               | Scope                            | Example from the guide                                    |
| ------------------- | -------------------------------- | --------------------------------------------------------- |
| `exclusivityGroup`  | Same buy device                  | "A single Buy can qualify for one BMSM of each device type" |
| `conflictsWithTags` | Same device, or the device it attaches to | "Does not stack with GTI or No Trade Offers"      |
| `conflictsWith`     | Whole order                      | An explicit, hand-written deny                             |

Getting that scoping right is what makes the headline case work: a no-trade
iPhone offer kills the $120 Apple Watch attach *on a different device*, while an
iPad attach survives the same path. A per-device conflict graph misses it.

Precedence when two promos meet, highest first:

1. an explicit `conflictsWith` in either direction — **deny beats allow**
2. an explicit `stacksWith` in either direction — affirms a designed pair
3. a tag conflict or a shared exclusivity group

Step 2 sits in the middle so the $270 Switcher gift card keeps riding on the
$830 tiered trade, while a hand-written deny still wins over everything.

The winning combination is a maximum-weight independent set over the conflict
graph, solved exactly per connected component. Greedy would be shorter and would
occasionally pick a lone $1,000 offer over an $830 trade *plus* a $270 gift card.

### Trade-in tiers

Tier is a property of the **(handset, offer) pair**, not of the handset. The
three tiered-trade offers publish near-identical Tier 1 lists with small
differences, so a Galaxy S21 is Tier 1 on the $830 Apple offer and Tier 2 on the
$1100 Samsung one — a $415 swing on the same phone in the same basket.

So the rep picks what the customer is actually holding and `data/tradeTiers.ts`
resolves tier per offer. The device step names every offer's verdict, which is
the only way that split is visible to anyone.

The lists are composed from named groups (`GALAXY_S21_FLAGSHIPS`,
`GALAXY_FOLDABLES_3`, and so on) rather than written out three times, so the
weekly reconcile only has to read the differences.

Tier 2 is a floor rather than a rejection — the guide defines it as "any other
smartphone not listed in Tier 1" — so an unrecognised handset resolves to Tier 2
instead of erroring, which is also correct for the long tail nobody will
enumerate.

### Near misses

A promo blocked by exactly one *changeable* condition — plan tier, port-in,
trade tier, missing trade — is re-evaluated with that condition met and reported
with the real dollar delta. "Move to Ultimate — adds $270" is the single most
useful sentence the engine produces, and a plain eligible/ineligible split
cannot produce it.

## Updating promos each week

Promos are **never deleted**. A customer quoted three weeks ago will come back
holding that offer, and the rep needs to see what it was.

To retire one, set `effectiveThrough` to a past date. It drops out of results
and stays visible behind "Show expired" on `/promos`.

Two honesty flags exist so the app never invents money:

- `verified: false` — transcribed from a source too poor to fully trust. Shown
  as a badge.
- `valuesPending: true` — eligibility is encoded but the payout table was not
  legible. The promo still appears, so the rep knows to check it, and the tape
  refuses to total it.

Where a table prints both a discount and the resulting "as low as $X/mo", the
two constrain each other: the discount plus 36 of those payments is the retail
price. Reading a value off two plan columns and getting the same retail both
times is what separates a transcription from a guess, and it is why the iPhone
and Samsung tables are marked verified while the watch tables are not. It also
gives `data/devices.ts` its retail prices, which prefill the device step.

## Where the non-promo pricing comes from

`config/pricing.ts` and `config/protection.ts` are transcribed from the Customer
Recommendation Worksheet, not scraped.

The myPlan per-line figures are **net of the automatic Account-Level National
Growth Discount** — $10/mo on one line, $15 on two, $20 on three or more. That
is why the worksheet's per-line and total columns never divide evenly: three
lines of Ultimate is $210 gross, less $20, which is the $63.33 per line in the
table. `growthDiscount()` exists so a test can add it back and reproduce the
printed sheet, which is what confirms the transcription.

Retail device prices were derived from the promo tables rather than scraped, and
spot-checking against Best Buy's own listing for the iPhone 17 Pro returns the
same $1,099.99. Scraping was tried and rejected on purpose: bestbuy.com blocks
plain requests, and what does come back is sale pricing, which changes weekly and
would silently move every quote.

Protection is Best Buy's, not Verizon's. Verizon Mobile Protect is not quoted at
all. The add-ons step compares the sum of per-device AppleCare+ and Geek Squad
plans against two years of My Best Buy Total and names the cheaper one, because
the answer flips at around two covered devices and is easy to get wrong by eye.
Selecting Total surfaces the caveat that the coverage dies with the membership.

## What is not confirmed yet

Anything below is either a placeholder or unread. `/settings` lists it and lets
a rep replace it; every quote tape footnotes it.

- **Samsung and Android tiered-trade payouts.** Five offers (OSTs 409208,
  408433, 409917, 409915, 410005) have eligibility and Tier 1 lists encoded but
  no dollar amounts. They came from photographs of a monitor; the Tier 1 device
  lists are legible, the payout tables are not — only the Ultimate column
  survives, and plan tier is exactly what drives the payout. Fixing this needs a
  screenshot taken on the machine rather than a photo of the screen, or the PDF
  pages themselves.
- **OST 409182.** Printed on both the iPad tablet trade and the Android tablet
  trade. One of the two is a misread; both carry a note until it is settled, and
  a test enforces that any shared OST is flagged rather than silently duplicated.
- **AppleCare+ on older iPhones and on iPads and watches.** The worksheet prices
  AppleCare+ for the iPhone 17 family only. An older iPhone is priced at the
  nearest tier and the add-ons step says the price is assumed; iPads and watches
  fall to a Geek Squad price band instead.
- **Activation and upgrade fees.** Assumed at $40.
- **Commission rates.** Two conflicting sets were supplied. `config/comp.ts`
  uses one and shows nothing to anyone until that is settled.
- **Channel differences.** Pay Off Your Phone and the BYOD upgrade appear in the
  Omni view of the 7/23 guide but not the CoreBlue one. Encoded that way; worth
  confirming it is a real channel restriction rather than a filtered export.

## Layout

```
app/            screens — login, home, /promos, /quote wizard, /settings
lib/engine/     eligibility, conflict resolution, near misses
lib/quote/      wizard state, draft persistence, quote math
lib/auth/       PIN check, jose session, rate limiting
data/           promos, the buy catalogue, and per-offer Tier 1 trade lists
config/         plan pricing, perks, fees, commission
tests/          the six conflict cases, as acceptance criteria
```
