<?php
declare(strict_types=1);

namespace Site;

final class MailProblem extends \RuntimeException
{
    /** @param bool $all the mail server itself is the problem, so other mails would fail too */
    public function __construct(string $message, public readonly bool $all = false)
    {
        parent::__construct($message);
    }
}
