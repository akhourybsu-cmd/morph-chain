# Architecture rules

- Play records (`morph_attempts`, written by `src/lib/attempts.ts` through `morph_log`) hold no account, player or device identifier and no words. Unique and returning players come from the previous-play dates each browser reports. Why: the privacy policy promises it.
- The admin console reads only aggregates from `morph_play_report`, which checks the admin role in the database. Why: the page itself cannot be trusted to guard data.
