import sys, os, json, glob, shutil
sys.path.insert(0, os.path.dirname(__file__)); sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'diagrams_src'))
from dh import *
import reqs, ucdesc, tc
from ucdata import UC, MODULES, REL

ROOT = '/home/claude/soas'
TEMPLATE = '/home/claude/proj/Software phase 2/SRS_template-ieee.docx'
DIAG = f'{ROOT}/docs/diagrams'; SHOT = f'{ROOT}/docs/screenshots'
TEAM = [('Ramez Abdelhameed', '692400644'), ('Abdelrahman Emam', '692400454'), ('Eyad Almoustafa', '692400583'),
        ('Noureldin Ebrahim', '692400584'), ('Youssef Rafik', '692400665'), ('Youssef Mossad', '692400601')]
PROJECT = 'Secure Online Auction System (SOAS)'
ORG = 'Egyptian Chinese University - Faculty of Computers and Information Systems\nCSC3201 Software Engineering - Dr. Heba Hamdy'
DATE = '10 Dec 2026'

doc = Document(TEMPLATE); D = Doc(doc)
P = doc.paragraphs
# ---------------------------------------------------------------- cover + header
P[3].runs[0].text = PROJECT
for r in P[3].runs[1:]: r.text = ''
P[4].runs[0].text = 'Version 2.0 (Phase 2) - approved for submission'
P[5].runs[0].text = 'Prepared by: ' + '; '.join(f'{n} ({i})' for n, i in TEAM[:3]) + ';'
for r in P[5].runs[1:]: r.text = ''
P[6].runs[0].text = ' '.join(f'{n} ({i});' for n, i in TEAM[3:]).rstrip(';')
for r in P[6].runs[1:]: r.text = ''
P[7].runs[0].text = 'Egyptian Chinese University, Faculty of Computers and Information Systems - CSC3201 Software Engineering (Dr. Heba Hamdy) - ' + DATE
for r in P[7].runs[1:]: r.text = ''
for s in doc.sections:
    for p in s.header.paragraphs: replace_in_paragraph(p, '<Project>', 'SOAS')
    # footer copyright line of the template is replaced by a project line
    for p in s.footer.paragraphs:
        if 'Karl' in p.text: replace_in_paragraph(p, p.text, 'SOAS SRS v2.0 - CSC3201 Software Engineering Project, Phase 2. Based on the IEEE-style SRS template by Karl E. Wiegers.')
# ---------------------------------------------------------------- TOC + revision history
for p in P[10:44]: p._p.getparent().remove(p._p)
for nm in ('toc 1', 'toc 2', 'toc 3'):
    try:
        st_ = doc.styles[nm]; st_.paragraph_format.space_after = Pt(0); st_.paragraph_format.space_before = Pt(0); st_.paragraph_format.line_spacing = 0.92; st_.font.size = Pt(8)
    except KeyError: pass
toc_para = P[44]            # first empty Normal paragraph after the removed entries
toc_field(toc_para)
rev = doc.tables[0]
rows = [('SOAS team', 'Phase 1', 'Initial SRS (6 functional requirements, 6 non-functional requirements, 6 use cases)', '1.0'),
        ('SOAS team (6 members)', DATE, 'Phase 2: nine modules, 54 FR, 22 NFR, 19 use cases, 40 draw.io diagrams, implementation, 56 tests', '2.0')]
while len(rev.rows) < len(rows) + 1: rev.add_row()
for ri, row in enumerate(rows, 1):
    for ci, v in enumerate(row): set_cell_text(rev.cell(ri, ci), v)
# ---------------------------------------------------------------- remove template body, keep final sectPr
body = doc.element.body
start = list(body).index(P[50]._p)
for c in list(body)[start:-1]: body.remove(c)
# enable automatic field refresh when the file is opened in Word
st = doc.settings.element; uf = OxmlElement('w:updateFields'); uf.set(qn('w:val'), 'true'); st.append(uf)

from ucdata import UC, MODULES, REL
for s_ in doc.sections[2:]:
    s_.top_margin = Inches(0.8); s_.bottom_margin = Inches(0.65); s_.left_margin = Inches(0.8); s_.right_margin = Inches(0.8)
FRTOT = sum(len(v[1]) for v in reqs.FR.values()); NFRTOT = sum(len(x[2]) for x in reqs.NFR)
def fr_for(uc):
    return [f[0] for m in reqs.FR.values() for f in m[1] if uc in [t.strip() for t in f[3].split(',')]]
def img(name): return f'{DIAG}/{name}.png'

# ============================ 1. INTRODUCTION
D.h('Introduction', 1)
D.h('Purpose', 2)
D.p(f'This Software Requirements Specification (SRS) specifies **version 2.0 of the Secure Online Auction System (SOAS)**, the Phase 2 deliverable of the CSC3201 Software Engineering project. It describes the complete product - nine modules, web interface, server and database - with {FRTOT} functional requirements, {NFRTOT} non-functional requirements and 19 use cases. Every requirement is traceable to a use case, a test case (Appendix D) and a Jira issue (Appendix E), and every diagram in Appendix B is derived from the same use cases so that the models do not contradict each other.')
D.h('Document Conventions', 2)
D.p('Identifiers: FR-<module>-nn functional requirement, NFR-<category>-nn non-functional requirement, BR-nn business rule, UC-nn use case, TC-nn test case, AD / SD / SSD / CD / ERD / ARCH diagrams. Priority: **H** high, **M** medium, **L** low; every requirement carries its own priority. "Shall" is mandatory. Money is in US dollars stored as integer cents; time is UTC.')
D.h('Intended Audience and Reading Suggestions', 2)
D.p('Instructors and testers should read Sections 1, 2, 4 and Appendices B and D; developers Sections 3-5 and Appendix B.4-B.6; project managers Section 2 and Appendix E. Section 2 gives the overall description, Section 3 the interfaces, Section 4 the features with all functional requirements, Section 5 the non-functional requirements and business rules, Section 6 other requirements. Appendix A is the glossary, B the analysis and design models, C open items, D implementation and test evidence, E traceability.')
D.h('Product Scope', 2)
D.p('SOAS is a web marketplace for timed auctions. **Sellers** publish items with a photo, opening price, optional hidden reserve price, minimum increment and deadline. **Buyers** search, watch and bid. The system **closes every auction automatically**, selects the winner, creates an order, lets the winner pay from a demo wallet, the seller ship and the buyer confirm and review. **Administrators** moderate listings, users and reports and read an audit log. Benefits: fair and transparent bidding (a unique constraint plus transactions make double winners impossible), trust (ratings, reports, moderation), security by design and zero-install deployment (one Node.js process and one SQLite file).')
D.p('**Out of scope:** real payment gateways, e-mail/SMS, automatic proxy bidding, multi-language UI and native mobile apps (future work, Appendix C).')
D.h('References', 2)
D.bullets(['IEEE Std 830-1998 and the Wiegers SRS template (file SRS_template-ieee.docx).', 'CSC3201 Software Engineering - Phase 2 grading rubric, Egyptian Chinese University.', 'OMG UML 2.5.1 (use case, activity, sequence, class, object, communication diagrams).', 'OWASP ASVS 4.0 / Top 10 (2021); Node.js and Bootstrap 5.3 documentation.', 'Project repository (GitHub) and Jira project SOAS - URLs in Appendix C.'])

# ============================ 2. OVERALL DESCRIPTION
D.h('Overall Description', 1)
D.h('Product Perspective', 2)
D.p('SOAS is a new, self-contained three-tier web application: browser client, a single Node.js process implementing **MVC with a service layer** (Router, Controllers, Services, Models/Repositories, Views, EventBus) and an embedded SQLite database plus an upload folder for item photos. Figure ARCH-01 (Appendix B.6) shows the architecture.')
D.h('Product Functions', 2)
mods_txt = {'M1': 'register, sign in/out, profile, password', 'M2': 'create, edit, cancel auctions; photo upload; reserve and increment', 'M3': 'search, filter, sort, details, watchlist, report', 'M4': 'bid, rule validation, anti-sniping, my bids',
            'M5': 'scheduler, closing, reserve rule, winner, order, expiry', 'M6': 'event-driven notifications, unread badge', 'M7': 'wallet, pay with 5 % fee, ship, confirm', 'M8': 'rate seller after completed order', 'M9': 'dashboard, suspend users, moderate reports, categories, audit log'}
D.table([['Module', 'Functions', 'Use cases', 'FR']] + [[f'{m} {MODULES[m]}', mods_txt[m], ', '.join(i[3:] for i in UC if UC[i][1] == m), str(len(reqs.FR[m][1]))] for m in MODULES], [1.5, 3.3, 1.0, 0.4], caption='Modules (use case numbers UC-nn)')
D.h('User Classes and Characteristics', 2)
D.table([['User class', 'Characteristics and privileges'], ['Guest', 'Anonymous visitor: browse, search, view details and seller pages, register, sign in.'], ['Buyer', 'All guest rights + bid, watchlist, my bids, wallet, pay, confirm, review, report, notifications.'],
 ['Seller', 'Create/edit/cancel own auctions with photos, dashboard, ship orders, wallet, report, notifications.'], ['Administrator', 'Dashboard, users, listing moderation, reports, categories, audit log; cannot bid or sell.'], ['Scheduler (system)', 'Internal 1-second timer: closes auctions and expires unpaid orders.']], [1.4, 5.1], caption='User classes')
D.h('Operating Environment', 2)
D.p('Server: Windows, macOS or Linux with **Node.js 22.13+** (no packages to install; Bootstrap 5.3 is bundled), 2 GB RAM. Client: current Chrome, Edge, Firefox or Safari, 360 px and wider. Data: SQLite file (WAL mode) and a photo folder. HTTP on port 3000; HTTPS through a reverse proxy (SOAS_HTTPS=1).')
D.h('Design and Implementation Constraints', 2)
D.bullets(['JavaScript (Node.js ES modules) with built-in modules only; HTML5 + Bootstrap 5 server-rendered views; small scripts for countdown/polling.', 'MVC + service layer + Repository pattern; business rules only in services; money in integer cents; all payments simulated.', 'Developed with Git/GitHub and Jira; deliverables: SRS in the IEEE template, draw.io diagrams, tests, printed poster.'])
D.h('User Documentation', 2)
D.p('README.md (install, run, demo accounts), this SRS, the draw.io diagram file, the test-case table with recorded video, and the A1 poster.')
D.h('Assumptions and Dependencies', 2)
D.p('Users have JavaScript and cookies enabled; the server clock is correct; one application instance owns the database file; third-party code is limited to Node.js and Bootstrap 5.3.2 (MIT). Item photos are either uploaded (JPEG/PNG/WebP, 2 MB) or linked by URL.')

# ============================ 3. EXTERNAL INTERFACES
D.h('External Interface Requirements', 1)
D.h('User Interfaces', 2)
D.p('The interface is a responsive Bootstrap 5 web UI: collapsible navigation, photo card grid, tables, labelled forms, text status badges, flash alerts and a footer stating that money is demo money. Figures 1-4 show the implemented screens (the responsive phone layout is shown on the poster). Requirements UI-01 to UI-03: every page has navigation, main landmark and footer; forms show labels, correct input types and help texts; status is always shown with text.')
D.pair([(f'{SHOT}/01-catalog-desktop.png', 'Catalog (guest)'), (f'{SHOT}/03-auction-detail.png', 'Auction detail and bidding (buyer)')], 'portrait', 3.15, 3.0)
D.pair([(f'{SHOT}/08-create-auction.png', 'Create auction with photo upload'), (f'{SHOT}/09-admin-dashboard.png', 'Administration dashboard')], 'portrait', 3.15, 3.4)
D.h('Hardware Interfaces', 2); D.p('None; the product runs on general-purpose computers and is used through the browser (keyboard, mouse, touch).')
D.h('Software Interfaces', 2)
D.table([['Component', 'Interface'], ['Node.js >= 22.13', 'node:http server, node:crypto (scrypt, tokens), node:sqlite (SQL with prepared statements, WAL).'], ['Bootstrap 5.3.2', 'Bundled CSS/JS under /vendor (works offline).'], ['Browsers', 'HTML5, CSS3, ES2020, fetch for polling.'], ['Git/GitHub, Jira', 'Source control; issues SOAS-n referenced in commits.']], [1.5, 5.0], caption='Software interfaces')
D.h('Communications Interfaces', 2)
D.p('HTTP/1.1 (HTTPS in production). Forms use application/x-www-form-urlencoded; the seller form uses multipart/form-data for the photo. JSON is returned only by /api/auctions, /api/health, /api/notifications/unread and /auctions/:id/state. Cookies: **session** (HttpOnly, SameSite=Lax, 24 h) and a short-lived **flash** cookie.')
D.table([['Route group', 'Access'], ['GET / , /auctions/:id, /sellers/:id, /api/*, /auctions/:id/state', 'public'], ['/register, /login, POST /logout, /profile, /wallet, /notifications', 'public / signed-in'], ['POST /auctions/:id/bid|watch|report, /my-bids, /watchlist, /orders/:id/pay|confirm|review', 'buyer'],
 ['/seller, /seller/new, /seller/:id/edit|cancel, POST /orders/:id/ship', 'seller'], ['/admin, /admin/users|auctions|reports|categories|audit and POST actions', 'admin']], [5.0, 1.5], caption='HTTP interface summary')

# ============================ 4. SYSTEM FEATURES
D.h('System Features', 1)
D.p(f'Each feature is one module: a short description with priority, then its functional requirements ({FRTOT} in total). The stimulus/response behaviour of every use case is specified in Appendix B.2 and drawn in the activity and sequence diagrams.')
PRI = {'M1': 'High - prerequisite for all other features.', 'M2': 'High - without listings there is nothing to bid on.', 'M3': 'High - main entry point of all users.', 'M4': 'High - core business function.', 'M5': 'High - makes auctions trustworthy and automatic.', 'M6': 'Medium - keeps users informed without e-mail.',
       'M7': 'High - completes the transaction.', 'M8': 'Medium - builds trust.', 'M9': 'High for safety, medium for statistics.', 'M0': 'High - cross-cutting behaviour.'}
for m in ['M1', 'M2', 'M3', 'M4', 'M5', 'M6', 'M7', 'M8', 'M9', 'M0']:
    name, frs = reqs.FR[m]
    D.h(name, 2)
    D.p(f'**Priority:** {PRI[m]} **Use cases:** ' + (', '.join(i for i in UC if UC[i][1] == m) or 'all.'), size=10)
    D.table([['ID', 'Requirement', 'Pri.', 'Use case', 'Test']] + [[a, b, c, d_.replace('UC-', ''), e] for a, b, c, d_, e in frs], [0.8, 4.75, 0.35, 0.6, 0.5], size=7.5)

# ============================ 5. NFR
D.h('Other Nonfunctional Requirements', 1)
nf = {c[0]: c for c in reqs.NFR}
def nfr(title, key): D.table([['ID', 'Requirement', 'Test']] + [[a, b, c] for a, b, c in nf[key][2]], [0.95, 5.05, 0.6], size=8)
D.h('Performance Requirements', 2); nfr('p', 'Performance Requirements')
D.h('Safety Requirements', 2); nfr('s', 'Safety Requirements')
D.h('Security Requirements', 2); nfr('s', 'Security Requirements')
D.h('Software Quality Attributes', 2)
for k in ['Reliability and Availability', 'Usability and Accessibility', 'Compatibility and Portability', 'Maintainability and Data Integrity']:
    D.p(f'**{k}**', keep=True, size=10); nfr(k, k)
D.h('Business Rules', 2)
D.table([['ID', 'Business rule']] + [list(b) for b in reqs.BR], [0.7, 6.0], size=8)

# ============================ 6. OTHER
D.h('Other Requirements', 1)
D.table([['ID', 'Requirement'], ['OR-DB-01', 'The schema shall be created automatically on first start and seeded with 8 categories and one administrator (admin@soas.local; password from SOAS_ADMIN_PASSWORD or the documented demo default, to be changed).'],
 ['OR-LEG-01', 'The product is a course project and shall state that amounts are demonstration money.'], ['OR-I18N-01', 'English only; texts are isolated in view modules so translation can be added later.'], ['OR-DEP-01', 'Configuration only through environment variables PORT, SOAS_DB, SOAS_HTTPS, SOAS_ADMIN_PASSWORD; start with `npm start`.']], [1.0, 5.5], size=8.5)

# ============================ APPENDIX A
D.h('Appendix A: Glossary', 1, numbered=False)
D.table([['Term', 'Definition'], ['Auction / Bid', 'Timed sale of one item / an offer of money stored in integer cents, unique per auction and amount.'], ['Reserve price', 'Hidden minimum; below it the auction ends without a winner.'], ['Anti-sniping', 'A bid in the last 2 minutes extends the deadline by 2 minutes (max 10).'],
 ['Order / Wallet', 'Record created for the winner (pending payment, paid, shipped, completed, expired) / demo balance used to pay it.'], ['CSRF / CSP', 'Cross-site request forgery (mitigated by tokens and Origin check) / Content-Security-Policy header.'], ['MVC, Repository, Observer, Strategy', 'Architecture and design patterns used (Appendix D.5).'], ['SSD', 'System sequence diagram: actor and system as a black box.']], [1.6, 4.9], size=8.5)

# ============================ APPENDIX B
D.set_orient('landscape')
D.h('Appendix B: Analysis and Design Models', 1, numbered=False)
D.p('All 40 diagrams were drawn in draw.io (file docs/drawio/SOAS-ALL-diagrams.drawio, one page per figure; PNG exports in docs/diagrams). Consistency rules followed: every use case UC-nn has its activity diagram (AD) and sequence diagram (SD); object names in the sequence diagrams are the classes of CD-03; entities in CD-01/CD-02 are the tables of ERD-01.')
D.h('B.1 Use case diagram', 3, numbered=False)
D.figure(img('UCD-00_Complete_system'), 'UCD-00 Use case diagram of the whole system (actors, 19 use cases, modules, include/extend)', 'landscape', max_h=4.6)
D.h('B.2 Use case descriptions', 3, numbered=False)
D.set_orient('landscape')
rows = [['Use case / actors / Jira', 'Preconditions -> postconditions', 'Main flow', 'Alternative and exception flows', 'Req.']]
for i, (uc, (name, mod, actors)) in enumerate(UC.items()):
    desc, pre, post, main, alt = ucdesc.D[uc]
    rel = '; '.join(f'{a[3:]} {k} {b[3:]}' for a, b, k in REL if uc in (a, b))
    rows.append([f'**{uc} {name}**\n{", ".join(actors)}\nSOAS-{10 + i}' + (f'\n{rel}' if rel else ''), f'{pre}\n-> {post}', '\n'.join(f'{j}. {s}' for j, s in enumerate(main, 1)), '\n'.join(alt), ', '.join(f.replace('FR-', '') for f in fr_for(uc))])
D.table(rows, [1.5, 1.85, 3.6, 2.1, 0.75], size=7, caption='Use case descriptions (19)')

D.h('B.3 Activity diagrams', 3, numbered=False)
D.p('One activity diagram per use case; use cases forming one workflow share a diagram (AD-04: UC-04/05, AD-07: UC-08/09/10, AD-09: UC-12/13/14, AD-10: UC-15/16, AD-11: UC-17/19).')
D.pair([(img('AD-01_Register_account'), 'AD-01 UC-01 Register'), (img('AD-02_Sign_in'), 'AD-02 UC-02 Sign in/out')])
D.pair([(img('AD-03_Profile'), 'AD-03 UC-03 Profile and password'), (img('AD-04_Search_view_watch'), 'AD-04 UC-04, UC-05 Search, view, watch')])
D.pair([(img('AD-11_Admin_user_management'), 'AD-11 UC-17, UC-19 Administer'), (img('AD-12_Notifications'), 'AD-12 UC-18 Notifications')])
D.pair([(img('AD-05_Create_auction'), 'AD-05 UC-06 Create auction'), (img('AD-06_Edit_or_cancel_auction'), 'AD-06 UC-07 Edit or cancel')], 'landscape', 4.6, 6.4)
D.pair([(img('AD-07_Place_bid'), 'AD-07 UC-08/09/10 Place bid'), (img('AD-09_Pay_and_fulfil_order'), 'AD-09 UC-12/13/14 Order workflow')], 'landscape', 4.7, 6.5)
D.pair([(img('AD-08_Close_auction'), 'AD-08 UC-11 Close auction'), (img('AD-10_Report_and_moderate'), 'AD-10 UC-15/16 Report and moderate')], 'landscape', 4.7, 6.5)

D.h('B.4 Sequence diagrams', 3, numbered=False)
D.p('One sequence diagram per use case (SD-01 to SD-17; UC-09 and UC-10 appear inside SD-08 as the included rule check and the optional extension), plus three system sequence diagrams (SSD) for the core scenarios. Alternatives use alt, opt and loop fragments.')
sd = ['SD-01_Register', 'SD-02_Sign_in_and_out', 'SD-03_Profile_and_password', 'SD-04_Search_and_view', 'SD-05_Watchlist', 'SD-06_Create_auction', 'SD-07_Edit_or_cancel', 'SD-08_Place_bid', 'SD-09_Close_auction', 'SD-10_Pay_order', 'SD-11_Ship_and_confirm', 'SD-12_Review_seller', 'SD-13_Report_listing', 'SD-14_Moderate', 'SD-15_Users_and_categories', 'SD-16_Notifications', 'SD-17_Dashboard_and_audit']
sdc = ['SD-01 UC-01 Register', 'SD-02 UC-02 Sign in/out', 'SD-03 UC-03 Profile', 'SD-04 UC-04 Search and view', 'SD-05 UC-05 Watchlist', 'SD-06 UC-06 Create auction', 'SD-07 UC-07 Edit or cancel', 'SD-08 UC-08/09/10 Place bid', 'SD-09 UC-11 Close auction', 'SD-10 UC-12 Pay order', 'SD-11 UC-13 Ship and confirm', 'SD-12 UC-14 Review', 'SD-13 UC-15 Report', 'SD-14 UC-16 Moderate', 'SD-15 UC-17 Users and categories', 'SD-16 UC-18 Notifications', 'SD-17 UC-19 Dashboard and audit']
D.set_orient('portrait')
for k in range(0, len(sd), 2):
    for nm, cap in zip(sd[k:k + 2], sdc[k:k + 2]): D.figure(img(nm), cap, 'portrait', max_h=4.5, max_w=6.8)
D.h('B.5 System architecture and data dictionary', 3, numbered=False)
D.set_orient('portrait')
schema = json.load(open(f'{ROOT}/docs/srs_src/dbschema.json'))
D.p('**Data dictionary (key columns).** Full column lists are in the ERD and in src/core/db.js.', size=10, keep=True)
rows = [['Table', 'Columns (PK underlined by order, FK ->)', 'Constraints']]
cons = {'users': 'UNIQUE email; CHECK balance >= 0; role/status enums', 'sessions': '24 h expiry; csrf token per session', 'categories': 'UNIQUE name', 'auctions': 'CHECK opening > 0, reserve >= opening; status enum; indexes (status, ends), seller, category', 'bids': 'UNIQUE(auction_id, amount); index (auction_id, amount DESC)',
        'watchlist': 'PK(user_id, auction_id)', 'notifications': 'index (user_id, is_read, id)', 'orders': 'UNIQUE auction_id; status enum', 'transactions': 'type enum topup/payment/sale/fee', 'reviews': 'UNIQUE order_id; CHECK rating 1..5', 'reports': 'UNIQUE(reporter_id, auction_id)', 'audit_log': 'append-only'}
for t, info in schema.items():
    fk = {f['from']: f"{f['table']}" for f in info['fks']}
    rows.append([t, ', '.join(c['name'] + (' (PK)' if c['pk'] else '') + (f' -> {fk[c["name"]]}' if c['name'] in fk else '') for c in info['cols']), cons.get(t, '')])
D.table(rows, [0.9, 3.9, 1.7], size=7.5, caption='Data dictionary')
D.figure(img('ARCH-01_System_architecture'), 'ARCH-01 System architecture (layered MVC; Repository, Observer, Strategy)', 'portrait', max_h=6.3, max_w=5.6)


D.h('B.6 System sequence diagrams (SSD)', 3, numbered=False)
D.pair([(img('SSD-01_Place_bid'), 'SSD-01 Place a bid'), (img('SSD-02_Create_auction'), 'SSD-02 Publish an auction'), (img('SSD-03_Pay_order'), 'SSD-03 Pay, ship, confirm')], 'landscape', 3.0, 4.2)
D.h('B.7 Class diagrams', 3, numbered=False)
D.p('The structure of the whole system is covered by three class diagrams split by layer and module: CD-01 users and accounts, CD-02 auction domain (attributes, operations, multiplicities) and CD-03 the MVC implementation classes (controllers, services, models, views, core).', size=10)
D.figure(img('CD-01_Users_and_accounts'), 'CD-01 Class diagram - users, sessions, notifications, audit', 'landscape', max_h=5.7)
D.figure(img('CD-02_Auction_domain'), 'CD-02 Class diagram - auction domain', 'landscape', max_h=5.8)
D.figure(img('CD-03_MVC_implementation'), 'CD-03 Implementation class diagram with the MVC pattern', 'landscape', max_h=5.8)
D.h('B.8 Database', 3, numbered=False)
D.figure(img('ERD-01_Database'), 'ERD-01 Entity relationship diagram (12 tables; money in cents, time in UTC ms)', 'landscape', max_h=5.8)
D.h('B.9 Additional UML diagrams (bonus)', 3, numbered=False)
D.pair([(img('OBJ-01_Object_diagram'), 'OBJ-01 Object diagram (running auction)'), (img('COM-01_Communication'), 'COM-01 Communication diagram (place a bid)')], 'landscape', 4.6, 3.6)

# ============================ APPENDIX C
D.set_orient('landscape')
D.h('Appendix C: To Be Determined List', 1, numbered=False)
D.table([['#', 'Open item', 'Needed by'], ['1', 'Enter the GitHub repository URL and the Jira project URL (key SOAS, import docs/jira/SOAS-jira-import.csv).', 'Before submission'], ['2', 'Confirm student IDs of members 4-6 (completed with prefix 692400).', 'Before printing'],
 ['3', 'Record the manual test video (docs/testing/VIDEO-SCRIPT.md) and mark the manual results in Appendix D.', 'Before discussion'], ['4', 'Future work: e-mail/SMS notifications, payment gateway, proxy bidding, multi-language UI, PostgreSQL.', 'Phase 3']], [0.4, 7.4, 1.4], size=8.5)

# ============================ APPENDIX D
D.h('Appendix D: Implementation and Testing', 1, numbered=False)
D.h('D.1 Implemented modules (all worked and tested)', 3, numbered=False)
def loc(path): return sum(sum(1 for _ in open(f, encoding='utf-8')) for f in glob.glob(f'{ROOT}/{path}', recursive=True))
modrows = [['Module', 'Main files (src/)', 'Tests'], ['M1 Account & Profile', 'services/account.js, controllers/auth.js', 'TC-01..04'], ['M2 Seller Listings + photo upload', 'services/listing.js, core/uploads.js, controllers/seller.js', 'TC-09..12'], ['M3 Catalog & Watchlist', 'services/catalog.js, models/auctions.js', 'TC-05..08'],
 ['M4 Bidding', 'services/bidding.js, services/bidRules.js', 'TC-13..16, 21'], ['M5 Auction Closing', 'services/closing.js (scheduler in server.js)', 'TC-17, 18, 24'], ['M6 Notifications', 'services/notifications.js, core/events.js', 'TC-19, 20'], ['M7 Orders & Wallet', 'services/orders.js, models/orders.js', 'TC-22, 23'],
 ['M8 Reviews', 'services/orders.js (review)', 'TC-25'], ['M9 Administration', 'services/admin.js, models/admin.js', 'TC-26..29']]
D.table(modrows, [3.0, 5.0, 1.2], size=8.5)
summary = open(f'{ROOT}/docs/srs_src/testsummary.txt').read().replace('# ', '').replace('\n', '; ')
D.p(f'Run: `npm start` (http://127.0.0.1:3000), `npm run seed` for demo data, `npm test`. Result of `npm test` on the delivered code: **{summary}** - four test files that start a real HTTP server with an in-memory database and exercise routing, CSRF, sessions, services, SQL, uploads and views together. Code size: {loc("src/**/*.js") + loc("server.js")} lines of server code, {loc("tests/*.js")} lines of tests.', size=10)
D.h('D.2 Test cases', 3, numbered=False)
D.p('Automated = executed by `npm test`. The "Manual result" column is filled while recording the video (docs/testing/VIDEO-SCRIPT.md).', size=10)
D.set_orient('landscape')
rows = [['ID', 'Title', 'Preconditions', 'Steps', 'Expected result', 'Requirements', 'Automated', 'Manual result']]
for t in tc.T: rows.append([t[0], f'{t[1]} ({t[2]})', t[3], t[4], t[5], t[6], 'Pass' if t[7] != 'manual' else 'manual', '[ ] Pass [ ] Fail'])
D.table(rows, [0.45, 1.3, 1.0, 2.7, 2.1, 1.0, 0.55, 0.7], size=7)
D.h('D.3 Design patterns applied (bonus)', 3, numbered=False)
D.table([['Pattern', 'Where', 'Benefit'], ['Observer', 'core/events.js (EventBus) -> services/notifications.js', 'Notifications and audit are decoupled from bidding, closing, orders.'], ['Strategy', 'services/bidRules.js', 'Bid rules are interchangeable functions; add a rule in one line.'], ['Repository', 'src/models/*.js', 'SQL hidden behind named operations; database replaceable.'],
 ['Factory / DI', 'container.js, server.js createApp()', 'Isolated instances for tests.'], ['Front controller', 'core/router.js + server.js', 'CSRF, headers, rate limit and errors in one place.']], [1.6, 3.8, 3.8], size=8.5)
D.h('D.4 Discussion notes', 3, numbered=False)
D.bullets(['**Double winner?** UNIQUE(auction_id, amount) plus an IMMEDIATE transaction; TC-15 fires two equal bids in parallel.', '**Money errors?** Integer cents, CHECK(balance >= 0), one transaction for debit, credit, fee and ledger.', '**Closing without cron?** 1-second timer plus a check on every request; idempotent (unique order per auction).',
 '**Security?** scrypt, lockout, CSRF token + Origin, CSP, prepared SQL, escaped output, signature-checked uploads, server-side authorisation.', '**Real photos?** Sellers upload JPEG/PNG/WebP (2 MB, validated by signature); demo photos in public/img/products can be replaced by real ones.'])

# ============================ APPENDIX E
D.h('Appendix E: Traceability and Jira', 1, numbered=False)
D.p('Importing docs/jira/SOAS-jira-import.csv into an empty Jira project with key SOAS creates 9 epics (SOAS-1..9, one per module), 19 stories (SOAS-10..28, one per use case, in the order UC-01..UC-19) and 12 tasks (SOAS-29..40). The use-case table in B.2 lists each story key; every FR table in Section 4 lists its use case and test case.', size=10)

cp = doc.core_properties; cp.title = 'Software Requirements Specification - Secure Online Auction System (SOAS) v2.0'; cp.author = 'SOAS team - CSC3201'; cp.last_modified_by = 'SOAS team'; cp.subject = 'CSC3201 Software Engineering - Phase 2'; cp.comments = ''
out = f'{ROOT}/docs/srs/SOAS_SRS_v2.0.docx'
os.makedirs(os.path.dirname(out), exist_ok=True)
doc.save(out); print('saved', out)
