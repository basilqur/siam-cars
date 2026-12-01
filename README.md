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

---

## Version 2: the full car deal

| Menu | What it is for | Who |
|---|---|---|
| **Today / My work** | What needs doing now: release originals, chase balances, choose or pay suppliers, follow-ups. Totals owed by customers and to suppliers, profit this month | Admin sees everything; staff see their own |
| **Enquiries** | A customer asks for a price. Note the car, price sent and a follow-up date. **Make invoice** turns it into a filled-in invoice | Staff see their own |
| **Deals** | Every issued invoice as a board: payment → supplier → loading → copy documents → balance → originals | Staff see their own |
| **Deal page** | Customer payments and balance, vehicles and suppliers, shipment, documents, reminder by WhatsApp or e-mail, activity log. **Original B/L / surrender stays locked until the balance is zero.** Admins can override, and must give a reason, which is logged | Staff record payments, shipment and documents |
| **Supplier stock** | Every supplier's list in one search. Upload their Excel or paste it; tick "replace" for daily lists. Choosing a car on a deal reserves it | Staff see cars and selling prices only, never costs or supplier names |
| **Suppliers** | Contacts, bank details, how much you owe each one | Admin only |
| **Customers** | Statement of account per customer, printable | Admin only |

Admin-only data (buying costs, supplier payments, profit) is kept in separate database records that staff cannot read. The security rules enforce this, not just the screens.

**Exchange rates** (Settings → Exchange rates): used when a payment or cost is in another currency. Update them when rates move.

### Two books: ALL CUSTOMERS and DUBAI ALL CUSTOMERS
Like your two folders, everything is kept in two books with their own tab on Today, Invoices, Deals, Customers and Enquiries. **Both** shows them together. The tab you choose stays selected as you move between pages.
- Imported invoices go into the book of the folder they came from.
- New invoices go into the book of the tab you are on, or the company's default book when you are on Both. Change it in the **Book** box on the invoice.
- Rename the books in Settings → Numbering & QR.

### Old invoices, version 2
1. **Import old invoices → Choose folder → ALL CUSTOMERS**, then **Choose folder → DUBAI ALL CUSTOMERS**. Both go into the same list.
2. Each customer sub-folder becomes one customer, even if the name is spelled differently inside the invoices.
3. Excel and PDF copies of the same invoice are merged and imported once. An invoice found in both folders is stored once and shows on both tabs. The Excel copy wins, and the date comes from the PDF when the Excel file uses =TODAY().
4. The company is read from the top of each invoice: SIAM B K K, the old name SIAM INTERNATIONAL (shown as "old name"), Roni Motors, or any other company. Other companies get their own archive profile, which you can switch on for new invoices in Settings.
5. Importing the same folders again never creates duplicates.

### Updating an existing install
Extract the new files over your `siam-cars` folder (keep your `.firebaserc` and `.github`), then:
```powershell
firebase deploy --only firestore:rules
git add .
git commit -m "Deals, enquiries, stock, import v2"
git push
```

### Version 2.3
- **Many units of one vehicle:** set the quantity above 1 and the VIN box becomes a units box. Paste VIN, engine no. and colour columns from Excel, one unit per line. The invoice prints a numbered two-column list, which carries on to the next page when it is long. A counter shows "7 of 12 VINs", and issuing warns if they don't match.
- **Vehicles:** every car and accessory on every invoice, with chassis numbers. Search a VIN to find where it was sold. Download as CSV, one row per unit.
- **Bank accounts (admin):** every account printed on old and new invoices, how often each was used, and whether it is in Settings. Accounts found only on old invoices can be added to a company with one click.
- **Deals** has left the menu. The deal stage and balance now show in the Invoices list, which has a stage filter. Payments, documents and suppliers open from the stage link or the invoice's **Deal & payments** button.
- **Import → "Refresh invoices already imported"** re-reads old files to add details such as bank accounts to invoices imported earlier.

### Version 2.4
- **← Back** on the invoice page. It keeps the draft (if anything was typed) and returns to the page you came from.
- **Shorter form.** Always shown: Document (type, date, currency, Incoterm, bank account, book, validity, prepared by), Buyer (name, company, address, country, phone, e-mail), Shipment (loading country + port, destination country + port, shipped by, transit time, freight, payment method), Payment (terms and an **Advance already received? No / Yes** box. Choose Yes to enter the amount). Less-used fields sit as **+ chips**: your reference / PO, sales / branch, second bank account, exchange rate, COPY mark, contact person, tax ID, vessel, ETD, B/L no., VAT, remarks, HS code, extra specs. Any field with a value is always shown. Mileage appears for used cars, battery for hybrid/electric.
- **Default payment terms:** "50% advance payment by T.T. to confirm the order; remaining 50% when the draft B/L is sent."
- **Next** at the bottom of each section closes it and opens the next one. Payment ends with **Done: check the preview and issue**.
- **Dropdowns:** customer, make, fuel, body, transmission, colour, charges, shipped by, country and port fields now open with the full list even when they already have a value (the current one is ticked). Typing replaces the value and narrows the list; anything typed is still accepted. Arrow keys + Enter work. The list closes when you click anywhere else, click the field again, or press Esc.
- **Countries and ports:** loading country + port of loading, destination country + port of discharge. Pick a country and the port list shows its ports (main ports first). Landlocked countries (Uganda, Zambia, Ethiopia, Laos…) show their usual sea ports. If a country has one port it fills itself. Each company has a default loading country in Settings → company. The list is `public/data/ports.json`, cleaned from the world ports file (oil/gas terminals removed, English names, common car ports added).
- No rules change in this version.

### Version 2.4.2
- Wide logos (like the SIAM INTERNATIONAL wordmark) now get up to 42 mm of width in the invoice header instead of being squeezed into a 23 mm square. Square and round logos look the same as before.

### Version 2.5: staff start fresh, and "Preview as"
**What staff see**
- Invoices: only the drafts and invoices they made. No old or imported invoices, nothing made by others.
- Customers: only customers they have issued an invoice to. The customer picker starts empty. Old customers stay hidden, even if a staff member opens the database directly (the rules block it).
- Enquiries and Vehicles: only their own.
- Available cars: the stock list without supplier names, buying costs or deposits.
- Not shown at all: Suppliers, Bank accounts, Import, Staff & logins, Settings, and costs and profit on deals.
- If a staff member invoices a customer you already have, the customer is added to their list from then on, and that customer's details are updated from the new invoice, the same as when you issue one.

**For the admin**
- **Preview as** (left menu, above your name) or **See what they see** (Staff & logins) shows the app exactly as that staff member sees it. A yellow bar reminds you it's a preview. Nothing can be saved or issued until you click **Back to me**.
- **Their invoices** (Staff & logins) opens the invoice list filtered to that person.
- Customers that staff already invoiced before this version are linked to them automatically the first time the admin opens the app.

**Install:** this version changes the database rules, so run `firebase deploy --only firestore:rules` as well as pushing to GitHub.

### Version 2.6: phones and tablets
- Works on iPhone, Android phones and tablets. Phones get a top bar with a menu button and a bottom tab bar: Today, Invoices, **+ New**, Customers, More. **More** opens the full menu (Enquiries, Vehicles, stock, admin pages, Preview as).
- Tables (invoices, customers, vehicles, stock, staff…) turn into easy-to-read cards on a phone.
- Invoice form on a phone: **Print / Save / Issue** sit at the bottom of the screen, **Preview** (top right) opens the invoice full screen, and "Done" in the last section opens the preview too. Typing never zooms the page.
- Pop-ups (confirm, payments, enquiries…) slide up from the bottom.
- **Add it to the home screen** to use it like an app, with the SIAM icon:
  - iPhone: open the site in **Safari** → Share button → **Add to Home Screen**.
  - Android: open it in **Chrome** → ⋮ menu → **Add to Home screen** / **Install app**.
  - Sign in once inside the home-screen app; it stays signed in.
- No rules change in this version.

### Version 2.7: SIAM Invoice Portal, send from the phone, invoice.siamintl.ae
- Renamed to **SIAM Invoice Portal** (tab title, menu, sign-in screen, home-screen icon "SIAM Invoices").
- **Send / share** on every issued invoice:
  - **Share PDF** (phone): makes a real PDF and opens the share menu (WhatsApp, Mail, Files). On a computer: **Download PDF**.
  - **Send a link**: a private link `invoice.siamintl.ae/i/XXXXXXXXXXXX`. WhatsApp shows it as a card with the company, invoice number, buyer and total. The customer taps it, sees the full invoice marked *Genuine*, and can download the PDF. You see **how many times it was opened and when**, and you can **switch it off** at any time. If the invoice is voided, the link says VOID.
  - If the buyer has a phone number, there's a one-tap **WhatsApp to +…** button.
- **invoice.siamintl.ae** runs through a Cloudflare Worker, like erp.siamintl.ae. The code is in `cloudflare/worker.js`.
- **Rules changed**: run `firebase deploy --only firestore:rules` (and push for hosting).

### Version 2.7.1
- The invoice form opens with only **Document** expanded. Each **Next** closes the current section and opens the next one.

### Version 2.7.2
- **Prepared by** fills in automatically with the name of whoever is signed in, on every new invoice, duplicate and invoice made from an enquiry. It can still be changed by hand.

### Version 2.7.3
- Staff never see the ALL CUSTOMERS / DUBAI ALL CUSTOMERS / Both tabs or the Book field. Everything they make goes into ALL CUSTOMERS automatically, for both companies.
- Admins always start on ALL CUSTOMERS when the app opens.
- **Verify a document** has a Back button: back to where you were, or to the sign-in screen for people who aren't signed in.

### Version 2.7.4
- Sign-in screen works better on phones: no automatic capital letters or autocorrect in the username and password, and a **Show** button to check the password before signing in.

### Version 2.8: Activity
- New admin page **Activity**:
  - **Online now:** who has the portal open, what they are doing right now (e.g. "Making an invoice for OMNICAD GHANA LIMITED", "Looking at RM-PI-2026-0004") and on which device (iPhone, Android, Windows… and whether it's the home-screen app).
  - **Everyone · last seen** for all logins.
  - **Log** of what everyone did, newest first, grouped by day, filterable by person and type: signed in/out, started drafts, issued, voided, unlocked, deleted, payments and deal updates, PDFs and links sent, enquiries, customer edits, new logins, imports. Invoice lines link to the invoice.
- **Staff & logins** has a **Last seen** column.
- Staff can't read the log or anyone's status, and nobody can edit or delete log lines.
- **Rules changed**: run `firebase deploy --only firestore:rules`.

### Version 2.9
- **ALL CAPS** switch at the bottom of each section of the invoice form (Document, Buyer & consignee, Shipment, Vehicles, Payment). Turning it on changes what's already typed in that section to capitals and keeps new typing in capitals. E-mail addresses are left as typed. Each switch is remembered on that device.
- **Transmission** is now a simple choice: Automatic (A/T) or Manual (M/T). Older invoices that say something else keep their wording.

### Version 2.9.1
- **Everything on the invoice is in capital letters**: names, addresses, vehicles, shipment, bank details, terms and notes, the same design throughout. The ALL CAPS switches are gone: anything typed in the invoice form is saved in capitals automatically.
- Mileage shows as **KMS** (e.g. 70,550 KMS).

### Version 3.0: edit the invoice on the preview
- **Click any text on the invoice preview** (while making or editing a draft) and a toolbar appears: **Bold, Italic, Underline, A− / A+ (size), colours** (black, company colour, gold, red, blue) and **Clear**. Select a word to format just that word, or format the whole piece by clicking a button without selecting.
- **Change the words right on the preview** for anything that comes from the form (buyer, consignee, shipment, vehicle details, VIN, accessories and charges, payment terms, remarks, prepared by…). Press Enter or **Done**, and the form updates too. Addresses, terms and notes can have several lines (Enter adds a line).
- **Terms & conditions** wording can be changed for one invoice only, right on the preview. Settings stay as they are.
- **Locked:** prices, quantities, totals, amount in words, invoice number, dates, bank details and company details (these can be formatted but not retyped), and the security seal.
- Formatting is saved with the invoice and appears on the issued invoice, the PDF, print and shared links. If a field is later changed in the form, that field goes back to plain text.
- Everything on the invoice stays in capitals.

### Version 3.1: CFR
- New Incoterm **CFR** (Cost and Freight).
- **Freight on the invoice = no FOB/EXW.** As soon as a freight/shipping line is added, the Incoterm switches to **CFR** by itself and the list only offers **CFR or CNF** (plus **CIF** when there is also an insurance line). Remove the freight line and it goes back to what it was. The total then reads e.g. "TOTAL CFR PARAMARIBO".
- Drafts opened with freight and FOB/EXW are corrected the same way. Issued invoices are sealed and are not changed. To fix one, use **Unlock to change**, then issue it again.
- Old-invoice import now recognises CFR separately from CNF.
