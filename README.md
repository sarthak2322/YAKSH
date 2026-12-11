# YAKSH Bug Tracker (self-hosted)
Node.js 18+ · Express · SQLite · no external services.

## Setup
    npm install --omit=dev
    export JWT_SECRET="$(openssl rand -hex 32)"   # keep this fixed across restarts
    export HTTPS=1                                 # when served over HTTPS (recommended)
    node adduser.js admin 'StrongPass' ADMIN       # Super Admin
    node adduser.js agra  'StrongPass' Agra        # one login per zone (zone name must match the list in public/index.html)
    node server.js                                 # PORT=3000 by default

Optional env: PORT, DB_PATH (default tracker.db), UPLOAD_DIR (default uploads).
Put nginx/Apache in front for HTTPS (set `client_max_body_size 60m;`). Run under pm2/systemd.
Back up `tracker.db` and the `uploads/` folder. Re-run adduser.js to reset a password.

## Rules enforced on the server
- Zone users: report bugs (zone forced to their own) and view all bugs. Cannot edit/delete or change status.
- Super Admin: status, priority, remark, merge, delete. Every status change is logged (GET /api/audit, admin only).
- Uploads: images/videos only, 50 MB each, served only to logged-in users.
Zone/module/status lists are constants at the top of the script in public/index.html.
