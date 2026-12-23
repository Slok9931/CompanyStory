# Company Story: project plan

**Page name:** Company Story
**Browser title:** Tarangini Packaging Private Limited | Company Story
**Tagline:** A company's official filings, told as a story you can read in a minute.

The page turns one made-up company's filings ([filings.json](filings.json)) into a clear story for business owners, CAs and lawyers. It shows what happened each year, how revenue and profit changed, and which problems the data contains.

## 1. The story

Tarangini Packaging grew from ₹18.4 lakh in revenue and a loss in its first year to ₹11.25 crore in revenue and ₹1.02 crore in profit in FY 2024-25. On the way it raised ₹45 lakh, made a loss in 2019-20, changed a director and took a ₹1.2 crore loan.

| Financial year | Revenue (₹ lakh) | Profit (₹ lakh) | Note |
|---|---:|---:|---|
| 2016-17 | 18.4 | -3.1 | |
| 2017-18 | 96.4 | 4.1 | |
| 2018-19 | 214.7 | 18.2 | |
| 2019-20 | 198.3 | -22.6 | |
| 2020-21 | Not in file | Not in file | Gap |
| 2021-22 | 412.9 | 29.8 | Revised filing used |
| 2022-23 | 638.0 | 54.0 | |
| 2023-24 | 891.0 | 77.0 | Unit corrected by us |
| 2024-25 | 1,124.6 | 102.3 | |

## 2. Problems in the data

The original filings are never changed. Every correction is labelled on the page, next to the value as filed.

| Problem | Filing | How the page handles it |
|---|---|---|
| The 2023-24 unit looks wrong: ₹8.91 lakh falls between ₹638 lakh and ₹1,124.6 lakh | S1239 | Read it as crore, mark it as our correction and show the filed value |
| The 2020-21 accounts are missing | None | Leave a visible gap, with no estimate and no joining line |
| The loan is repaid (June 2019) before it is registered (January 2020) | S1102, S1190 | Show the loan as repaid, date uncertain. The date is probably a typo. One clue is the filing number, which falls between December 2022 and October 2023 filings. It is only a clue, as numbers do not always follow dates: S1129 is dated 12 January 2021, but S1130 is dated 2 December 2020. We do not invent a replacement |
| The 2021-22 accounts were filed twice | S1166, S1171 | Use the revised version and show the change: revenue up ₹10 lakh, profit down ₹1.7 lakh |
| One filing appears twice, once dated `29/10/2019` | S1081 | Count it once and standardise the date |
| Amounts mix rupees, lakhs and crores | All accounts | Convert everything to one unit |
| Annual returns cover only 3 of 9 years | S1015, S1043, S1205 | Say "not in this file", not "never filed" |
| The 2019-20 accounts were filed in January 2021, later than the usual October | S1129 | Mention it neutrally, as Covid extensions may cover it |

Shareholders also rose from 2 to 5 between the 2017-18 and 2022-23 annual returns. The 2022-23 chapter reports this and says the file does not show when or how it happened.

## 3. Page structure

1. **Headline:** the story in two sentences, with latest revenue, profit, directors and loan status.
2. **Revenue and profit chart:** marks the missing and corrected years. Selecting a year shows its details, and a table view is available.
3. **Year-by-year timeline:** one plain sentence per year, with source filing numbers.
4. **What we found in the data:** for each problem, what the filing says, what we did and how sure we are. The most serious come first.
5. **All filings:** the original records, untouched.

## 4. Design

- Light, calm and document-like, with one accent colour
- Aligned numerals and Indian number formatting (lakh and crore)
- One column on phones, with large tap targets and no sideways scrolling
- Status never shown by colour alone; full keyboard access and readable contrast

## 5. Empty, wrong or very long input

A "Try another file" control accepts an uploaded or pasted JSON file. The checks are general rules, not hardcoded to this company. Files stay in the browser.

| Input | What the page shows |
|---|---|
| Empty | A friendly explanation and a button back to the sample |
| Wrong | What is wrong, in plain words. A single bad filing is set aside and listed, and the rest still loads |
| Very long | Long names wrap, the chart adapts to 30 or more years, and long lists collapse |

## 6. Technical approach

React, TypeScript and Vite, with Tailwind CSS, shadcn/ui components, Lucide icons and Apache ECharts. There is no backend. The site is static, to be hosted on GitHub Pages. Data logic stays separate from the interface:

`filings.json → validate → clean and log issues → build story → page`

## 7. Build order

- [x] Data logic, with a test for every problem in section 2
- [x] Page and chart with the real data
- [x] Empty, wrong and very long input states, with test files
- [x] Checks at 360, 768 and 1440 px, plus keyboard, contrast and print
- [x] README covering decisions and how AI was used
- [x] Deployment to GitHub Pages

If time runs short, print styling goes first, then pasted input (upload stays). The tests and phone checks stay.
