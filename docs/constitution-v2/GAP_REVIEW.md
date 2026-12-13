# Constitution v2: gap review

Review of the 2026-10-28 draft (`docs/constitution/CONSTITUTION_BN.md` and `CONSTITUTION_EN.md`) before writing v2.
Article numbers below refer to the old draft unless marked "v2".

Status key: **Fix** = must change, **Add** = missing, **Check** = depends on research or a committee decision.

## A. Internal problems in the old draft

| # | Where | Problem | v2 action |
|---|---|---|---|
| A1 | Art. 10.1(b), 2.1(f), 10.2, Sch. 2.1(e) | Lets anyone who studied one year join. Site and terms since v1.17.6 (2026-12-12) say membership is only for those who passed SSC from the school. | **Fix**: SSC-from-this-school only. Non-SSC former students can be "well-wishers", no vote. |
| A2 | Art. 16.3 vs Sch. 5.6(a) | Expulsion vote: "two-thirds of total members" in the article, "two-thirds of present and voting" in the schedule. | **Fix**: one rule (two-thirds of total EC members, the stricter one). |
| A3 | Art. 17.1 vs Sch. 5.8 | Readmission: same mismatch. | **Fix**: align. |
| A4 | Art. 19.5 | Says Schedule 3 sets how the "max 2 per SSC batch" limit is enforced. Schedule 3 has no such rule. | **Add** counting rule in Schedule 3. |
| A5 | Art. 21.2 | Says Schedule 3 sets how batch representatives are elected and their term. Schedule 3 has no such rule. | **Add** batch representative section to Schedule 3. |
| A6 | Art. A-2.1, 6.1 | Registered office address and logo description blank. | **Check**: committee to give address; describe the logo used on the site. |
| A7 | Art. 11.1(b) | "Registered Member" (no fee) can join activities. Fine, but the site's membership = paid registration verified by committee. | Keep; reword to match site flow (fee + optional donation). |

## B. Programmes the association runs but the objects omit

| # | Activity (where it shows) | v2 action |
|---|---|---|
| B1 | Blood donor service (blood.exsabujian.org, live 2026-12-09) | **Add** object + duty to a secretary. |
| B2 | Honour board, honouring teachers and achievers (/honor-board, site aims) | **Add** object. |
| B3 | Golden Jubilee of the school (founded 1976 → 2026, /jubilee) | **Add** jubilee/reunion organising committee clause with separate accounts. |
| B4 | Jobs board and mentoring (site Jobs, Mentor features) | **Add** to careers object. |
| B5 | Founding-day celebrations (site aims) | **Add**. |
| B6 | Welfare fund for members and their families (site aims) | Covered by Welfare Fund; widen wording to families. |
| B7 | Magazine submissions (/magazine) | Covered by publications object; name the magazine/souvenir. |

`lib/association-aims.ts` says its list is a placeholder "until the committee confirms the list from the constitution" → after v2 is adopted, align the site aims with v2 Art. A-3.

## C. Legal and best-practice points to settle by research

Research: `reports/Alumni constitution Bangladesh law update.md` (85-item change list). All applied in v2.

| # | Question | Finding | v2 articles |
|---|---|---|---|
| C1 | Registration route | RJSC still best; Social Services lets the government approve each committee. RJSC's eBRS portal (since 12 Nov 2026) checks every signer's NID, e-TIN, tax return and OTP consent. | 1.5, A-4.2, A-5.2 |
| C2 | Personal data | The 2025 Ordinance became the Personal Data Protection Act 2026; duties apply now. Consent records, rights within 30 days, breach notice, under-18 guardian consent, health data (blood donors). | 2.1(z)(aa), 11.3, 13, Sch. 2.1 |
| C3 | Tax | Taxed as an association of persons; get an e-TIN and file returns; tax year is July–June; 15% VAT on sponsorship. | 2.1(t), 8.1(h), 20.5(g), 28.1, 40.3, 45.4(e) |
| C4 | Foreign donations | FDRA as amended by Act 54 of 2026 still counts expatriate gifts as foreign donations. Fees are not gifts. Mistaken money is frozen, not simply returned. | 2.1(bb), 46 |
| C5 | AML | BFIU Circular 33 (30 Sep 2026) covers registered societies: AML policy, compliance officer, Tk 1 lakh via bank, sanctions checks, CA-firm audit, 6-year records. | 20.17, 41.7, 45.6, 47.1, 48.5, 48.6, Sch. 4 |
| C6 | Online voting and meetings | No law covers private-body e-voting, so the constitution must authorise it. Added audit log, receipt codes, duplicate-phone checks, log deletion. Statutory votes stay in person or by proxy until advised. | 30.5, 31.1, Sch. 3.6 |
| C7 | Government school | Managing committees apply to non-government schools only. Headmaster invited, not automatic, patron. No standing right to premises. | 4.3, 22.1, 49 |
| C8 | Representation | Women's seats (6 of 25), 2 youth seats, overseas chapters and coordinators, jubilee committees, harassment committee, whistleblowing, saving clause. | 5.4, 19.2A, 23.4, 23A, 51.7, 51.8, 55.3 |
