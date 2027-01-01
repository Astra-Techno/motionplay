# If there are paid plans one day

This release has one plan: free, for everybody. Nothing here charges anybody, and nothing can be switched on by mistake. This is the way to paid plans, when enough people play and the owner decides to. **Nobody is ever charged or moved to a paid plan silently.**

What is ready: the tables for plans, grants and subscriptions, the access decision with its cases, the free plan for every account, groups with presents, and the offline document. What is not built: billing, prices, buying, invoices, taxes, and anything that tells players about plans.

## The ten steps

1. **Decide with figures.** How many play, how often, which games, how many have accounts. Talk to some of them.
2. **Write down the offer.** Which games stay free, what a plan holds, the price, the trial, for whom (family, school, studio). Have a lawyer and an accountant read the terms, the refunds and the taxes (GST in India). Children never buy.
3. **Choose how to be paid,** after reading the stores' rules below.
4. **Build billing on the server.** The payment provider's messages are checked, repeated ones change nothing, and only a confirmed payment ends in a `customer_plans` row with the source `billing`. The access decision never reads `subscriptions` itself.
5. **Try it in the provider's test mode:** buying, renewing, a failed card, cancelling, refunds, a message twice, a message late.
6. **Decide what today's players keep.** Every account has the free plan, and the founding members have their group. Give them what was really promised, as a grant with a clear end or a clear "until taken back". Do this **before** anything is marked premium.
7. **Prepare the games.** Mark premium games, and take them out of the free plan with a step of the tables (`plan_games`). A game that stays in the free plan stays free, whatever its mark. Publish an app that can show and sell plans, then set the least version.
8. **Tell people early,** at least 30 days before: what changes, what stays free, what it costs, that nothing happens by itself. In the app and by e-mail, in English and Tamil.
9. **Switch it on for a small group first.** Unlock `subscription_enabled` and `payment_enabled` in `website/contracts/app-settings.json` with a new release. Switch subscriptions on while `all_games_free` is still on: nothing changes for players, and the figures show whether everything fits. Then switch `all_games_free` off.
10. **Watch and help.** Look daily at refusals with `needs_plan`, failed payments and complaints, and answer people fast.

## Rules that always hold

- No card is asked for a free account. No free account turns into a paid one. A trial ends by itself and charges nothing, unless the person agreed to exactly that, with price and day, before.
- A purchase is a yes from the person themselves, with the price, the period and how to cancel beside the button.
- Cancelling is as easy as buying, and what was paid for stays until its end.
- Progress, players and the account never depend on a plan.
- Nobody sees a locked game before they have been told.

## The way back

| When | What to do | What happens |
| --- | --- | --- |
| At once | Dashboard, App settings: switch `all_games_free` on | Every game is free again. Nobody loses a plan |
| Then | Back to the settings version before | The same, as a new version in the history |
| If the program is at fault | The release before, as in `website/server/README.md` | The tables stay. Payments of the time between have to be looked through by hand |

Switching back does not stop payments that run at the provider. Pause new sales there first, and refund what people paid for and do not get. Devices that are offline follow at their next visit.

Try the way back before step 9, on a copy.

## The stores' rules, to check first

These change often and differ by country. **Read them again at the source before step 3.** Nothing here is legal advice, and these points were not checked against the rules of the day.

- **Google Play** normally asks for its own billing when an app sells digital things such as games or levels, with a share for Google. Some countries, India among them, have had other choices under conditions.
- **Apple** has similar rules, should there be an app for iPhone or iPad one day.
- **Android TV and TV boxes:** the same account may be bought on a phone. What the TV app may say about buying elsewhere has to be read up.
- **An APK from our own website** is under no store's billing rules, but under the law on recurring payments, prices, refunds and consumer protection. In India, recurring card and UPI payments need the customer's own mandate.
- **Apps for children and families** have stricter rules for selling and for advertising.
- **Licences for studios, schools and events** sold by quotation and invoice are another business than a plan in the app. Check how the stores see an app that only unlocks them.
