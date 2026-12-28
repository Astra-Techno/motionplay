<?php
// Copy to site-config.php, one folder ABOVE the public one, and fill in. Never commit the copy.
return [
    'dsn' => 'mysql:host=localhost;dbname=YOUR_DATABASE;charset=utf8mb4',
    'user' => 'YOUR_USER',
    'password' => 'YOUR_PASSWORD',
    // Any long random text, for the one-way codes.
    'secret' => 'CHANGE_ME',
    // Words that no nickname may contain, in any language.
    'blocked' => [],
];
