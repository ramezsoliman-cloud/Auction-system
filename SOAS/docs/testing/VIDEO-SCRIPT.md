# Manual test execution - recording script (about 10 minutes)

Record the screen (Windows: Win+G Game Bar or OBS; macOS: Shift+Cmd+5). Say the test-case ID aloud before each step and mark the "Manual result" column of the test table in the SRS (Appendix D.2) while recording.

**Preparation:** `npm run seed`, `npm start`, open http://127.0.0.1:3000 in two windows (normal + private) so you can act as two users. Show `npm test` (56 passing) first.

| Min | Test cases | What to show |
|---|---|---|
| 0:00 | TC-32 | `npm start`, `npm run seed`, `npm test` result |
| 1:00 | TC-05, TC-06 | Search "camera", filter, sort, pager; open an auction; two windows: bid in one, the other reloads by itself |
| 2:30 | TC-01, TC-02, TC-03 | Register a buyer (also weak password, duplicate e-mail), sign out/in, wrong password 5 times -> locked |
| 3:30 | TC-04 | Edit profile, change password (other window gets signed out) |
| 4:30 | TC-13, 14, 15, 16, 21 | Bid below opening, valid bid, below increment, "abc"; outbid from the second window; bid in the last 2 minutes (deadline extends); My bids |
| 6:00 | TC-07, TC-08, TC-19, TC-20 | Watchlist, report a listing, notifications and mark read |
| 6:45 | TC-09, TC-10, TC-11, TC-12 | Seller creates an auction **with a real photo upload** (also invalid data, fake .png), edit, cancel rules |
| 8:00 | TC-17, TC-18 | Create an auction that ends in 2 minutes (UTC), bid, wait: winner + order; reserve-not-met case |
| 9:00 | TC-22, TC-23, TC-25 | Top up wallet, pay order, seller ships, buyer confirms, review |
| 10:00 | TC-26..TC-29 | Admin: dashboard, suspend a user, remove a reported listing, categories, audit log |
| 11:00 | TC-30, TC-31 | DevTools: CSP header, 390 px hamburger menu, XSS title shown as text |
