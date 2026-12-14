# SOAS Phase 2 - what is in the zip and what YOU must do

## 1. What changed in this version
* **System:** same 9 modules, plus **photo upload** for listings (signature-checked, 2 MB) and product photos on every card/detail page; 56 automated tests (all pass).
* **Requirements reduced and consolidated:** 54 functional, 22 non-functional, 10 business rules, **19 use cases**, 32 test cases - every one traceable (FR -> use case -> test -> Jira).
* **SRS:** `docs/srs/SOAS_SRS_v2.0.docx` (+ `.pdf`), built on your template file, **42 pages** (cover + contents + 40 pages of content).
* **Diagrams exactly as your instructor asked (40, all in draw.io):**
  1. **Use case diagram** - one diagram for the whole system (UCD-00).
  2. **Activity diagram per use case** - AD-01..AD-12 (related use cases that form one workflow share a diagram).
  3. **Sequence diagram per use case** - SD-01..SD-17 (UC-09/UC-10 are inside SD-08 as the included rule check and the optional anti-sniping extension) + 3 SSD, using alt / opt / loop fragments.
  4. **Class diagram of the whole structure** - split by module: CD-01 users, CD-02 auction domain, CD-03 MVC implementation classes (+ ERD, architecture, object and communication diagrams for the rubric bonus).
  Consistency rules I applied: object names in the sequence diagrams = classes of CD-03; entities of CD-01/02 = tables of the ERD; UC numbers are identical in the use case diagram, the activity titles, the sequence titles, the use case table, the FR tables, the Jira stories and the tests.

## 2. Folder map (inside the zip, folder SOAS/)
| Path | What |
|---|---|
| `server.js`, `src/`, `public/`, `tests/`, `scripts/`, `package.json` | the system (front end + back end) |
| `docs/srs/` | SRS docx + pdf |
| `docs/drawio/SOAS-ALL-diagrams.drawio` | **all 40 diagrams, one tab each** (also split per type) |
| `docs/diagrams/` | PNG + SVG export of every diagram |
| `docs/jira/SOAS-jira-import.csv` | 9 epics, 19 stories, 12 tasks |
| `docs/testing/VIDEO-SCRIPT.md`, `docs/video/` | script for your manual test video, plus an automated reference video |
| `docs/submission/` | evaluation sheet with your names/IDs filled |
| `poster/` | A1 poster (PDF, PNG preview, editable HTML) |

## 3. What YOU must do
1. **Run it once:** Node.js 22.13+, then `npm start` (and `npm run seed` for demo data, `npm test`). Check on the lab machine.
2. **Jira:** create a Scrum project with key **SOAS**, import the CSV (External System Import > CSV; map Issue Id, Parent Id, Issue Type, Summary, Description, Priority, Labels). In an empty project the keys become SOAS-1..40 (epics 1-9, stories 10-28 in UC order, tasks 29-40) - the same keys printed in the SRS. Take a board screenshot.
3. **GitHub (bonus):** create the repo, push, one branch per Jira issue, commit messages starting with the key (`SOAS-17 validate bid increment`), pull requests reviewed by teammates, every member commits.
4. **Manual test video:** follow `docs/testing/VIDEO-SCRIPT.md`; mark the "Manual result" column (SRS Appendix D.2). The included video is auto-generated, not your manual execution.
5. **Open the SRS in Word** and click *Yes* on "update fields" so the table of contents and page numbers refresh; fill the real date of the Phase 1 row in the revision table.
6. **Open the .drawio file** in diagrams.net and look through the tabs once (I could not open draw.io itself here; I validated the XML and rendered the PNGs from the same data).
7. **Verify student IDs of members 4-6** (I completed 584 / 665 / 601 with the prefix 692400) and the group number (blank on the evaluation sheet).
8. **Poster:** replace `github.com/<team>/soas` in `poster/poster.html`, open it in Chrome > Print > A1, margins none, background graphics on (or use the PDF as is) and print.
9. **Photos:** to show genuinely real photographs, upload them in "Create auction" (JPEG/PNG/WebP) or overwrite the files in `public/img/products/`.

## 4. Bonus checklist
| Bonus | Status |
|---|---|
| >= 2 design patterns | Done: Observer, Strategy, Repository, Factory/DI, Front controller (SRS D.3) |
| Documentation + object & communication diagrams | Done (OBJ-01, COM-01, SRS) |
| GitHub usage | **You** (step 3) |
| Responsive design | Done (Bootstrap 5, tested 360-1280 px) |
| Poster printed | Poster done, **you print it** |

## 5. Honest limits
* The product pictures are **studio-style renders I generated** (I have no internet here, so I could not download photographs). The upload feature lets you use real photos immediately.
* Tested in Chromium only (not Firefox/Safari/Windows/macOS). The PDF of the SRS was made with LibreOffice; Word may paginate slightly differently.
* Jira and GitHub could not be accessed from here, so those are prepared (CSV, guides) but not performed.
