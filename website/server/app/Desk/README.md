Pages of the dashboard about players and games. Each class lists, like `app/Admin.php`:

- `PAGES` page => right, `ACTIONS` action => right, `SAID` short name => words
- `MENU` page => [page, words, icon, right]: a line in the menu
- `UNDER` page => page of the menu that it belongs to
- `data($p, $q, $user)` what a page shows; `run($do, $user, $in, $q)` what a form does

Views lie in `app/views/`. Rights are in `app/Auth.php`. The rights named in `Admin::STEP` also need the second step at the sign-in (`Desk\Step`).
