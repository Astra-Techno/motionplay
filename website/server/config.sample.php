<?php
// Copy to config.php in this same folder (the private one, NOT the public one) and fill in.
// Never put the copy into git or into the public folder: it holds passwords.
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
    // (or type at least 40 random ones yourself). Changing it later is safe.
    'secret' => '',

    // Only for setting up: a long text you make up now and type once on /admin/?p=setup.
    // The page does not work without it. Empty it afterwards.
    'setup_key' => '',

    // How e-mail leaves: 'off' (nothing is sent, all is kept), 'mail' (the hosting's own mail),
    // or 'smtp' (an e-mail account, usually more reliable).
    'mail' => [
        'how' => 'off',
        'from' => '', // for example 'hello@example.com', an address of the site's own domain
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

    // Only for trying it on your own computer without https.
    'allow_http' => false,
];
