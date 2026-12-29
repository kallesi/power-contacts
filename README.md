# Power Contacts

[Open Power Contacts](https://kallesi.github.io/power-contacts/) · [Google Cloud Console](https://console.cloud.google.com/)

An installable, offline-capable personal address book for phones and desktops. Browse the sample directory, then choose **Get started** to create your own encrypted vault. Edits to the demo disappear on reload. You can start locally with no account.

**Desktop contact panel** — The selected contact stays on the right across Contacts, Network, Calendar and Warmth. Use the panel icon beside Edit to minimize it. Click the narrow strip to restore the same record and tab, or select a different person to open their record.

**Mobile navigation** — Swipe left across a contact card to return to the list or graph. From a Network section, swipe left to return to Overview. Swipe left again to return to Contacts. On iPhone and iPad, the installed Home Screen app handles swipes without adding browser history entries. If iOS reserves the screen edge, swipe from inside the page. Zoomed graphs keep horizontal drags for panning.

**Warmth** sorts people by their latest logged conversation, newest first. Tap a band to filter and tap it again to clear. Hot covers 0–30 days, Warm 31–90 and Cool from day 91 until the one-year anniversary. Cold starts on that anniversary and includes people with no conversation logged. The meter reflects your logs only. Adding a contact, entering a first meeting date or writing a note does not raise it.

## Circles and relationship plans

**Network → Circles** compares group size with the number of people you reached in the past 30 days. The full bar represents membership relative to the largest circle. The solid portion counts people with a logged interaction. A person can count once in each of several circles. Tap a bar to see members and their warmth. Choose **Manage members** to change several memberships together, or use the pencil to rename, recolor or remove a circle. Removing a circle keeps its contacts and their history. **Unassigned** finds contacts without a circle.

Search **Find or add a member** inside a circle and tap **Add** to save an existing contact immediately. If no one matches, **New contact in…** opens a contact with the name and circle filled in. On a contact card, **+ Circle** lets you change memberships or create a circle. For larger changes, **Manage members** keeps search and save controls above a scrolling list.

Tap **Network** beside a circle member to see who they know. Tap a circle label to open its roster. Sharing a circle alone does not create a connection.

When adding or editing a contact, set **Who is this person to me?** to a role such as Cousin or enter a custom label. You can also edit it under **Relationship → Edit relationship → Connection**. Selecting a family role or the Family circle reveals suggestions for immediate and extended family, either parent’s side, in-laws and chosen family. Select as many circles as apply or add your own. For example, a cousin can belong to both Extended family and Mother’s side. Roles and circles are searchable, stay in the private vault and are excluded from Google Contacts updates.

**Network → Plans** saves private plans to your vault. Copy a draft to personalize it yourself. The app sends no messages or invitations.

- **Referral**, inspired by Bob Burg’s *Endless Referrals*, starts with a way to help someone. Record the kind of introduction you’d value. Mark each step as you offer help, ask permission and thank them.
- **Shared meal**, inspired by Keith Ferrazzi and Tahl Raz’s *Never Eat Alone*, lets you plan coffee, lunch or dinner around a conversation theme. **Suggest a mix** fills up to four seats, prioritizing circles missing from your guest list. After meeting, **Log meal** records a meeting for each listed guest.

## Contact shortcuts and Google updates

Tap a profile name, phone number, email or location to change it. Use **Edit all details** for company, role, LinkedIn and circles. Click or tap outside the field, press Enter or select the check mark to save. Use Escape or × to cancel. A local rename does not change Google until you explicitly send it. Call uses the phone number. The WhatsApp shortcut appears only for an international number with + or 00, or Google's normalized number. Account availability is not checked. LinkedIn uses the saved profile first, then a Google contact website, then an unambiguous profile URL in local fields or notes.

The Google account menu opens from the desktop Google button or **Settings → Google**. Choose **Google differences** to see contacts with local edits since the last Google sync. Amber labels show the last Google value. Red labels indicate both sides changed. Review these fields explicitly before sending them. Running **Sync now** refreshes the comparison and syncs the encrypted Drive vault.

**Edit all details → Delete contact** opens an in-app confirmation. The default removes the contact from Power Contacts on devices that sync this vault. The Google contact stays intact. For a linked contact, sign in, check **Also delete from Google Contacts**, verify the account and choose **Delete from both** to delete the Google record too. Google deletion is checked first. If it cannot be confirmed, the local record stays in place. Sync to review the current Google state before retrying.

Open a contact’s **Network** tab to see direct connections, relationship labels and circle memberships. Search for another person to find an indirect route or add a known relationship with **Record link**. To remove a manually recorded connection, tap its relationship label, then **Remove link → Confirm removal**.

### Review incoming Google changes

After you connect, the unlocked app checks Google on opening, periodically while visible and on resume. It skips checks during editing dialogs and limits repeat Contacts checks within a minute. For an immediate check, choose **Sync now**. Closed apps do not poll Google.

Open **Settings → Review changes** to see the last batch of changes and outstanding decisions.

- **Recent** shows new contacts and changed fields. Google changes to unedited fields apply automatically.
- **Conflicts** shows both values when you changed the same field on both sides. **Use Google** replaces the local value. **Keep local** moves the difference to **Local edits**. You can apply one decision to multiple selected fields. Neither action writes to Google.
- **Duplicates** holds possible matches to unlinked local people by name, phone or email. Link a match to preserve its local history or import it separately.
- **Missing** keeps contacts absent from a complete Google listing. Archive them privately, restore them from **Archived**, or review a new Google contact after the app checks that the original is gone.

After connecting Google, open a contact and choose **Overview → Save to Google**. Review the destination account and select the details to create a Google contact or update the linked one. You can update the name, phone, email, company, job title and city. Updating a name sends the full display name for Google to parse. Review complex names in Google Contacts. Secondary numbers and emails are retained. Clearing a previously synced detail locally shows an unchecked **Remove from Google Contacts** option. Check it and choose **Update Google contact** to remove that value. When a primary phone or email is removed, Google may promote a secondary one. If a Google record changed during review, reopen the preview. Private relationship information, notes, activity and social links stay out of write requests.

## Quick entry and appearance

Choose **Relationship → Edit relationship** to pick multiple answers in Person, Connection and Follow-up. Each question has an optional Add detail field. Choices are searchable, stored separately from your notes and encrypted with the contact. Select a check-in interval or enter a custom number of days. Overview shows saved questions for your next conversation.

When logging an interaction, tap a suggestion and a relative date to save without typing. You can edit the wording before saving.

**Settings → Appearance** has System, Light and Dark options. System follows the device setting. The preference is local to this browser. Installed app icons may take longer to refresh than the interface.

## Install

Open the published site in Safari on iPhone and use Share → Add to Home Screen. In Chrome or Edge, choose Install from the browser menu. Open the installed app before setting up the vault. Some browsers isolate installed apps from ordinary tabs. Let the first online load finish before going offline.

## Stay connected across sessions

[Deploy a personal Cloudflare Worker](worker/README.md) to automatically renew Google access when needed, including after app updates. Each device requires an initial connection. For external apps, Google Testing generally limits refresh tokens to seven days with these scopes.

## Set up Google sync from scratch

You need one Google Cloud project and **one Web application client ID shared across your devices**. No application server, service account, billing project or client secret is needed for normal personal use within free quotas.

1. In [Cloud Console](https://console.cloud.google.com/projectcreate), create and select a project, for example Power Contacts.
2. Enable the [Drive API](https://console.cloud.google.com/apis/library/drive.googleapis.com) and [People API](https://console.cloud.google.com/apis/library/people.googleapis.com).
3. In [Google Auth Platform](https://console.cloud.google.com/auth/overview), configure branding with app name and support email. For a personal Gmail account, choose External, start in Testing and add your account under Audience → Test users. Public distribution may require verification.
4. Under Data Access, add openid, userinfo.email, https://www.googleapis.com/auth/drive.appdata and https://www.googleapis.com/auth/contacts.
5. Under [Clients](https://console.cloud.google.com/auth/clients), create a **Web application**. Add the authorized JavaScript origin `https://kallesi.github.io` with no trailing slash or repository path. For a fork, use your own origin. For local development add `http://localhost:5173`. Popup authorization needs no redirect URI.
6. Copy only the public ID ending in `.apps.googleusercontent.com`. In Power Contacts choose **Get started → Set up Google sync**, or **Settings → Set up Google OAuth** for an existing local vault. Paste the ID and save. Allow popups.
7. For a new vault enter and confirm a strong unique passphrase and choose **Continue with Google**. For an existing local vault choose **Sign in with Google** in Settings. That uploads its encrypted content. Keep a safe copy of the passphrase in a password manager.
8. Approve both Contacts read/write and Drive app storage in one Google connection. If upgrading from read-only, replace the old Contacts scope in Data Access and authorize again via **Settings → Sign in with Google**. Connecting, automatic refresh and **Sync now** fetch Google contacts, including LinkedIn profile URLs from websites. Local name overrides survive refresh. No Google notes are imported.
9. On another device configure the same client ID, enter the original passphrase and choose **Open existing Drive vault**. Use the same Google account. Creating independent local vaults generates different salts and they cannot be joined automatically.

The client ID is saved per browser. To preconfigure a deployment, set VITE_GOOGLE_CLIENT_ID during build. Never put a client secret, token, personal data or backup in the repository.

## Storage and security

- A passphrase derives a non-exportable AES-256-GCM key using Web Crypto PBKDF2-SHA256 with a random 16-byte salt and 600,000 iterations. Every save uses a fresh 96-bit IV. Encrypted snapshots are stored in IndexedDB and optionally in Drive's appDataFolder. The Google access token is encrypted separately in IndexedDB with the vault key and bound to this device’s configured client and account. It is excluded from Drive snapshots and backups. Device ID, Google subject, client ID and sync status live in local storage.
- Select **Keep me unlocked on this device** at unlock or in Settings to reopen automatically, even offline. This stores a non-exportable decryption key in this browser’s IndexedDB, separate from backups and Drive. Anyone with access to the browser profile or scripts running on this origin can use it to open the vault and saved Google session. Keep your passphrase for other devices and recovery. **Settings → Lock vault** removes the device key and locks immediately. Unlocking after a restart or app update restores a valid Google session. Without a Worker, after expiry (typically about an hour) or revocation, use **Sign in with Google** to renew access. Google may prompt again. With a Worker, the device stores an encrypted renewal ticket alongside its access token. Use **Sign out** to clear the saved session and retain your linked vault. With an active token the app syncs while visible, after edits and on resume when dialogs are closed. It does not run a background server.
- Each device writes one snapshot. Sync downloads all snapshots and merges fields by timestamp with a deterministic tie breaker. Keep device clocks accurate. Separate notes are independent records. Concurrent edits of the same field can lose one value. Deletions are tombstones, not secure erasure. This approach targets personal datasets and transfers whole snapshots.
- **Keep encrypted backups.** Export under Settings and restore from Get started with the original passphrase. Browser storage can be evicted. Removing site data, losing access to the project or deleting Drive app data may lose the only copy. There is no password reset. Removing a local vault does not remove cloud copies. Manage access in Google Account and hidden data under Drive → Settings → Manage apps.
- The unlocked app trusts the delivered JavaScript, the Google Identity Services script, your browser and other sites hosted on the same origin. GitHub Pages project paths share an origin. For stronger isolation, deploy to a dedicated trusted origin. Encryption does not protect an unlocked or compromised client. This project has not undergone an independent security audit.

## Development

Use Node 24 and npm. Run `npm ci`, then `npm run dev`. Run `npm test` for merge and encryption tests. `npm run build` type-checks and generates a static site in dist, including a versioned offline worker. Serve that folder with `python -m http.server 4173 --directory dist`. With Python Playwright and Chromium installed, run `python tests/google.py` and `python tests/offline.py` against that server. Google responses are simulated. Run `python tests/pickers.py`, `python tests/hub.py`, `python tests/layout.py` and `python tests/circles.py` for responsive layouts, circle membership, referral planning and meal follow-ups. Run `python tests/update.py` to test an in-place release against a temporary server.

Publish the contents of dist including .nojekyll to the root of the gh-pages branch. GitHub Pages is configured to serve that branch. Choose **Settings → Update app** to check GitHub Pages and install a new version. Updating reloads the app and preserves your device unlock preference. On older builds without this button, launch online, then close all Power Contacts windows and tabs and reopen.

The previous Python desktop implementation remains available in [Git history](https://github.com/kallesi/power-contacts/tree/92b64ec). No legacy note syntax or pickle files are read.

## Relationship management

- **Relationship** stores introduction links, first meeting dates, personality observations, interests, communication preferences, priorities and ways to help. Save a concrete question to surface it in Overview. These are personal observations, never inferred psychological assessments.
- **Remind** on a contact or in Calendar creates a day-based reminder. It starts with “Catch up” and defaults to today on a contact or the selected date in Calendar. Pick Today, 1w, 1m, 3m, 1y or a custom date. Shortcuts count from today and use the last valid day for shorter months.
- **Calendar** shows conversations and reminders. A dot marks reminders due today and turns red for overdue items. Pending reminders become overdue after local midnight. Tap a reminder to edit or remove it, or use the checkmark to complete it. Completed items can be reopened on their calendar day. Reminders stay in the encrypted vault, including previously saved reminders. They do not trigger system notifications or affect warmth.
- **Quick log** in the main navigation opens a searchable contact list. Selecting a person immediately saves “Caught up” for today under Other. Use **Log interaction** for a specific type, date or custom entry. If you close an interaction with unsaved edits, choose Keep editing to return to the draft or Discard to abandon those changes.
- **Network** shows unique contacts reached, people not reached, first meetings, introductions and conversation frequency. Select a metric or week to inspect its records.
- The prompts borrow from Dale Carnegie’s *How to Win Friends and Influence People* (genuine interest, listening and specific appreciation). The check-in list draws on Levin, Walter and Murnighan’s 2011 research on dormant ties, *Dormant Ties: The Value of Reconnecting*. The chosen intervals are user preferences, not research-derived thresholds. Ask both people before making an introduction.

## Network tools

- **Outreach** tracks a Monday–Sunday goal for distinct people reached through logged conversations. It suggests people based on the check-in intervals in their relationship profiles.
- **Introductions** pairs the topics under Relationship → Edit relationship → Connection. Choose what someone needs and what they have offered. Only exact topic matches count. Up to 30 matching pairs appear at a time. Filter by person to narrow the results or plan a specific introduction manually. Pairs already connected or tracked are excluded. Both permissions must be recorded before the app displays a draft. Copying is manual and the app never sends anything. Review the shared purpose before sharing it. Completed introductions appear in history.
- **Network → Graph** displays circles and people. Solid lines show known links, introducer records and completed introductions. Colored strips on contact tiles show memberships, with dashed lines to additional circles. Tiles show a first name and last initial when space allows. Zoom in to expand initials. Pick two circles or select a pair under **Circle overlaps** to see shared contacts in the intersection of the two circles. Hover over tiles or focus them with Tab for a preview. Select a person to open their contact card alongside the graph. On phones, tap Back to return to the same graph. Choose **Center on** to focus on their connections. Use + and − to zoom, drag while zoomed and use Fit graph to reset. The overview excludes unassigned contacts when circles exist. With no circles it shows people with recorded connections. It samples up to six large circles and limits nodes for readability. Search includes everyone, and overlap counts and membership lists use the complete directory.
- Run `python tests/hub.py` against the local production server to check these workflows and a simulated mobile safe area. Native status-bar rendering requires an installed device check.
