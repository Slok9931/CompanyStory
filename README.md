# Company Story

**Live page:** https://slok9931.github.io/CompanyStory/

A company's official filings, told as a story you can read in a minute. See [PLAN.md](PLAN.md) for the plan.

The cleaning rules and the generated sentences are in `src/lib/filings`. The page is in `src/components`. Example files for the empty, broken, messy and very long cases are in `public/samples`.

Built with React, TypeScript, Vite, Tailwind CSS, shadcn/ui, Lucide icons and Apache ECharts.

```sh
npm install
npm run dev      # start locally
npm run build    # type-check and build to dist/
npm run lint
npm test         # data-cleaning tests (needs Node 24 or newer)
```

Every push to `main` runs the lint and tests, then deploys to GitHub Pages.

## Decisions

- **Say what is unknown.** The 2020-21 accounts are missing, so the chart shows a gap, not an estimate. The loan's repayment date cannot be right, so the page says so and does not offer a new one. Its filing number hints at a date between December 2022 and October 2023, but the page calls that only a clue, because S1129 and S1130 show that numbers here do not always follow dates.
- **Label every correction.** Revenue for 2023-24 is filed as ₹8.91 lakh, between years of ₹6.38 crore and ₹11.25 crore. The page reads it as ₹8.91 crore, calls that our correction and shows the filed value.
- **Correct only with evidence on both sides.** A unit is changed only when the years before and after both support it. A suspicious first or last year is flagged and left alone.
- **Do not accuse.** A document that is absent is "not in this file", not "never filed". Late accounts mention possible extensions.
- **Link every statement to its source.** Each chapter and problem links to the original filings behind it.
- **Use rules, not a language model, on the page.** The sentences come from tested code, so the same filings always give the same story.
- **Two charts, not two axes.** Revenue is about ten times profit, so sharing one chart would hide the profit or suggest a false link.

## How AI was used

This project was built with Claude Code, one step at a time: plan, setup, data cleaning, page, deployment. Each step was checked before the next began.

- **Data before design.** The first step was to look for traps in the filings and agree how to handle each one. That became [PLAN.md](PLAN.md).
- **Tests that are known to fail.** All the data tests passed first time, which proved little. The code was then broken on purpose in 25 ways. Two breaks went unnoticed, so tests were added for them.
- **Looking, not only testing.** Automated browser checks passed, but screenshots showed six more problems, such as a very long company name pushing the story out of the headline.
- **Human review.** The AI noted in the plan that shareholders rose from 2 to 5, then left it out of the story. Review caught it. It is now in the 2022-23 chapter, with a test.

## Limits

- The unit check compares revenue between years, so it can miss a company whose accounts are wrong in several years in a row.
- Dates such as 05/06/2019 are read day first, as is usual in India.
- The usual filing deadlines are general rules. The page does not know about extensions given to one company.
