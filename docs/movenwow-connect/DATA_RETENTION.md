# How long

| What | Kept | The brief proposed |
| --- | --- | --- |
| Single events, smoothness and errors too | 60 days | 90, diagnostics 30 |
| Who was active on which day, as codes | 400 days | - |
| Sums of a day | stay. Nobody is behind them | 12 to 24 months |
| Messages, answers, notes | 24 months after the last change | by need |
| The team's activity log | 24 months | - |
| On the device: figures, messages that wait | 14 and 30 days | - |

`Retention` deletes by itself now and then, and `bin/tidy.php` does it as a daily job. Deleting an account deletes its messages and takes its code off the figures at once.

60 days were kept because the privacy page names them. A longer time needs the page changed first. The days are in the server's own `config.php`. **The owner decides** on all of these.
