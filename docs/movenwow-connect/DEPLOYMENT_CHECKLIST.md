# Before it goes online

Nothing of this was done. **Joining `main` puts the website on the hosting by itself** (`deploy-website.yml`), so steps 1 to 4 come first.

1. [ ] Join the Commercial Edition and `main`; there are conflicts.
2. [ ] A lawyer reads the privacy and camera pages, and a Tamil speaker all new Tamil.
3. [ ] The owner decides on [registration](INSTALLATION_TRACKING.md) and on the [times things are kept](DATA_RETENTION.md).
4. [ ] A copy of the database.
5. [ ] Run step 008 of the tables in the dashboard. The way back is `migrations/back/008_feedback.sql` and deletes all messages.
6. [ ] The website's `.htaccess` now allows the microphone for our own pages. Check the header on the hosting.
7. [ ] App settings: look at the five new ones. To begin carefully: `voice_navigation_enabled` off.
8. [ ] The daily job for `bin/tidy.php` runs.
9. [ ] Write one message from the app, answer it, and see the mail arrive.
10. [ ] The [tests on real devices](PHYSICAL_DEVICE_TEST_REPORT.md).

**To switch things off quickly:** `feedback_enabled`, `voice_navigation_enabled`, `gesture_navigation_enabled`, `analytics_enabled`. Apps see it at their next start.
