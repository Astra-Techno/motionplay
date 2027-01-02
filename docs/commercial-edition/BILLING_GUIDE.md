# Money at the desk

The app **writes down** money. It takes no payment, talks to no bank, and sends nothing anywhere. The cash is in your drawer and the UPI payment is in your own UPI app.

This is a plain receipt book, not accounting software, and its receipt is not a tax invoice. Ask your accountant what a receipt of yours must show and whether you need GST invoices.

## Prices

The owner writes them in Settings, in rupees, with every tax in them. There are no example prices in the app. A package without a price, or one that is hidden, can't be started.

## Taking a payment

1. Start a session and choose the package.
2. Choose how they pay.
   - **Cash**: press "I have ₹…: start" when it is in the drawer.
   - **UPI**: the screen shows a code with your UPI id and the amount. The player scans it with their own app. Look into **your** UPI app. Only when the money is there press "I have seen ₹… come in". A picture on the player's phone is no payment.
   - **Card, other**: on your own machine. Write at most the last digits of the reference. Of a card number only the last four digits are kept, whatever is typed.
3. "Start now, payment waits" begins the session and leaves the payment open. It is shown on Now and under Money until somebody confirms it or closes it.

The app never confirms a UPI payment by itself. It can't see one.

## Receipts

Each confirmed payment gets the next number of its station, such as S1-00042, without gaps. Payments that wait, are closed, or were for nothing have no number. A receipt can be printed or saved as a picture, again at any time. It shows the studio's name, your own lines, the GST number if you wrote one, and no name of the player.

## Discounts and free sessions

Who may give them is a setting: owner only (to begin with), all staff, or nobody. Each needs a reason. A discount never makes the price less than nothing. Demonstrations are always free and counted apart.

## Giving money back

Open the payment under Money, then "Give money back". Say how much and why. It is never more than was paid, over all refunds of that payment together. An operator can give back up to the owner's limit, which begins at ₹0. The app only writes it down: you hand over the money yourself.

## Mistakes

Nothing is ever changed or deleted. Each correction is a new line with the name of who made it.

| What happened | What to do |
| --- | --- |
| Cash pressed, but it was UPI | Open the payment, "Wrong method". The total stays the same |
| Confirmed, but the money never came | "Give money back" for the whole amount, with that reason |
| They left without paying | Open the waiting payment, "It will never come" |
| Started by mistake | End the session; close the payment or give it back |

## At the end of the day

1. Money, Today: compare **Cash** with the drawer and **UPI** with your UPI app.
2. Clear what is still waiting.
3. Checks: save the payments table, and a copy of the day.

Older months stay readable: choose the month under Money. Money can be given back for an old payment too; it then counts on the day it is given back.

"Kept" is what came in minus what was given back, on the day it happened: a refund today for yesterday's session is in today's numbers.

In the payments table each line is a payment of the chosen time, with what was given back on it until now. So its sum can differ from "Kept" when a refund was made on another day.

## The numbers that always hold

Tested with thousands of commands in random order: the money equals the confirmed payments minus the refunds, no payment is given back beyond what was paid, no time is negative, receipt numbers have no gaps, and reading the record again gives the same state.
