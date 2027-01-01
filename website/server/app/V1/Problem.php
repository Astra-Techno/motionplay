<?php
declare(strict_types=1);

namespace Site\V1;

use Site\Refused;

/** A refusal that tells the app something more, such as how many tries are left. */
final class Problem extends Refused
{
    /** @param array<string,mixed> $more goes into the answer beside `error` */
    public function __construct(int $status, string $message, public readonly array $more = [], int $retryAfter = 0)
    {
        parent::__construct($status, $message, [], $retryAfter);
    }
}
