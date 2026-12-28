<?php
declare(strict_types=1);

namespace Site;

/** Something the caller may not do or typed wrongly. `getMessage()` is fit to be shown. */
final class Refused extends \RuntimeException
{
    /** @param array<string,string> $fields what is wrong with which field */
    public function __construct(
        public readonly int $status,
        string $message,
        public readonly array $fields = [],
        public readonly int $retryAfter = 0,
    ) {
        parent::__construct($message);
    }
}
