# SIAM Cars

Vehicle invoicing for **Roni Motors (Thailand)** and **SIAM B K K International General Trading**.
Staff make and issue invoices. The admin sees every invoice, every customer and every staff login.
Old invoices (Excel or PDF) can be imported from a folder, and they build the customer list.

Same setup as SIAM ERP: **Firebase** (sign-in + Firestore database) and **Firebase Hosting**, deployed from GitHub.

> Use a **new Firebase project** for this app, not the SIAM ERP project. Firestore security rules
> belong to a whole project, so deploying these rules into the ERP project would replace the ERP's rules.

---

## 1. Create the Firebase project (10 minutes)

1. Go to https://console.firebase.google.com → **Add project** → name it e.g. `siam-cars`.
   Google Analytics is not needed.
2. **Build → Authentication → Get started → Sign-in method → Email/Password → Enable → Save.**
3. **Build → Firestore Database → Create database** → **Production mode** → pick a location
   (e.g. `asia-southeast1` Singapore or `me-central1` Doha). The location cannot be changed later.
4. **Project settings → General → Your apps → Web (</>)** → register an app (any nickname).
   You do not need to copy the config: Firebase Hosting supplies it automatically.

## 2. Put it on GitHub and deploy

In VS Code's terminal, inside this folder:

```bash
npm install -g firebase-tools          # once, if you don't have it
firebase login
firebase use --add                     # choose the new siam-cars project, alias: default
firebase deploy --only firestore:rules # sends the security rules (run again whenever firestore.rules changes)
firebase deploy --only hosting         # first deploy; prints your https://<project>.web.app address
```

For deploy-on-push like your other projects:

```bash
git init && git add . && git commit -m "SIAM Cars"
# create an empty repo on GitHub, then:
git remote add origin https://github.com/<you>/siam-cars.git && git push -u origin main
firebase init hosting:github           # answers: your repo, no build step, deploy on merge to main: yes
```

From then on every `git push` to `main` publishes the site. Rules are not part of that, so after changing
`firestore.rules` run `firebase deploy --only firestore:rules` yourself.

## 3. First start

1. Open the site. It asks you to **create the owner account** (your e-mail + password). This happens once:
   the first account becomes the admin, and nobody can claim it again.
2. **Settings → Security**: set the security passphrase (at least 12 characters). No invoice can be issued until it is set.
3. **Settings → Roni Motors / SIAM**: check addresses, phone, TRN / tax ID and bank accounts. The two Wio
   accounts are filled in with the name SIAM B K K INTERNATIONAL GENERAL TRADING L.L.C. Check that this matches what Wio has on record.
4. **Settings → Numbering & QR**: numbers look like `SB-PI-2026-0001`. If you want to continue from an
   older series, set the "next number" here. Put your final web address in "Public address for QR codes".
5. **Import old invoices**: choose the folder with your old invoice files. Check the list, untick
   blank templates or doubles, press Import. Customers are created from them.
6. **Staff & logins**: create a username and password for each staff member.

## 4. Your own address (optional): cars.siamintl.ae

Either:
- **Firebase Hosting → Add custom domain** → `cars.siamintl.ae`, then add the DNS records it shows in Cloudflare
  (set them to *DNS only*, grey cloud, until Firebase shows the certificate as active), or
- the same Cloudflare Worker approach you used for erp.siamintl.ae, pointing at `<project>.web.app`.

Then: **Authentication → Settings → Authorized domains → Add domain → cars.siamintl.ae**, and put
`https://cars.siamintl.ae/` in Settings → Numbering & QR so the QR codes open that address.

---

## How it works

| Who | Can do |
|---|---|
| Admin | Everything: all invoices (list, details, full invoice), void or unlock issued invoices, import old invoices, staff logins, settings, backups |
| Staff | Make drafts, issue invoices, see and print **only their own** invoices, use the customer list for auto-fill |
| Anyone with the QR | Open the public check page for that one invoice (genuine / void / not found, buyer, total, VINs, the bank accounts to pay) |

**Issuing**: when someone presses *Issue invoice*, the app gives it the next number, adds the stamp, signs it with
the passphrase (security code + seal + dot pattern), registers it for the public QR check, updates the customer
file, and locks the invoice. To change an issued invoice the admin presses *Unlock to change*. The old code then
shows as "replaced" on the check page, and issuing again gives it a new code under the same number.

**Auto-fill**: typing or picking a customer name on a new invoice fills address, phone, ports, Incoterm, currency
and payment terms from that customer's last invoice. *Fill details + vehicles* also copies the vehicle lines
(without VIN / engine numbers).

**Incoterms**: CNF (default), CIF, FOB, EXW.

**Old invoices import** reads `.xlsx`, `.xls`, `.xlsm` (every sheet) and `.pdf`. It understands both house layouts:
the newer one with "MAKE: … / MODEL: …" lines, and the older one with the NO / DESCRIPTION / QUANTITY / UNIT PRICE table.
It warns when the lines don't add up to the file's grand total, when a file looks like a blank template, or when the
same invoice appears twice. Imported invoices are shown as **Archive** records without a security seal.
Importing the same file again does not make duplicates.

## Files

```
firebase.json            hosting + rules settings
firestore.rules          who can read/write what (tested: 22 checks)
public/index.html        the app page
public/js/app.js         screens, sign-in, roles, issuing, import, settings
public/js/engine.js      invoice maths, security seal, A4 pages with multi-page tables
public/js/import-parser.js  reads old Excel/PDF invoices
public/css/app.css       look of the app and the printed invoice
public/vendor/           Firebase SDK 10.12.2, SheetJS, pdf.js, QR generator (no CDN needed)
```

## Testing locally (optional)

```bash
firebase emulators:start --project demo-siamcars --only auth,firestore,hosting
# open http://127.0.0.1:5000  (uses throw-away local data, never your real database)
```
