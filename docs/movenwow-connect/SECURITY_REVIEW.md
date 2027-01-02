# Security

Read by the one who wrote it; an outside look has not taken place.

| Question | Answer | Test |
| --- | --- | --- |
| Can somebody read another's messages? | no: each request is bound to the signed-in customer; others get "not found" | server 8-4-z |
| Does a note reach a customer? | no, they are filtered where messages are read, in the copy of one's data too | server 8-4-z |
| Who of the team sees messages? | owners and managers, after the second step. Export is a right of its own | server 8-4-z |
| Foreign text in the dashboard | escaped; the export cannot start a formula | server 8-4-z |
| Links to issues | only `https://` | server 8-4-z |
| Flooding | limits by installation and network, sizes, at most 30 replies | server 8-4-z |
| Does the client say who it is? | never. `customer_id` comes from the session | server 8-4-z |
| A stranger's phone commands the game | only the phone of the room, checked on the server and in the game | `signaling.test.ts` |
| An old command played again | `seq` has to go up | `transport-session.test.ts` |
| Voice buys, deletes, signs out | there is no such command | `connectVoice.test.ts` |
| The microphone | `Permissions-Policy` now allows it for our own pages and no others. Team and API stay at none | `signaling.test.ts`, server 6 |
| Sign-in data in the page's storage | none added | `connectFeedback.test.ts` |

Known from before and still open: [SECURITY_REVIEW.md of the accounts](../account-growth-platform/SECURITY_REVIEW.md). No dependency was added or changed.
