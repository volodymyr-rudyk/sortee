# Releasing Sortee

Three GitHub Actions workflows handle releases:

| Workflow | Trigger | What it does |
|---|---|---|
| **CI** (`ci.yml`) | every push to `main` and every PR | type check, unit tests, build ZIP (kept as a run artifact for 14 days) |
| **Release** (`release.yml`) | Actions → Release → *Run workflow* | bumps the version (patch/minor/major), commits it to `main` and tags it `vX.Y.Z`, builds the ZIP and attaches it to a GitHub Release with auto-generated notes. Can then start Publish |
| **Publish to Chrome Web Store** (`publish.yml`) | started by Release (auto) or by hand from the Actions tab | downloads the ZIP from a GitHub Release and uploads it to the Chrome Web Store |

```
Run "Release" ──► version commit + tag ──► GitHub Release (sortee-X.Y.Z-chrome.zip)
                                                   │
                     CWS_AUTO_PUBLISH=true, or     │   or run "Publish" by hand
                     publish = "yes"               ▼   (any tag, any mode)
                                         "Publish to Chrome Web Store"
                                         (optional approval gate) ──► review ──► live
```

## Publish modes

| Mode | Result |
|---|---|
| `submit` | upload and submit for review; goes live automatically when approved |
| `staged` | upload and submit for review; after approval it waits until you click **Publish** in the dashboard |
| `upload-only` | upload as a draft; you submit it from the dashboard |
| `dry-run` | only checks that the credentials work |

## One-time setup

### 1. First version is uploaded by hand

The Chrome Web Store API can't create new items. The first version has to be uploaded in the dashboard:

1. Actions → **Release** → Run workflow with `bump: none` and `publish: no`. This creates the `v0.1.0` release.
2. Download `sortee-0.1.0-chrome.zip` from that GitHub Release.
3. Upload it in the [Developer Dashboard](https://chrome.google.com/webstore/devconsole) (**New item**). Fill in the Store listing, Privacy and Distribution tabs using `CHROMEWEBSTORE.md`, then submit.
4. Copy the **extension ID** (shown on the item page, a 32-letter string) and the **publisher ID** (shown in **Account**).

### 2. Service account (Google Cloud)

1. In the [Google Cloud Console](https://console.cloud.google.com/), create a project (e.g. `sortee-publishing`).
2. Search for **Chrome Web Store API** and click **Enable**.
3. IAM & Admin → **Service accounts** → *Create service account* (e.g. `sortee-ci`). It doesn't need any roles.
4. Open the service account → **Keys** → *Add key* → *Create new key* → **JSON**. A `.json` file downloads. Treat it like a password.
5. In the Chrome Web Store dashboard → **Account**, add the service account's email (`sortee-ci@<project>.iam.gserviceaccount.com`). A publisher can have only one service account.

### 3. GitHub settings (repo → Settings)

**Environments → New environment** named `chrome-web-store`:

- Environment secret `CHROME_SERVICE_ACCOUNT_JSON`: paste the entire contents of the JSON key file. Then delete the file from your computer.
- Optional: **Required reviewers** → yourself. Every upload then waits for you to click *Approve* in the Actions tab, which works as the manual gate.
- Optional: **Deployment branches** → `main` only.

**Secrets and variables → Actions → Variables** (repository variables):

| Variable | Value |
|---|---|
| `CHROME_EXTENSION_ID` | the extension ID from step 1 |
| `CHROME_PUBLISHER_ID` | the publisher ID from step 1 |
| `CWS_AUTO_PUBLISH` | `true` = every Release run uploads automatically; `false`/unset = only when you start Publish |
| `CWS_PUBLISH_MODE` | optional, mode used by automatic uploads (default `submit`) |

### 4. Check it

Actions → **Publish to Chrome Web Store** → Run workflow → mode `dry-run`. A green run means the credentials work.

## Day-to-day

1. Merge your changes to `main`.
2. Actions → **Release** → choose `patch` / `minor` / `major`.
3. Depending on your settings, the upload starts on its own, waits for your approval, or you start **Publish** yourself.
4. Review usually takes from a few hours to a few days. Status is in the dashboard and in the email you get from Google.

Before releasing changes that add permissions or change what data is handled, update the dashboard's Privacy tab and `docs/privacy.html` first. The API uploads only the package, not the listing.

## Troubleshooting

- **"Tag vX already exists"**: choose a bump other than `none`.
- **Upload rejected: version must be higher**: every upload needs a new version. Run Release again with a bump.
- **Item has a pending review**: wait for the review to finish, or cancel it in the dashboard first.
- **401/403 from the API**: check that the service account email is added in the dashboard's Account page and that the Chrome Web Store API is enabled in the same Cloud project.
- **Release can't push to `main`**: if you add branch protection, allow GitHub Actions to bypass it, or switch the Release workflow to open a PR.
