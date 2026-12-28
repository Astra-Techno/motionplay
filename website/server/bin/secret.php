<?php
// Prints a random text for "secret" or "setup_key" in config.php.
echo bin2hex(random_bytes(32)), "\n";
