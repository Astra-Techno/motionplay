<?php
part('The website learns whether accounts are open');
$write(['accounts' => ['on' => false]] + $config);
ok(!str_contains($new()->get('/api/settings')->body, 'accounts'), 'off: the website hears nothing of accounts');
same('accounts_off', $new()->get('/api/v1/config')->answer()['error'], 'and nobody gets an answer there');
$write(['accounts' => ['on' => true, 'origins' => ['https://games.example.test']]] + $config);
same(['on' => true], $new()->get('/api/settings')->answer()['accounts'] ?? null, 'on: that one word, and nothing else of config.php');
$write($config);
