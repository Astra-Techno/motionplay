<?php
/** The dashboard. Everything is one address with ?p=..., so it needs no rewriting. */
declare(strict_types=1);

require (require dirname(__DIR__) . '/find.php') . '/app/boot.php';

Site\Admin::answer();
