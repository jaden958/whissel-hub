# Connecting the APIs

The nightly pull (`pnpm jobs:nightly`, code in `src/jobs`) fills the client dashboards, Agency Analytics,
the Marketing Hub's ad numbers and the monthly report. This guide covers the setup, done once for the whole agency.
After that, each client only needs its IDs entered in the hub.

**Keys and tokens go only in `.env` on the server** (and the Google key file next to it). Never commit them,
email them or paste them into chat.

| Source | Agency setup (once) | Per client, in the hub |
|---|---|---|
| Search Console | Google service account | Its email added as a user on the property · property on **Connections** |
| GA4 | Same service account | Its email added as Viewer · property ID on **Connections** |
| Google Ads | Developer token + OAuth refresh token | Account linked under your manager account · customer ID on **Settings** |
| Meta Ads | System-user token | Ad account assigned to the system user · ad account ID on **Settings** |

---

## 1. Google service account (Search Console and GA4)

1. Go to https://console.cloud.google.com and create a project, for example "Whissel Hub".
2. **APIs & Services → Library**: turn on **Google Search Console API** and **Google Analytics Data API**.
3. **IAM & Admin → Service Accounts → Create service account**. Name it `whissel-hub`. It needs no roles.
4. Open it, then **Keys → Add key → Create new key → JSON**. A `.json` file downloads.
5. Copy the file to the server, outside the app folder, readable only by the app's user:
   ```bash
   scp whissel-hub-key.json server:/etc/whissel-hub/google-sa.json
   ssh server 'sudo chown whissel /etc/whissel-hub/google-sa.json && sudo chmod 600 /etc/whissel-hub/google-sa.json'
   ```
   Then delete the downloaded copy from your computer.
6. In `.env` on the server: `GOOGLE_SERVICE_ACCOUNT_FILE=/etc/whissel-hub/google-sa.json`

**For each client:**
- **Search Console:** Settings → Users and permissions → Add user → the service account's email
  (`whissel-hub@<project>.iam.gserviceaccount.com`) → **Restricted** is enough.
  In the hub, enter the property exactly as Search Console names it: `sc-domain:example.com` for a domain property,
  or `https://www.example.com/` for a URL-prefix one.
- **GA4:** Admin → Property access management → + → the same email → **Viewer**.
  In the hub, enter the **property ID** (a number like `312345678`, under Admin → Property details).

## 2. Google Ads

You need a Google Ads **manager account (MCC)** with the client accounts linked under it.

1. **Developer token:** in the manager account, Tools → **API Center**. Apply for access.
   A new token starts at "Test" level and only works on test accounts. Apply for **Basic access**
   (a short form; approval usually takes a few days). Put it in `GOOGLE_ADS_DEVELOPER_TOKEN`.
2. **OAuth client:** in the same Google Cloud project, turn on the **Google Ads API**, then
   **APIs & Services → OAuth consent screen** (Internal if you use Google Workspace, otherwise External and **publish** it;
   tokens from an unpublished "Testing" app stop working after 7 days).
   Then **Credentials → Create credentials → OAuth client ID → Desktop app**.
   Put its ID and secret in `GOOGLE_ADS_CLIENT_ID` and `GOOGLE_ADS_CLIENT_SECRET`.
3. **Refresh token:** on your own computer, in the project folder:
   ```bash
   GOOGLE_ADS_CLIENT_ID=... GOOGLE_ADS_CLIENT_SECRET=... pnpm google-ads:token
   ```
   Open the address it prints, sign in with the Google account that can open the manager account, and allow access.
   Copy the `GOOGLE_ADS_REFRESH_TOKEN=...` line it prints into `.env` on the server.
4. `GOOGLE_ADS_LOGIN_CUSTOMER_ID` = the manager account's ID (digits, dashes are fine).

**For each client:** link their account under the manager account (they accept the request), then enter their
customer ID on the client's **Settings** page.

## 3. Meta Ads

1. In **Business Manager** (business.facebook.com) → Business settings → **Users → System users → Add**.
   Name it `whissel-hub`, role **Employee**.
2. If you don't have one, create an app at https://developers.facebook.com (type **Business**), and add it to the business
   under **Accounts → Apps**.
3. Back on the system user: **Add assets → Ad accounts**, then tick every client ad account with **View performance**.
4. **Generate new token** → choose the app → tick **ads_read** → set it to never expire → copy it into `META_ACCESS_TOKEN`.

**For each client:** the ad account must be shared with your Business Manager (the client adds you as a partner),
and assigned to the system user (step 3). Then enter the ad account ID (the number after `act_`) on **Settings**.

## 4. Run it

On the server, after editing `.env`:

```bash
pnpm jobs:nightly --client=<slug>     # one client first, to check
pnpm jobs:nightly                     # everyone
pnpm jobs:nightly --only=gsc,ga4      # only some sources (gsc, ga4, google, meta)
```

A client's first pull goes back 16 months for search numbers and 13 months for ads; after that it pulls the last 35 days
each night (recent days keep changing for a while). If something fails, the error shows on the client's **Connections** page
and the other clients still run.

**Every night:** copy `deploy/whissel-jobs.service` and `deploy/whissel-jobs.timer` to `/etc/systemd/system/`,
set `User` and `WorkingDirectory` to match the app's own service, then:

```bash
sudo systemctl daemon-reload && sudo systemctl enable --now whissel-jobs.timer
systemctl list-timers whissel-jobs.timer      # next run
journalctl -u whissel-jobs.service -n 100     # last run's output
```

If systemd can't find `pnpm`, put its full path (`which pnpm`) in `ExecStart`.

## Common errors

- **403 "User does not have sufficient permission"** (Search Console / GA4): the service account's email isn't added to that property.
- **404 / "site not found"** (Search Console): the property name differs. Use `sc-domain:` for domain properties.
- **"DEVELOPER_TOKEN_NOT_APPROVED"**: the developer token is still at Test level. Apply for Basic access.
- **"USER_PERMISSION_DENIED"** (Google Ads): the account isn't under the manager account, or `GOOGLE_ADS_LOGIN_CUSTOMER_ID` is missing.
- **"invalid_grant"** (Google Ads): the refresh token expired or was revoked. Run `pnpm google-ads:token` again.
- **Meta "(#200) … ads_read" or "(#100)"**: the ad account isn't assigned to the system user, or the token lacks `ads_read`.
- **"version … is deprecated"**: raise `GOOGLE_ADS_API_VERSION` or `META_API_VERSION` in `.env`.
