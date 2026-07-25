# VZ Bench

A floor tool for Verizon reps. It answers one question fast: **what does this
customer actually qualify for, and what is it worth?**

Built for a phone in a pocket and a MacBook on a counter. It never submits an
order and it stores no customer information.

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
| `SUPABASE_SECRET_KEY` | Optional. Server-only; never expose it to the client.        |

```bash
npm test        # engine acceptance tests
npm run lint
npm run build
```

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

Conflicts are **scoped**, because the guide's exclusions are scoped:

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
- **Protection pricing.** Not in the promo guide. Contributes nothing to a quote
  until set.
- **Home internet.** Tiers, pricing, and the mobile bundle discount are unknown.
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
