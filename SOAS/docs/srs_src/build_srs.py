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
toc_para = P[44]            # first empty Normal paragraph after the removed entries
toc_field(toc_para)
rev = doc.tables[0]
rows = [('SOAS team', 'Phase 1', 'Initial SRS (6 functional requirements, 6 non-functional requirements, 6 use cases)', '1.0'),
        ('SOAS team (6 members)', DATE, 'Phase 2: complete rewrite - nine modules, 123 FR, 53 NFR, 42 use cases, 40 draw.io diagrams, implementation, tests, traceability', '2.0')]
while len(rev.rows) < len(rows) + 1: rev.add_row()
for ri, row in enumerate(rows, 1):
    for ci, v in enumerate(row): set_cell_text(rev.cell(ri, ci), v)
# ---------------------------------------------------------------- remove template body, keep final sectPr
body = doc.element.body
start = list(body).index(P[50]._p)
for c in list(body)[start:-1]: body.remove(c)
# enable automatic field refresh when the file is opened in Word
st = doc.settings.element; uf = OxmlElement('w:updateFields'); uf.set(qn('w:val'), 'true'); st.append(uf)

W = D  # alias
def screenshot(name, caption, w=6.2):
    D.set_orient('portrait'); para = doc.add_paragraph(); para.alignment = WD_ALIGN_PARAGRAPH.CENTER; para.paragraph_format.keep_with_next = True; para.paragraph_format.line_spacing_rule = WD_LINE_SPACING.SINGLE
    para.add_run().add_picture(f'{SHOT}/{name}', width=Inches(w)); D.fig += 1
    D.p(f'Figure {D.fig}: {caption}', italic=True, size=9.5, align='center')

# ================================================================= 1. INTRODUCTION
D.h('Introduction', 1)
D.h('Purpose', 2)
D.p('This Software Requirements Specification (SRS) describes the requirements of **version 2.0 of the Secure Online Auction System (SOAS)**, the Phase 2 deliverable of the CSC3201 Software Engineering course project. It covers the complete product: nine functional modules (account management, seller listings, catalog and watchlist, bidding, auction closing, notifications, orders and wallet, reviews, administration), the web user interface, the server, the database and the automated test suite.')
D.p('The document is written to match the implemented system: every functional requirement is traceable to at least one use case (Appendix B), one automated or manual test case (Appendix D) and one Jira issue (Appendix E). The same team wrote the code, the requirements and the 40 draw.io diagrams that are delivered with this document.')
D.h('Document Conventions', 2)
D.bullets([
 '**Requirement identifiers:** FR-<module>-<nn> for functional requirements (for example FR-BID-05), NFR-<category>-<nn> for non-functional requirements, BR-<nn> for business rules, UC-<nn> for use cases, TC-<nn> for test cases, AD/SD/SSD/ERD/CD/ST/OBJ/COM/ARCH/DEP for diagrams.',
 '**Priority:** H (high, must be delivered), M (medium, should be delivered), L (low, nice to have). Every requirement statement carries its own priority; detailed requirements do not inherit priorities.',
 '**Wording:** "shall" marks a mandatory requirement, "should" a recommendation, "may" an option. Amounts are in US dollars and stored in cents; all times are UTC.',
 '**Typography:** bold text marks defined terms and key values; tables are used for requirements; figures are numbered continuously and every figure is also available as an editable draw.io page.'])
D.h('Intended Audience and Reading Suggestions', 2)
D.table([['Reader', 'What to read first', 'Why'],
 ['Course instructor / teaching assistant', 'Sections 1, 2, 4, Appendix D (test cases) and Appendix B (models)', 'Check completeness against the grading rubric and see evidence of implementation and testing.'],
 ['Developers', 'Sections 3, 4, 5 and Appendix B.6-B.8 (database, classes, MVC)', 'Understand interfaces, rules and the structure of the code base.'],
 ['Testers', 'Section 4 (requirements), Appendix D and E', 'Derive test cases and trace results to requirements.'],
 ['Project managers / Jira owners', 'Section 2.2 and Appendix E', 'Plan sprints and track epics and stories.'],
 ['End users (buyers, sellers, administrators)', 'Section 2.3 and Section 4 introductions', 'Learn what each role can do.']], [1.8, 2.5, 2.2], caption='Reading guide')
D.p('Section 2 gives the overall description, Section 3 the external interfaces, Section 4 the system features with all functional requirements, Section 5 the non-functional requirements and business rules, and Section 6 other requirements. Appendix A is the glossary, Appendix B the analysis and design models (use cases, activity, sequence, database, class, architecture and additional UML diagrams), Appendix C the open-issues list, Appendix D the implementation and test evidence and Appendix E the traceability matrix and Jira backlog.')
D.h('Product Scope', 2)
D.p('SOAS is a web-based timed-auction marketplace. **Sellers** list items with an opening price, an optional hidden reserve price, a minimum bid increment and a deadline. **Buyers** search the catalog, watch items and place competing bids. The system **automatically closes** each auction at its deadline, selects the winner, creates an order, lets the winner pay from a demonstration wallet, lets the seller ship, lets the buyer confirm and review the seller, and keeps everybody informed through notifications. **Administrators** moderate users, listings and reports and can inspect an audit log.')
D.p('**Objectives and benefits.**')
D.bullets(['Fair, transparent bidding: every bid is validated against the same rules and recorded atomically; two equal simultaneous bids can never both win.',
 'Trust: seller ratings, reports, moderation and an audit trail discourage fraud.',
 'Security by design: hashed passwords, lockout, CSRF protection, strict content-security policy, parameterised SQL and escaped output.',
 'Low cost of ownership: one Node.js process and one SQLite file, no runtime dependencies, runs on any laptop.'])
D.p('**Out of scope in this release:** real payment gateways, e-mail or SMS delivery (notifications are in-app), automatic proxy bidding, image upload (images are referenced by URL), multi-language interface and native mobile applications. They are listed as future enhancements in Appendix C.')
D.h('References', 2)
D.bullets([
 'IEEE Std 830-1998, Recommended Practice for Software Requirements Specifications; template by K. E. Wiegers, "Software Requirements Specification for <Project>" (file SRS_template-ieee.docx).',
 'CSC3201 Software Engineering - SW Project Grading Rubric, Phase 2 (Dr. Heba Hamdy), Egyptian Chinese University, 2025/2026.',
 'OMG, Unified Modeling Language Specification, version 2.5.1 (use case, activity, sequence, class, object, communication, state machine and deployment diagrams).',
 'OWASP Application Security Verification Standard 4.0 and OWASP Top 10 (2021) - guidance for the security requirements.',
 'Node.js documentation, node:sqlite and node:http modules (https://nodejs.org/docs). Bootstrap 5.3 documentation (https://getbootstrap.com).',
 'Project repository (GitHub) and Jira project key SOAS - see Appendix C for the URLs entered by the team.',
 'Delivered with this SRS: SOAS-ALL-diagrams.drawio (40 pages), the /diagrams PNG exports, the source code and the automated test suite.'])

# ================================================================= 2. OVERALL DESCRIPTION
D.h('Overall Description', 1)
D.h('Product Perspective', 2)
D.p('SOAS is a new, self-contained product. It replaces the small Phase 1 prototype (one seller role and six requirements) by a platform with nine modules and four user roles. It is a classic three-tier web application: a browser client, a single Node.js application process that implements the **MVC architectural pattern** with a service layer, and an embedded SQLite database. Figure 1 shows the major components and external interfaces; the layered architecture and the deployment view are detailed in Appendix B.8.')
D.figure(f'{DIAG}/ARCH-01_System_architecture.png', 'System architecture of SOAS (layered MVC with Repository, Observer and Strategy)', 'portrait', max_h=7.8)
D.h('Product Functions', 2)
D.table([['Module', 'Major functions', 'Use cases', 'FR count'],
 *[[f'{m}: {MODULES[m]}', {
   'M1': 'Register, sign in/out, profile, password change, seller profile', 'M2': 'Create, edit, cancel auctions; reserve and increment; seller dashboard',
   'M3': 'Browse, search, filter, sort, paginate, detail page, watchlist, report listing', 'M4': 'Place bid, validate rules, anti-sniping, bid history, my bids',
   'M5': 'Scheduler, close auction, reserve rule, winner selection, order creation, order expiry', 'M6': 'Event-driven in-app notifications, unread badge, mark read',
   'M7': 'Wallet top-up, pay order with 5 % fee, ship, confirm, transactions', 'M8': 'Review seller after completed order, seller rating',
   'M9': 'Dashboard, user suspension, listing removal, report queue, categories, audit log'}[m],
   ', '.join(i for i in UC if UC[i][1] == m), str(len(reqs.FR[m][1]))] for m in ['M1', 'M2', 'M3', 'M4', 'M5', 'M6', 'M7', 'M8', 'M9']]],
 [1.6, 2.7, 1.5, 0.6], caption='Product functions grouped by module')
D.figure(f'{DIAG}/UCD-07_System_context.png', 'Use case diagram - system context (actors and modules)', 'landscape', max_h=5.5)
D.h('User Classes and Characteristics', 2)
D.table([['User class', 'Characteristics', 'Privileges', 'Importance'],
 ['Guest (visitor)', 'Anonymous, first-time or occasional, any technical level.', 'Browse, search, view details and seller pages, register, sign in.', 'High (acquisition)'],
 ['Buyer', 'Registered, frequent, uses phone or laptop; wants speed and fairness.', 'All guest rights + bid, watchlist, my bids, wallet, pay, confirm, review, report, notifications.', 'High'],
 ['Seller', 'Registered, lists several items, needs simple forms and clear status.', 'Create/edit/cancel own auctions, dashboard, ship orders, wallet, report, notifications.', 'High'],
 ['Administrator', 'Trusted staff member with moderate technical skills.', 'Dashboard, suspend/reactivate users, remove auctions, handle reports, manage categories, read audit log. Cannot bid or sell.', 'Medium'],
 ['Scheduler (system actor)', 'Internal timer inside the server process.', 'Close auctions, expire unpaid orders.', 'High']], [1.2, 2.2, 2.4, 0.8], caption='User classes')
D.h('Operating Environment', 2)
D.bullets(['**Server:** any computer running Windows 10/11, macOS 12+ or Linux with Node.js 22.13 or newer (Node 24 LTS recommended); 2 GB RAM and 200 MB disk are sufficient.',
 '**Client:** current Chrome, Edge, Firefox or Safari on desktop, Android or iOS; JavaScript enabled; viewport from 360 px.',
 '**Database:** embedded SQLite file (WAL mode) created automatically; no separate database server.',
 '**Network:** HTTP on port 3000 (configurable); HTTPS through a reverse proxy in production (environment variable SOAS_HTTPS=1 enables Secure cookies).'])
D.h('Design and Implementation Constraints', 2)
D.bullets(['The back end shall be written in JavaScript (Node.js, ES modules) using only built-in modules (http, crypto, sqlite) - no runtime npm packages.',
 'The user interface shall use HTML5 and Bootstrap 5 and shall be server-rendered; client-side JavaScript is limited to small scripts (countdown, polling) allowed by the content-security policy.',
 'The code shall follow MVC with a service layer and the Repository pattern; business rules shall not appear in controllers or views.',
 'Money shall be stored as integer cents; all timestamps as UTC milliseconds.',
 'All payments are simulated; the system shall not connect to real financial services.',
 'The project shall be developed under Git/GitHub with Jira issue keys in commit messages, and delivered with an SRS in the IEEE template, draw.io diagrams, tests and a printed poster.'])
D.h('User Documentation', 2)
D.bullets(['README.md - installation, start, demo accounts, test commands.', 'This SRS - requirements and models; the draw.io file for editable diagrams.', 'In-application hints (field help texts, flash messages, empty states).', 'Test-case table and recorded demonstration video (Appendix D).', 'Project poster (A1 PDF) summarising overview, problem, architecture, technology and screenshots.'])
D.h('Assumptions and Dependencies', 2)
D.bullets(['Users have a modern browser with JavaScript and cookies enabled.', 'The server clock is correct; deadlines are evaluated against the server time in UTC.',
 'A single application instance owns the database file; running two instances on the same file is not supported.',
 'Third-party components: Node.js runtime, Bootstrap 5.3.2 (MIT, bundled in /public/vendor). No other dependencies.',
 'Product images are hosted by the seller on the web; if an external image is unavailable a neutral placeholder is shown.',
 'Reviewers and graders can run Node.js 22.13+; otherwise the recorded video and the screenshots in this document show the behaviour.'])

# ================================================================= 3. EXTERNAL INTERFACES
D.h('External Interface Requirements', 1)
D.h('User Interfaces', 2)
D.p('The interface is a responsive Bootstrap 5 web UI with a collapsible navigation bar, card grid, tables, forms with visible labels, status badges, flash alerts and a footer. Layout adapts to 360 px phones (hamburger menu, single-column cards) and to desktop (three-column grid, sticky bid panel). Figures below show the implemented screens.')
screenshot('01-catalog-desktop.png', 'Catalog (guest, desktop) - search, filters, auction cards', 6.3)
screenshot('03-auction-detail.png', 'Auction detail with bid panel and bid history (buyer)', 6.3)
screenshot('04-my-bids.png', 'My bids - leading / outbid status (buyer)', 6.3)
screenshot('07-seller-dashboard.png', 'Seller dashboard', 6.3)
screenshot('08-create-auction.png', 'Create auction form (seller)', 5.6)
screenshot('09-admin-dashboard.png', 'Administration dashboard', 5.6)
screenshot('11-catalog-mobile.png', 'Catalog on a 390 px phone', 2.8)
screenshot('13-menu-mobile.png', 'Hamburger menu on a phone', 2.8)
D.table([['ID', 'Interface requirement'], ['UI-01', 'Every page shall contain the navigation bar, a main landmark and a footer with the demo-money notice.'],
 ['UI-02', 'Forms shall show field labels, input types (email, password, number, datetime-local) and inline help for money and time fields.'],
 ['UI-03', 'Status shall be shown with text badges (open, closed, cancelled, pending payment, paid, shipped, completed, expired).'],
 ['UI-04', 'Buttons that change data shall use POST forms with CSRF tokens; links shall be used only for navigation.'],
 ['UI-05', 'Lists with many rows shall scroll horizontally inside their own container on small screens (table-responsive).']], [0.7, 5.8], caption='User interface requirements')
D.h('Hardware Interfaces', 2)
D.p('SOAS has no direct hardware interface. It runs on general purpose computers and is used from keyboards, mice and touch screens through the browser.')
D.h('Software Interfaces', 2)
D.table([['Component', 'Version', 'Interface'], ['Node.js runtime', '>= 22.13 (24 LTS recommended)', 'node:http for the server, node:crypto for scrypt, random tokens and constant-time comparison, node:sqlite for persistence.'],
 ['SQLite', 'bundled with Node', 'SQL through prepared statements; WAL journal; foreign keys ON.'], ['Bootstrap', '5.3.2 (local copy)', 'CSS and bundle JS loaded from /vendor/ (no CDN needed).'],
 ['Web browser', 'Chrome, Edge, Firefox, Safari (current)', 'HTML5, CSS3, ES2020, fetch API for polling.'], ['Git / GitHub', '-', 'Source control, issues linked to Jira keys.'], ['Jira Cloud', '-', 'Epics, stories and sprint board (project key SOAS).']], [1.5, 1.9, 3.1], caption='Software interfaces')
D.h('Communications Interfaces', 2)
D.p('All communication uses HTTP/1.1 (HTTPS in production). Forms are submitted as application/x-www-form-urlencoded; JSON is returned only by the /api and /state endpoints. Cookies: **session** (HttpOnly, SameSite=Lax, 24 h) and a short-lived **flash** cookie for one-time messages.')
routes = [['GET /', 'Catalog with search/filter/sort', 'public'], ['GET /auctions/:id', 'Auction detail', 'public'], ['GET /auctions/:id/state', 'JSON: status, deadline, highest bid, bid count', 'public'],
 ['POST /auctions/:id/bid', 'Place a bid', 'buyer'], ['POST /auctions/:id/watch', 'Toggle watchlist', 'buyer'], ['POST /auctions/:id/report', 'Report listing', 'buyer, seller'],
 ['GET /sellers/:id', 'Seller profile', 'public'], ['GET/POST /register, /login; POST /logout', 'Account access', 'public / signed-in'], ['GET/POST /profile, POST /profile/password', 'Profile and password', 'signed-in'],
 ['GET /seller, /seller/new, /seller/:id/edit; POST ... /cancel', 'Listing management', 'seller'], ['GET /my-bids, /watchlist', 'Buyer lists', 'buyer'],
 ['GET /orders; POST /orders/:id/pay | ship | confirm | review', 'Order workflow', 'buyer / seller'], ['GET /wallet; POST /wallet/topup', 'Wallet', 'buyer, seller'],
 ['GET /notifications; POST /notifications/read, /notifications/:id/read', 'Notifications', 'signed-in'], ['GET /admin, /admin/users, /admin/auctions, /admin/reports, /admin/categories, /admin/audit and their POST actions', 'Administration', 'admin'],
 ['GET /api/auctions, /api/health, /api/notifications/unread', 'JSON endpoints', 'public / signed-in']]
D.table([['Route', 'Purpose', 'Access']] + routes, [3.3, 2.3, 0.9], caption='HTTP interface summary')

# ================================================================= 4. SYSTEM FEATURES
D.h('System Features', 1)
D.p('Each system feature corresponds to a module. For every feature this section gives a description with priority, the stimulus/response sequences and the complete list of functional requirements. In total the specification contains **%d functional requirements**.' % sum(len(v[1]) for v in reqs.FR.values()))
FEAT = {
 'M1': ('High. Account creation and secure access are prerequisites for every other feature.', [('Guest submits the registration form', 'Account created, session opened, catalog shown'), ('User submits e-mail and password', 'Session opened, or generic error / lockout / suspension message'), ('User edits profile or password', 'Changes saved; other sessions revoked after a password change')]),
 'M2': ('High. Without listings there is nothing to bid on.', [('Seller submits the create form', 'Auction stored with status open, or validation message'), ('Seller edits or cancels an auction', 'Allowed fields updated / cancellation accepted or refused by rule')]),
 'M3': ('High. Search and detail pages are the main entry point of all users.', [('Visitor submits search, filter, sort or page', 'Matching cards (9 per page) or an empty-state message'), ('Buyer presses Watch', 'Watchlist toggled'), ('User submits a report', 'Report stored for moderators')]),
 'M4': ('High. Bidding is the core business function.', [('Buyer submits an amount', 'Bid accepted (and deadline extended if needed) or rejected with a rule message'), ('Another buyer bids', 'Previous leader receives an outbid notification')]),
 'M5': ('High. Automatic closing makes auctions trustworthy and independent of seller action.', [('Timer tick / any request', 'Expired auctions closed, winners selected, orders created, unpaid orders expired')]),
 'M6': ('Medium. Keeps users informed without e-mail.', [('Domain event published', 'Notification rows created'), ('User opens Notifications', 'List shown, badge refreshed'), ('User presses Read', 'Notification marked read')]),
 'M7': ('High. Completes the transaction after the auction.', [('Buyer tops up and pays', 'Balances change, order paid'), ('Seller ships', 'Order shipped, buyer notified'), ('Buyer confirms', 'Order completed')]),
 'M8': ('Medium. Builds trust between strangers.', [('Buyer submits a rating', 'Review stored, seller rating updated')]),
 'M9': ('High for safety, medium for statistics.', [('Admin opens dashboard', 'Statistics shown'), ('Admin suspends a user', 'User status changed, sessions revoked'), ('Admin resolves a report', 'Listing removed or report dismissed; parties notified'), ('Admin opens audit', 'Latest 200 entries shown')]),
 'M0': ('High. Cross-cutting behaviour of all pages.', [('Any request', 'Security headers, CSRF and origin checks, escaped output, consistent errors')]),
}
n = 0
for m in ['M1', 'M2', 'M3', 'M4', 'M5', 'M6', 'M7', 'M8', 'M9', 'M0']:
    n += 1; name, frs = reqs.FR[m]
    D.h(f'{name}', 2)
    D.h('Description and Priority', 3); D.p(f'**Module {m}.** Priority: ' + FEAT[m][0] + ' Use cases: ' + (', '.join(i for i in UC if UC[i][1] == m) or 'cross-cutting') + '.')
    D.h('Stimulus/Response Sequences', 3)
    D.table([['Stimulus', 'Response']] + [list(x) for x in FEAT[m][1]], [3.0, 3.5])
    D.h('Functional Requirements', 3)
    D.table([['ID', 'Requirement', 'Pri.', 'Use case', 'Test']] + [[a, b, c, d_, e] for a, b, c, d_, e in frs], [0.8, 3.9, 0.4, 0.8, 0.6], size=8.5, caption=f'Functional requirements - {name}')

# ================================================================= 5. NFR
D.h('Other Nonfunctional Requirements', 1)
order = ['Performance Requirements', 'Safety Requirements', 'Security Requirements', 'Software Quality Attributes']
D.h('Performance Requirements', 2)
nf = {c[0]: c for c in reqs.NFR}
def nfr_table(title, key):
    D.table([['ID', 'Requirement', 'Verified by']] + [[a, b, c] for a, b, c in nf[key][2]], [0.9, 4.9, 0.7], size=8.5, caption=title)
nfr_table('Performance requirements', 'Performance Requirements')
D.h('Safety Requirements', 2); nfr_table('Safety requirements', 'Safety Requirements')
D.h('Security Requirements', 2); nfr_table('Security requirements', 'Security Requirements')
D.h('Software Quality Attributes', 2)
for key in ['Reliability and Availability', 'Usability and Accessibility', 'Compatibility and Portability', 'Maintainability and Quality', 'Data Integrity and Scalability']:
    D.p(f'**{key}**', keep=True); nfr_table(key, key)
D.h('Business Rules', 2)
D.table([['ID', 'Business rule']] + [list(b) for b in reqs.BR], [0.8, 5.7], caption='Business rules')

# ================================================================= 6. OTHER REQUIREMENTS
D.h('Other Requirements', 1)
D.table([['ID', 'Requirement', 'Verified by'],
 ['OR-DB-01', 'The database schema shall be created automatically on first start (CREATE TABLE IF NOT EXISTS) and shall be seeded with 8 default categories and one administrator.', 'TC-44'],
 ['OR-DB-02', 'The default administrator is admin@soas.local; the password shall be set through SOAS_ADMIN_PASSWORD or changed after the first sign-in.', 'TC-36'],
 ['OR-LEG-01', 'Legal: the product is a course project; it shall display that amounts are demonstration money.', 'TC-40'],
 ['OR-I18N-01', 'Language: the interface is English only; the code isolates text in view modules so that translation can be added later.', '-'],
 ['OR-DEP-01', 'Deployment: the project shall run from a cloned repository with `npm start`; configuration only through environment variables (PORT, SOAS_DB, SOAS_HTTPS, SOAS_ADMIN_PASSWORD).', 'TC-44'],
 ['OR-REUSE-01', 'Reuse: bid rules, services and repositories shall be independently testable without the HTTP layer.', 'TC-46']], [0.9, 4.9, 0.7], caption='Other requirements')

# ================================================================= APPENDIX A
D.set_orient('portrait')
D.h('Appendix A: Glossary', 1, numbered=False)
D.table([['Term', 'Definition'],
 ['Auction', 'A timed sale of one item with an opening amount, optional reserve, increment and deadline.'], ['Bid', 'An offer of money for an auction; stored as integer cents and unique per auction and amount.'],
 ['Reserve price', 'Hidden minimum price. If the highest bid is below it, the auction ends without a winner.'], ['Minimum increment', 'Smallest allowed difference between the highest bid and the next bid.'],
 ['Anti-sniping', 'Rule that extends the deadline by 2 minutes when a bid arrives in the final 2 minutes.'], ['Winner', 'Buyer holding the highest valid bid when the auction closes and the reserve is met.'],
 ['Order', 'Record created for a winner that moves through pending payment, paid, shipped, completed (or expired).'], ['Wallet', 'Demonstration balance of a user used to pay orders; no real money is involved.'],
 ['Platform fee', '5 % of the order amount kept by the platform when an order is paid.'], ['Session', 'Server-side record that identifies a signed-in browser through an HttpOnly cookie.'],
 ['CSRF', 'Cross-site request forgery; attack in which another site makes the browser submit a request. Mitigated by per-session tokens and origin checks.'], ['CSP', 'Content-Security-Policy header that restricts the sources of scripts, styles and images.'],
 ['scrypt', 'Memory-hard password hashing function used with a random salt.'], ['MVC', 'Model-View-Controller architectural pattern.'], ['Repository', 'Design pattern that hides SQL behind model objects (src/models).'],
 ['Observer', 'Design pattern in which publishers emit events and subscribers (notifications, audit) react (src/core/events.js).'], ['Strategy', 'Design pattern in which interchangeable rules implement one interface (src/services/bidRules.js).'],
 ['SSD', 'System sequence diagram: interaction between an actor and the system treated as a black box.'], ['WAL', 'Write-ahead logging mode of SQLite for durability and concurrent readers.'], ['UTC', 'Coordinated Universal Time, used for all deadlines.']], [1.5, 5.0], caption='Glossary')

# ================================================================= APPENDIX B
D.h('Appendix B: Analysis Models', 1, numbered=False)
D.p('All diagrams were drawn in diagrams.net (draw.io) - the file docs/drawio/SOAS-ALL-diagrams.drawio contains one editable page per figure and the same figures are exported as PNG in docs/diagrams. The captions below carry the page names.')
D.h('B.1 Use case diagrams', 2, numbered=False)
D.p('Figure sequence: complete system diagram with all 42 use cases and nine modules, then one detailed diagram per module group. Actors: Guest, Buyer, Seller, Admin, Registered User (generalisation of Buyer, Seller and Admin) and the Scheduler system actor. «include» and «extend» relations are drawn between use cases.')
for nm, cap in [('UCD-00_Complete_system', 'UCD-00 Complete use case diagram (42 use cases, 9 modules)'), ('UCD-01_Account_and_profile', 'UCD-01 Account and profile (M1)'), ('UCD-02_Catalog_and_watchlist', 'UCD-02 Catalog and watchlist (M3)'),
                ('UCD-03_Seller_listing_management', 'UCD-03 Seller listing management (M2)'), ('UCD-04_Bidding_and_auction_closing', 'UCD-04 Bidding, auction closing and notifications (M4, M5, M6)'),
                ('UCD-05_Orders_wallet_and_reviews', 'UCD-05 Orders, wallet and reviews (M7, M8)'), ('UCD-06_Administration', 'UCD-06 Administration (M9)')]:
    D.figure(f'{DIAG}/{nm}.png', cap, max_h=5.6)

# --- B.2 use case descriptions
D.set_orient('portrait')
D.h('B.2 Detailed use case descriptions', 2, numbered=False)
D.p('Each of the 42 use cases is described with actors, trigger conditions, flows and exceptions. Related requirements are derived automatically from the functional requirement tables in Section 4.')
def fr_for(uc):
    out = []
    for m, (_, lst) in reqs.FR.items():
        for fid, txt, pri, ucs, tcs in lst:
            toks = [t.strip() for t in ucs.replace(' to ', '..').split(',')]
            hit = False
            for t in toks:
                if t == 'all': continue
                if '..' in t:
                    a, b = t.split('..'); lo, hi = int(a[3:]), int(b.replace('UC-', ''))
                    if lo <= int(uc[3:]) <= hi: hit = True
                elif t == uc: hit = True
            if hit: out.append(fid)
    return out
rel_text = lambda uc: '; '.join([f'{a} «{k}» {b}' for a, b, k in REL if uc in (a, b)]) or '-'
for uc, (name, mod, actors) in UC.items():
    desc, pre, post, main, alt, exc = ucdesc.D[uc]
    D.table([[f'{uc}: {name}', ''],
             ['Module / priority', f'{mod} {MODULES[mod]} / ' + ('High' if mod in ('M1', 'M2', 'M4', 'M5', 'M7') else 'Medium')],
             ['Actors', ', '.join(actors)], ['Description', desc], ['Preconditions', pre], ['Postconditions', post],
             ['Main flow', '\n'.join(f'{i}. {s}' for i, s in enumerate(main, 1))],
             ['Alternative flows', '\n'.join(alt) or '-'], ['Exceptions', '\n'.join(exc) or '-'],
             ['Include / extend', rel_text(uc)], ['Related requirements', ', '.join(fr_for(uc)) or '-']],
            [1.4, 5.1], header=True, size=8.5, first_col_bold=True)
    D.tab += 0

# --- B.3 Activity diagrams
D.h('B.3 Activity diagrams', 2, numbered=False)
D.p('Ten activity diagrams model the main workflows with swim lanes, decisions, loops and error branches.')
acts = [('AD-01_Register_account', 'AD-01 Register account'), ('AD-02_Sign_in', 'AD-02 Sign in with lockout'), ('AD-03_Create_auction', 'AD-03 Create (publish) auction'), ('AD-04_Place_bid', 'AD-04 Place a bid (rules and anti-sniping)'),
        ('AD-05_Search_and_filter', 'AD-05 Search, filter and sort'), ('AD-06_Close_auction', 'AD-06 Automatic closing and winner selection'), ('AD-07_Pay_and_fulfil_order', 'AD-07 Pay, ship, confirm and review'),
        ('AD-08_Report_and_moderate', 'AD-08 Report and moderate a listing'), ('AD-09_Edit_or_cancel_auction', 'AD-09 Edit or cancel an auction'), ('AD-10_Admin_user_management', 'AD-10 Administrator tasks')]
for nm, cap in acts: D.figure(f'{DIAG}/{nm}.png', cap, max_h=8.3)

# --- B.4 SSD, B.5 sequence
D.h('B.4 System sequence diagrams (SSD)', 2, numbered=False)
for nm, cap in [('SSD-01_Place_a_bid', 'SSD-01 Place a bid'), ('SSD-02_Publish_a_listing', 'SSD-02 Publish and edit an auction'), ('SSD-03_Register_and_sign_in', 'SSD-03 Register and sign in'),
                ('SSD-04_Pay_for_won_auction', 'SSD-04 Top up, pay, ship, confirm and review'), ('SSD-05_Moderate_a_report', 'SSD-05 Report and moderate a listing')]:
    D.figure(f'{DIAG}/{nm}.png', cap, max_h=8.0)
D.h('B.5 Sequence diagrams (internal interactions)', 2, numbered=False)
D.p('The internal diagrams show browser, controller, service, model and event-bus objects. They document the Observer pattern (EventBus to NotificationService) and the Strategy pattern (BidRules).')
for nm, cap in [('SD-01_Register_and_sign_in', 'SD-01 Register and sign in'), ('SD-02_Create_auction', 'SD-02 Create auction'), ('SD-03_Place_bid', 'SD-03 Place bid with Observer notifications'),
                ('SD-04_Close_auction', 'SD-04 Automatic closing'), ('SD-05_Pay_order', 'SD-05 Pay a won auction'), ('SD-06_Report_and_remove_listing', 'SD-06 Report and moderate a listing')]:
    D.figure(f'{DIAG}/{nm}.png', cap, max_h=8.2)

# --- B.6 Database
D.set_orient('portrait')
D.h('B.6 Database specification', 2, numbered=False)
D.p('The database is SQLite (embedded, WAL mode, foreign keys enabled). It contains 12 tables. Money columns hold integer cents; time columns hold UTC milliseconds. Figure below is the updated entity relationship diagram.')
D.figure(f'{DIAG}/ERD-01_Database.png', 'ERD-01 Entity relationship diagram (12 tables)', 'landscape', max_h=5.8)
D.set_orient('portrait')
schema = json.load(open(f'{ROOT}/docs/srs_src/dbschema.json'))
D.p('**Data dictionary.** PK = primary key, FK = foreign key, NN = not null.', keep=True)
for t, info in schema.items():
    fk = {f['from']: f"{f['table']}({f['to']})" for f in info['fks']}
    rows = [['Column', 'Type', 'Key / constraint', 'Default']]
    for c in info['cols']:
        key = []
        if c['pk']: key.append('PK')
        if c['name'] in fk: key.append('FK -> ' + fk[c['name']])
        if c['notnull'] and not c['pk']: key.append('NN')
        rows.append([c['name'], c['type'] or '-', ', '.join(key) or '-', str(c['dflt_value']) if c['dflt_value'] is not None else '-'])
    D.table(rows, [1.6, 1.0, 2.9, 1.0], size=8.5, caption=f'Table {t}')
D.table([['Constraint / index', 'Purpose'], ['UNIQUE(bids.auction_id, bids.amount)', 'Makes two identical bids impossible even under concurrency.'], ['UNIQUE(orders.auction_id)', 'One order per auction (idempotent closing).'],
 ['UNIQUE(reviews.order_id)', 'One review per order.'], ['UNIQUE(reports.reporter_id, auction_id)', 'One report per user and listing.'], ['CHECK(users.balance >= 0)', 'Wallet can never be negative.'],
 ['CHECK(auctions.reserve >= opening)', 'Reserve price is never below the opening amount.'], ['CHECK(reviews.rating BETWEEN 1 AND 5)', 'Valid star rating.'],
 ['INDEX bids(auction_id, amount DESC)', 'Fast highest-bid lookup.'], ['INDEX auctions(status, ends)', 'Fast scheduler query for expired auctions.'], ['INDEX notifications(user_id, is_read, id)', 'Fast unread counter and list.']], [2.7, 3.8], caption='Integrity constraints and indexes')

# --- B.7 class diagrams
D.h('B.7 Class diagrams (updated)', 2, numbered=False)
D.figure(f'{DIAG}/CD-01_Domain_classes.png', 'CD-01 Domain class diagram', 'landscape', max_h=5.8)
D.figure(f'{DIAG}/CD-02_Design_classes.png', 'CD-02 Updated design class diagram with operations, Strategy (BidRule) and Observer (EventBus)', 'landscape', max_h=5.8)

# --- B.8 architecture
D.h('B.8 System architecture and MVC implementation diagram', 2, numbered=False)
D.p('**Architectural patterns applied:** (1) **Layered three-tier architecture** - browser, application, data; (2) **Model-View-Controller** inside the application tier - controllers (src/controllers) handle HTTP, views (src/views) render HTML, models (src/models) access the database; a **service layer** (src/services) holds the business rules between controllers and models; (3) **Front controller** (Router); (4) **Repository** (models); (5) **Observer** (EventBus); (6) **Strategy** (bid rules); (7) **Factory / dependency injection** (container.js).')
D.figure(f'{DIAG}/ARCH-01_System_architecture.png', 'ARCH-01 System architecture', 'portrait', max_h=7.8)
D.figure(f'{DIAG}/CD-03_MVC_implementation.png', 'CD-03 Implementation class diagram with the MVC pattern', 'landscape', max_h=5.8)
D.figure(f'{DIAG}/DEP-01_Deployment.png', 'DEP-01 Deployment diagram', 'landscape', max_h=4.5)

# --- B.9 additional UML
D.h('B.9 Additional UML diagrams (object, communication, state machine)', 2, numbered=False)
D.figure(f'{DIAG}/OBJ-01_Object_diagram.png', 'OBJ-01 Object diagram - snapshot of the "Vintage Film Camera" auction', 'landscape', max_h=4.8)
D.figure(f'{DIAG}/COM-01_Communication.png', 'COM-01 Communication diagram - place a bid', 'landscape', max_h=4.8)
for nm, cap in [('ST-01_Auction_states', 'ST-01 Auction lifecycle'), ('ST-02_Order_states', 'ST-02 Order lifecycle'), ('ST-03_Account_states', 'ST-03 User account states')]:
    D.figure(f'{DIAG}/{nm}.png', cap, 'landscape', max_h=4.6)

# ================================================================= APPENDIX C
D.set_orient('portrait')
D.h('Appendix C: To Be Determined List', 1, numbered=False)
D.table([['#', 'Open item', 'Owner', 'Needed by'],
 ['1', 'Enter the final GitHub repository URL in section 1.5 and in the README.', 'Team lead', 'Before submission'],
 ['2', 'Enter the Jira project URL (key SOAS) and attach the board screenshot after importing docs/jira/SOAS-jira-import.csv.', 'Scrum master', 'Before submission'],
 ['3', 'Confirm the student IDs of members 4-6 on the cover page (IDs were abbreviated in the request and completed with the common prefix 692400).', 'All', 'Before printing'],
 ['4', 'Record the manual test-execution video (docs/testing/VIDEO-SCRIPT.md) and add the link in Appendix D.', 'Testers', 'Before discussion'],
 ['5', 'Future: e-mail/SMS notifications, real payment gateway, image upload, proxy (automatic) bidding, multi-language UI, REST API tokens.', 'Backlog', 'Phase 3 / future']], [0.4, 4.2, 1.1, 0.9], caption='To-be-determined and future items')

# ================================================================= APPENDIX D
D.h('Appendix D: Implementation and Testing Evidence', 1, numbered=False)
D.h('D.1 Implemented modules (worked and tested)', 2, numbered=False)
import subprocess
def loc(path):
    n = 0
    for f in glob.glob(f'{ROOT}/{path}', recursive=True):
        n += sum(1 for _ in open(f, encoding='utf-8'))
    return n
mods = [['M1', 'Account & Profile', 'services/account.js, models/users.js, controllers/auth.js', 'TC-01..07, TC-42'], ['M2', 'Seller Listings', 'services/listing.js, controllers/seller.js, views/pages.js', 'TC-08..11'],
 ['M3', 'Catalog & Watchlist', 'services/catalog.js, models/auctions.js, controllers/catalog.js', 'TC-12..16'], ['M4', 'Bidding', 'services/bidding.js, services/bidRules.js', 'TC-17..22, TC-29'],
 ['M5', 'Auction Closing', 'services/closing.js (scheduler in server.js)', 'TC-23..25, TC-34'], ['M6', 'Notifications', 'services/notifications.js, core/events.js', 'TC-26..28'],
 ['M7', 'Orders & Wallet', 'services/orders.js, models/orders.js', 'TC-31..33'], ['M8', 'Reviews', 'services/orders.js (review), views/pages.js', 'TC-30'],
 ['M9', 'Administration', 'services/admin.js, models/admin.js, controllers/admin.js', 'TC-35..39']]
D.table([['Module', 'Name', 'Main files (src/)', 'Tests']] + mods, [0.6, 1.5, 3.3, 1.1], caption='Implemented modules - all nine are worked and tested')
D.p(f'**Code size:** server and core {loc("server.js") + loc("src/core/*.js") + loc("src/container.js")} lines, controllers {loc("src/controllers/*.js")}, services {loc("src/services/*.js")}, models {loc("src/models/*.js")}, views {loc("src/views/*.js")}, browser scripts {loc("public/*.js")}, tests {loc("tests/*.js")} lines (JavaScript).')
D.h('D.2 How to run', 2, numbered=False)
D.bullets(['`npm start` starts the server at http://127.0.0.1:3000 (Node.js 22.13+; no `npm install` needed).', '`node scripts/seed.js` loads demonstration data (accounts: seller@soas.demo, omar@soas.demo, buyer@soas.demo, mona@soas.demo, kareem@soas.demo - password Passw0rd!long; admin@soas.local - Admin@12345!).', '`npm test` runs the 53 automated tests.'])
D.h('D.3 Automated test results', 2, numbered=False)
summary = open(f'{ROOT}/docs/srs_src/testsummary.txt').read().replace('# ', '').replace('\n', '; ')
D.p(f'Result of `npm test` on the delivered code: **{summary}** (4 test files: accounts, listing-catalog, bidding-closing, orders-admin). Tests start a real HTTP server on a random port with an in-memory database and use a cookie-aware client, so they exercise routing, CSRF, sessions, services, SQL and views together.')
D.h('D.4 Test cases table', 2, numbered=False)
D.p('The table lists 46 test cases. **Automated** = executed by `npm test`. **Manual result** is to be filled during the recorded manual execution (Pass / Fail, date, tester).')
D.set_orient('landscape')
rows = [['ID', 'Title / module', 'Preconditions', 'Steps', 'Expected result', 'Requirements', 'Automated', 'Manual result']]
for t in tc.T: rows.append([t[0], f'{t[1]}\n({t[2]})', t[3], t[4], t[5], t[6], 'Pass (' + t[7] + ')' if t[7] not in ('manual',) else 'n/a (manual)', '[ ] Pass  [ ] Fail\nDate:\nTester:'])
D.table(rows, [0.5, 1.1, 0.9, 2.5, 1.7, 0.9, 0.7, 0.9], size=7.5, caption='Test cases')
D.set_orient('portrait')
D.h('D.5 Manual execution and video', 2, numbered=False)
D.p('The recording script in docs/testing/VIDEO-SCRIPT.md lists the exact order of the manual execution (about 12 minutes). An automatically recorded walkthrough of the main flows is delivered as docs/video/SOAS-demo-walkthrough.webm for reference; the team should record its own screen video while executing the manual column above.')
D.h('D.6 Design patterns applied (bonus)', 2, numbered=False)
D.table([['Pattern', 'Where', 'Problem solved', 'Benefit'],
 ['Observer', 'src/core/events.js (EventBus); subscribers in services/notifications.js', 'Business services should not know how users are notified or audited.', 'Add new reactions (e-mail, SMS) without touching bidding or closing code.'],
 ['Strategy', 'src/services/bidRules.js', 'Bid validation has several independent, changing rules.', 'Each rule is a small interchangeable function; new rules are one line.'],
 ['Repository', 'src/models/*.js', 'SQL scattered in services makes testing and database change hard.', 'Services use named operations; SQLite can be replaced.'],
 ['Factory / Dependency Injection', 'src/container.js (buildContainer), server.js (createApp)', 'Tests need isolated instances with in-memory databases.', 'Whole application is created with one call; no globals.'],
 ['Front Controller', 'src/core/router.js + server.js', 'One entry point for security checks.', 'CSRF, headers, rate limit and error handling in one place.'],
 ['MVC + Service layer', 'controllers / views / models / services', 'Separation of concerns.', 'Controllers contain no SQL; views contain no rules.']], [1.1, 1.9, 1.9, 1.6], caption='Design patterns')
D.h('D.7 Discussion notes for the project defence', 2, numbered=False)
D.bullets(['**Why SQLite and Node built-ins?** Zero installation friction and deterministic tests; the Repository layer keeps a path to PostgreSQL.',
 '**How is double-winning prevented?** A UNIQUE(auction_id, amount) constraint plus an IMMEDIATE transaction around read-validate-insert; test TC-21 fires two equal bids in parallel.',
 '**How are money errors avoided?** Integer cents everywhere, CHECK(balance >= 0) and one transaction for debit, credit, fee and ledger rows.',
 '**How does closing work without a cron service?** A 1-second timer plus a cheap check on every request; closing is idempotent (unique order per auction).',
 '**What happens when the server was off at the deadline?** The first request or tick after restart closes all overdue auctions.',
 '**Which security attacks are covered?** Brute force (lockout, rate limit), session fixation (token rotation), CSRF (token + Origin), XSS (escaping + CSP), SQL injection (prepared statements), privilege escalation (server-side role/ownership checks), enumeration (generic errors).',
 '**What would the team do next?** E-mail notifications, proxy bidding, image upload, payment gateway, PostgreSQL and a separate scheduler worker.'])

# ================================================================= APPENDIX E
D.h('Appendix E: Traceability Matrix and Jira Backlog', 1, numbered=False)
D.p('The Jira backlog is generated from the same data as this SRS: **9 epics** (one per module), **42 stories** (one per use case, with its functional requirements in the description) and **19 tasks** (diagrams, documentation, testing, poster, GitHub, deployment). Importing docs/jira/SOAS-jira-import.csv into an empty Jira project with key SOAS yields the keys shown below (epics SOAS-1 to SOAS-9, stories SOAS-10 to SOAS-51, tasks SOAS-52 to SOAS-70).')
D.set_orient('landscape')
rows = [['Use case', 'Jira story', 'Functional requirements', 'Test cases']]
for i, uc in enumerate(UC):
    frs = fr_for(uc); tcs = sorted({t for m in reqs.FR.values() for f in m[1] if f[0] in frs for t in [f[4]]})
    rows.append([f'{uc} {UC[uc][0]}', f'SOAS-{10 + i}', ', '.join(frs) or '-', ', '.join(tcs) or '-'])
D.table(rows, [2.4, 0.8, 4.6, 1.4], size=8, caption='Use case to requirement to test to Jira traceability')
rows = [['Epic', 'Jira key', 'Functional requirements']] + [[f'{m}: {MODULES[m]}', f'SOAS-{k}', f'{len(reqs.FR[m][1])} (' + reqs.FR[m][1][0][0] + ' ... ' + reqs.FR[m][1][-1][0] + ')'] for k, m in enumerate(['M1', 'M2', 'M3', 'M4', 'M5', 'M6', 'M7', 'M8', 'M9'], 1)]
D.table(rows, [3.0, 1.0, 5.2], size=8.5, caption='Epics')

cp = doc.core_properties; cp.title = 'Software Requirements Specification - Secure Online Auction System (SOAS) v2.0'; cp.author = 'SOAS team - CSC3201'; cp.last_modified_by = 'SOAS team'; cp.subject = 'CSC3201 Software Engineering - Phase 2'; cp.comments = ''
out = f'{ROOT}/docs/srs/SOAS_SRS_v2.0.docx'
os.makedirs(os.path.dirname(out), exist_ok=True)
doc.save(out); print('saved', out)
