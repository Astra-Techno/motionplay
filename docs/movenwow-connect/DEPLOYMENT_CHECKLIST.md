# Before it goes online

On 2027-01-02 the owner asked for the join with `main`, to test the app on real devices. **Joining `main` puts the website on the hosting and runs the open steps of the tables by itself** (`deploy-website.yml`; the server makes a copy of the database first), and offers the new app to everybody who has it. What is not ticked is still open.

1. [x] Join the Commercial Edition and `main`; ten files were joined by hand.
2. [ ] A lawyer reads the privacy and camera pages, and a Tamil speaker all new Tamil.
3. [ ] The owner decides on [registration](INSTALLATION_TRACKING.md) and on the [times things are kept](DATA_RETENTION.md).
4. [ ] See that the copy of the database is there.
5. [ ] See that step 008 of the tables has run. The way back is `migrations/back/008_feedback.sql` and deletes all messages.
6. [ ] The website's `.htaccess` now allows the microphone for our own pages. Check the header on the hosting.
7. [ ] App settings: look at the five new ones. To begin carefully: `voice_navigation_enabled` off.
8. [ ] The daily job for `bin/tidy.php` runs.
9. [ ] Write one message from the app, answer it, and see the mail arrive.
10. [ ] The [tests on real devices](PHYSICAL_DEVICE_TEST_REPORT.md).

**To switch things off quickly:** `feedback_enabled`, `voice_navigation_enabled`, `gesture_navigation_enabled`, `analytics_enabled`. Apps see it at their next start.
