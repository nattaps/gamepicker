PS4 Game Library - Setup Guide
==============================

What this site does
-------------------
It has three pages:

1) Customer page (index.html)
   Customers see your games and prices, search, add games to a cart, and send
   you the order. The page is in Arabic.

2) Downloads page (downloads.html)
   The same full game list, made for posting online. It has no cart and no
   ordering, so customers only browse. Share this link on Facebook, WhatsApp,
   or anywhere else.

3) Owner page (admin.html)
   You add and edit games, set prices, and write which hard drive each game is
   on. You also set the shop name and currency.

The hard-drive info is only on the owner page. Customers never see it.

Orders are sent with one button using a small Telegram bot: it delivers the
order straight to your Telegram. The customer does not need a Telegram
account. You can add a second person by putting their Telegram ID on the owner
page.

The site is free on Cloudflare's free plan. You do not need to install
anything on your computer.


Files
-----
index.html               Customer page
downloads.html           View-only download list
admin.html               Owner page
style.css                Look and layout
logo.svg                 Shop logo (yellow)
logo-white.svg           Shop logo (white, used on the yellow header)
lib.js                   Cart math and image helper
app.js                   Customer page code
downloads.js             Downloads page code
admin.js                 Owner page code
functions/api/games.js   Game list server (Cloudflare)
functions/api/order.js   Telegram order sender (Cloudflare)
functions/api/upload.js  Saves a chosen game photo (Cloudflare)
functions/api/image.js   Serves saved game photos (Cloudflare)
schema.sql               Creates the database tables
tests/check.js           Optional cart math test (needs Node)


Setup - once, about 15 minutes
------------------------------

Step 1: Put the files on GitHub
- Go to github.com and make a free account (or sign in).
- Click + then New repository.
- Name it gamepicker. Choose Private (or Public, both work). Click Create.
- On the repo page, click "uploading an existing file".
- Drag all the files from this folder into the page. Make sure the functions
  folder goes too: functions/api/games.js and functions/api/order.js.
- Click Commit changes.

Step 2: Create the Cloudflare site
- Go to dash.cloudflare.com and make a free account.
- Open Workers & Pages.
- Click Create application.
- Do NOT choose Workers, "Upload assets", or a Worker Git import. Those
  create a Worker, and a Worker with only static files cannot use a database.
- At the bottom of the page, look for the link "Get started" or "Continue to
  Pages" under Cloudflare Pages. Click it.
- Choose "Import an existing Git repository".
- Connect your GitHub account, choose the gamepicker repo, click Begin setup.
- Project name: gamepicker
- Framework preset: None
- Build command: leave it empty
- Build output directory: /
- Click Save and Deploy.
- You will get a link like: https://gamepicker.pages.dev

If you see this error:
"Bindings cannot be added to a Worker that only has static assets."
then you created a Worker, not a Pages project. Delete that Worker and repeat
this step, making sure you click "Continue to Pages".

Step 3: Create the database
- In Cloudflare, open Workers & Pages, then D1 SQL Database, then Create
  database.
- Name it gamepicker, click Create.
- Open the database, then the Console tab.
- Open schema.sql, copy everything, paste it in the Console, click Execute.

Step 4: Connect the database to the site
- Open Workers & Pages, then your gamepicker project, then Settings, then
  Functions.
- Under D1 database bindings, click Add binding.
- Variable name: DB
- D1 database: gamepicker
- Click Save.

Step 5: Set the admin PIN
- On the same Settings page, open Variables and Secrets (or Environment
  variables).
- Click Add:
  Name: ADMIN_PIN
  Value: a secret code, 6 digits or more
  Type: Secret
- Click Save.
- Important: after adding the binding and secret, you must publish again.
  Open Deployments, open the latest one, and click Retry deployment.

Step 6: Turn on Telegram orders (required)
- A Telegram bot sends orders straight to you. Customers do not need Telegram.
- In Telegram, search for @BotFather and press Start.
- Send /newbot. Pick a name for the bot. Then pick a username that ends with
  "bot" (for example: myshop_bot).
- BotFather gives you a long token (letters, numbers, and a colon). Copy it.
- Search for @userinfobot and press Start. It shows your number (ID). Copy it.
- In Cloudflare, open Settings, then Variables and Secrets. Add:
  Name: TELEGRAM_BOT_TOKEN   Value: the token   Type: Secret
  Name: TELEGRAM_CHAT_ID     Value: your ID     Type: Secret
- Publish again: Deployments, latest deploy, Retry deployment.
- Important: open a chat with your new bot, press Start, and send it any
  message. Without this, the bot cannot send you orders.
- Open the owner page. If it says "Telegram is set up", you are done. If not,
  customers cannot send orders until you finish this step.

To send orders to a second person too:
- Ask them to open the bot in Telegram (the same bot that sends orders) and press
  "Start". Without that the bot cannot message them at all.
- Ask them to open @userinfobot, press Start, and send you the number it shows
  (their ID).
- Open the owner page, put that number in "معرّفات تيليجرام إضافية", and press
  "اختبار إرسال تيليجرام". You will see ✅ next to every ID that works and ❌
  with Telegram's reason for the ones that do not.
- Then press "حفظ التغييرات". Every new order goes to you and to them.
- For a group, add the bot to the group, send any message in the group, then
  put the group ID (it starts with a minus sign) in the same field.

Step 7: Enter your shop details and games
- Open: https://your-project-name.pages.dev/admin.html
- Enter the admin PIN.
- Under "Shop details", enter the shop name and the currency.
- Add your games: name, price, category (optional), hard-drive location (for
  you only). For the photo, press "اختيار صورة من الجهاز" and pick a picture
  from your computer, or paste an image link. Press "Save changes".
- Click "Save changes".

Step 8: Give customers the link
- https://your-project-name.pages.dev
- Share this link or make a QR code from it and put it in the shop.


How orders work
---------------
1) The customer opens the site and adds games to the cart.
2) The cart button at the bottom left opens the order panel. The customer must
   type a name. Phone number and a note are optional.
3) They press "Send order". The bot sends it to you directly. The customer sees
   "sent" within about a second; a slow Telegram call finishes in the
   background.
4) You contact them and agree on the details. They bring the PS4 to the shop.
5) Payment is on pickup or by transfer. The site does not take money.


Good to know
------------
- The PIN is weak by design, as you asked. Use 6 digits or more and keep it
  private. Anyone who knows it can change your prices.
- Forgot the PIN? Change it in Settings, then Secret, then publish again.
- Telegram orders come from the bot, so ask the customer to type a phone
  number so you can reply.
- Keep the bot token and Telegram ID in Cloudflare secrets. Do not put them on
  GitHub and do not share them.
- If the Telegram secrets are missing, the send button is disabled and the
  customer sees a message that orders are off. Finish Step 6 to fix it.
- Chosen photos are shrunk to a 480x640 cover before saving, so they load
  fast. They live in the database; no extra service or setup is needed.
- The category you type for a game becomes a filter on the shop page and the
  downloads page. Games with no category still appear under "All categories".
- The downloads page shows every game, just without a cart or an order button.
- The cart is saved only in the customer's browser. If they clear the browser,
  the cart is gone.
- To update the site: edit the files on GitHub. Cloudflare publishes the
  changes automatically after about a minute.
- Do not delete the row with id=1 in the database. All games and settings are
  stored in that row.
- Backup: in D1, open the Console and run:
    SELECT data FROM store;
  Copy the result and save it. To restore it, use:
    UPDATE store SET data='...' WHERE id=1;
- Selling copies of PS4 games may break Sony's terms and copyright law, and
  payment providers may refuse to serve you. That risk is yours.
