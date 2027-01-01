<?php
// Copy to config.php in this same folder (the private one, NOT the public one) and fill in.
// Never put the copy into git or into the public folder: it holds passwords.
// Some hostings prefer a file .env or the environment: see .env.example. What stands there wins.
return [
    'db' => [
        'host' => 'localhost',
        // 'port' => 3306,
        // 'socket' => '/var/lib/mysql/mysql.sock',
        'name' => 'YOUR_DATABASE',
        'user' => 'YOUR_DATABASE_USER',
        'password' => 'YOUR_DATABASE_PASSWORD',
    ],

    // 64 random letters and digits. Make them with: php bin/secret.php
    // (or type at least 40 random ones yourself). It can be changed later: players stay signed in, but
    // their devices count as new ones, and the team sets up its second step again (before you change it,
    // take your own away under "Your account").
    'secret' => '',

    // Only for setting up: a long text you make up now and type once on /admin/?p=setup.
    // The page does not work without it. Empty it afterwards.
    'setup_key' => '',

    // How e-mail leaves: 'off' (nothing is sent, all is kept), 'mail' (the hosting's own mail),
    // or 'smtp' (an e-mail account, usually more reliable). Codes for signing in need it too.
    // 'file' writes mails into 'folder' instead: only for your own computer, with 'allow_http'.
    'mail' => [
        'how' => 'off',
        'from' => '', // for example 'hello@example.com', an address of the site's own domain
        'name' => '', // who it is from; empty: the brand name from the dashboard
        'folder' => '',
        'smtp' => [
            'host' => '',
            'port' => 587,
            'security' => 'starttls', // 'starttls' (587) or 'tls' (465)
            'user' => '',
            'password' => '',
        ],
    ],

    // Only behind a proxy such as Cloudflare: the header that holds the visitor's address, for
    // example 'CF-Connecting-IP'. The proxy has to write it itself, over anything the visitor sent.
    // Leave it empty otherwise, or anybody could pretend.
    'address_header' => '',

    // Accounts for the people who play. While 'on' is false, nobody sees anything of them and the app
    // works as before. Read docs/account-growth-platform/EMAIL_OTP_SETUP.md and GOOGLE_SIGNIN_SETUP.md first.
    'accounts' => [
        'on' => false,

        // The team needs a code from an app on the phone before it opens pages about customers and the
        // apps. Leave it on. false is only for trying it out.
        'two_step' => true,

        // Other addresses of your own whose pages may use the accounts, each with https:// and without a
        // slash at the end, such as 'https://play.example.com'. The website itself need not be here.
        'origins' => [],

        // From the Google Cloud Console. Empty: no button "Sign in with Google".
        'google' => [
            'web_id' => '',     // client of the kind "Web application"; the Android app uses this one too
            'web_secret' => '', // its secret. Only here, never in the app, in git or in a chat
            'app_ids' => [],    // further client ids whose tokens are taken; normally empty
            'callback' => '',   // empty: https://YOUR-SITE/api/v1/auth/google/callback
        ],

        // Which version of your terms people accept when they open an account, such as '2027-01'.
        'terms' => '',

        // How long somebody stays signed in: so many days without a visit, and at the longest a year.
        'webDays' => 30,
        'appDays' => 90,
        'longestDays' => 365,
        'accessSeconds' => 900, // a copied key is worth nothing after this
        'graceSeconds' => 20,   // for two windows of one browser that ask at the same moment

        // Codes by e-mail. The limits are for one address, one device (an installation) and one network.
        // A hall full of people on one Wi-Fi is one network.
        'codes' => [
            'minutes' => 5,
            'againSeconds' => 60,
            'tries' => 5,
            'perAddressHour' => 6,
            'perAddressDay' => 15,
            'perInstallHour' => 10,
            'perNetworkHour' => 120,
            'triesPerAddressDay' => 30,
            'triesPerNetworkHour' => 300,
            // One network's part of the limits for an address, so that a stranger cannot lock its owner out.
            'perAddressFromNetworkHour' => 4,
            'perAddressFromNetworkDay' => 8,
            'triesPerAddressFromNetworkDay' => 15,
        ],

        // How many days figures about the use of the games are kept: single events (15 to 400) and who was
        // active on which day (62 to 800). The sums of each day stay. The privacy page on the website
        // names both numbers: change them there first (website/src/content/legal/privacy.ts).
        'figuresDays' => ['events' => 60, 'active' => 400],

        // The private key (a PEM file beside this one, outside the public folder) that signs what the app
        // may open without the internet. Empty: no such document. See OFFLINE_ACCESS.md.
        'offline_key' => '',
        'offline_days' => 30, // how long such a document is good
    ],

    // Only for trying it on your own computer without https.
    'allow_http' => false,
];
