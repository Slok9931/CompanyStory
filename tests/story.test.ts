import assert from 'node:assert/strict'
import { test } from 'node:test'
import { analyse, keyFacts, parseFilings, shortName, summarise, tellStory } from '../src/lib/filings/index.ts'
import { accounts, change, healthy, run, sampleText } from './helpers.ts'

const parsed = parseFilings(sampleText)
assert.ok(parsed.ok)
const sample = analyse(parsed.file)
const chapters = tellStory(sample)
const chapter = (year: string) => chapters.find((c) => c.financialYear === year)!

test('the summary of the sample company', () => {
  assert.deepEqual(summarise(sample), [
    'Tarangini Packaging grew from ₹18.4 lakh in revenue to ₹11.25 crore in eight years.',
    'It made a profit of ₹1.02 crore in 2024-25, after losses in 2016-17 and 2019-20.',
  ])
})

test('one chapter per year, each with its sources', () => {
  assert.equal(chapters.length, 9)
  assert.deepEqual(chapter('2016-17').sources, ['S1001', 'S1014'])
  assert.deepEqual(chapter('2020-21').sources, ['S1130', 'S1131'])
  assert.equal(chapter('2020-21').tone, 'gap')
  assert.equal(chapter('2019-20').tone, 'bad')
})

test('the year after a gap is not compared as if it followed directly', () => {
  assert.match(chapter('2021-22').sentences.join(' '), /in 2019-20, the last year we have/)
  assert.doesNotMatch(chapter('2021-22').sentences.join(' '), /doubled/)
})

test('the impossible repayment date is not placed on the timeline', () => {
  assert.ok(chapters.every((c) => !c.sources.includes('S1190')))
  assert.match(chapter('2019-20').sentences.join(' '), /since been repaid, but the date on file cannot be right/)
})

test('the shareholder change is told in 2022-23, citing both annual returns', () => {
  assert.equal(chapter('2022-23').title, 'Revenue up 55%, shareholders go from 2 to 5')
  assert.match(
    chapter('2022-23').sentences.join(' '),
    /The number of shareholders went from 2 in 2017-18 to 5 in 2022-23\. The file does not show when or how this happened\./,
  )
  assert.deepEqual(chapter('2022-23').sources, ['S1204', 'S1043', 'S1205'])
  assert.equal(chapters.filter((c) => /shareholders/.test(c.sentences.join(' '))).length, 1)
})

test('a shareholder change between two returns in a row does not claim a gap', () => {
  const text = tellStory(run(change(healthy(3), 'A31', { shareholders: 4 })))[2].sentences.join(' ')
  assert.match(text, /went from 2 to 4 since the year before/)
  assert.doesNotMatch(text, /does not show when/)
})

test('key facts', () => {
  assert.deepEqual(keyFacts(sample).map((f) => [f.label, f.value]), [
    ['Revenue', '₹11.25 crore'], ['Profit', '₹1.02 crore'], ['Directors now', '2'], ['Loans', 'All repaid'],
  ])
})

test('other shapes of company', () => {
  assert.match(summarise(run([{ form: 'Annual return', financial_year: '2012-13', filed: '2013-11-20' }]))[0], /no accounts/)
  assert.match(summarise(run([accounts('A1', 2012, 100)]))[0], /reported revenue of ₹1 crore/)
  assert.match(summarise(run(healthy(5))).join(' '), /no loss-making year/)
  assert.match(summarise(run(change(healthy(3), 'A30', { profit: -4 }))).join(' '), /its only loss on file/)
  assert.match(tellStory(run(change(healthy(3), 'A30', { revenue: 0 })))[2].sentences[0], /fell to nothing/)
  const longName = analyse({ ...parsed.file, company: 'Very '.repeat(20) + 'Long Name Limited' })
  assert.match(summarise(longName)[0], /^This company grew from/)
  const gapThenLoss = change(healthy(4).filter((f) => f.id !== 'A20'), 'A30', { profit: -5 })
  assert.equal(tellStory(run(gapThenLoss))[2].title, 'A loss-making year')
  assert.equal(shortName('Limited'), 'Limited')
  assert.equal(shortName('Asha Foods Pvt. Ltd.'), 'Asha Foods')
})
