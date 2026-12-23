import { FileText } from 'lucide-react'
import { EChart } from '@/components/EChart'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import data from '../filings.json'

// Setup check only: years filed in lakhs, before the data-cleaning step exists.
const years = data.filings.filter((f) => f.form === 'Accounts' && f.unit === 'lakhs').slice(0, 2)

const option = {
  grid: { left: 48, right: 16, top: 16, bottom: 32 },
  tooltip: { trigger: 'axis' },
  xAxis: { type: 'category', data: years.map((f) => f.financial_year) },
  yAxis: { type: 'value' },
  series: [
    { name: 'Revenue (₹ lakh)', type: 'bar', data: years.map((f) => f.revenue), itemStyle: { color: '#1e3a5f' } },
  ],
}

export default function App() {
  return (
    <main className="mx-auto max-w-3xl space-y-6 px-4 py-10">
      <header className="space-y-3">
        <Badge variant="secondary">Company Story</Badge>
        <h1 className="text-3xl font-semibold tracking-tight text-balance">{data.company}</h1>
        <p className="text-muted-foreground">
          A company's official filings, told as a story you can read in a minute.
        </p>
      </header>
      <Card>
        <CardHeader>
          <CardTitle>Revenue</CardTitle>
          <CardDescription>Setup preview: two years, ₹ lakh, as filed</CardDescription>
        </CardHeader>
        <CardContent>
          <EChart option={option} label="Bar chart of revenue for two sample years" className="h-64 w-full" />
        </CardContent>
      </Card>
      <Button asChild>
        <a href="https://github.com/Slok9931/CompanyStory/blob/main/filings.json">
          <FileText aria-hidden /> View the filings
        </a>
      </Button>
    </main>
  )
}
