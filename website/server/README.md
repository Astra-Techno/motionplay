# The weekly top 10

One small PHP file and two tables. The website works without them; then every visitor sees only the
scores made on their own device.

1. In the hosting panel create a MySQL database and a user for it, and run `schema.sql` in it.
2. Copy `site-config.sample.php` as `site-config.php` one folder **above** the public folder and
   fill it in. It holds the password: never put it into the public folder or into git.
3. Copy `api/top10.php` to `api/top10.php` in the public folder.
4. Set `top10: '/api/top10.php'` in `site.config.ts` and build the website again.

It keeps a nickname (12 letters at most), the points, the week and the time. Against flooding it
keeps a one-way code of the sender's address for an hour: 20 scores an hour from one address. Points
come from the visitor's browser, so somebody who knows how can send a made-up number up to the
limit: good enough for fun, not for prizes. `blocked` in the settings lists words that no nickname
may contain. To take a name off the list: `DELETE FROM top10 WHERE name = '...'`.
