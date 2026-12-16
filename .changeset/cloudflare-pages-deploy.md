---
'@mp/shell': patch
'@mp/header': patch
'@mp/catalog': patch
'@mp/cart': patch
'@mp/config': patch
---

Add Cloudflare Pages `_headers` and `static/404.html` to every app, and write the production `remotes.json` from `REMOTE_*_URL` at shell build time.
