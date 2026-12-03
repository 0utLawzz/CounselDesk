# Troubleshooting Guide

| Symptom / Code | Cause | Resolution |
|---|---|---|
| `401` / Sign-in required | Session expired or popup blocked | Allow popups for the app origin and sign in again with Google. |
| `403` / Access denied | Signed-in Google account is not Admin or authorized Reviewer | Sign in as Admin (`itx.rubail24@gmail.com`) and authorize User B under `Settings`. |
| `413` / File too large | Attachment exceeds 500 KB (or 720 KB after image compression) | Compress PDF/document externally before uploading. |
| `NETWORK` / Offline banner | Browser lost internet connectivity | Reconnect to sync pending mutations; cached records remain viewable. |
| Import warning on lines | WhatsApp `.txt` export has non-standard header lines | Standard WhatsApp `Export Chat` `.txt` files are parsed automatically; verify date format. |
