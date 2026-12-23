import { useEffect, useRef } from 'react'
import { BarChart } from 'echarts/charts'
import { AriaComponent, GridComponent, TooltipComponent } from 'echarts/components'
import * as echarts from 'echarts/core'
import type { EChartsCoreOption } from 'echarts/core'
import { SVGRenderer } from 'echarts/renderers'

// Register only what we use, to keep the bundle small.
echarts.use([BarChart, GridComponent, TooltipComponent, AriaComponent, SVGRenderer])

type Props = { option: EChartsCoreOption; label: string; className?: string }

export function EChart({ option, label, className }: Props) {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = ref.current!
    const chart = echarts.init(el, null, { renderer: 'svg' })
    const observer = new ResizeObserver(() => chart.resize())
    observer.observe(el)
    return () => {
      observer.disconnect()
      chart.dispose()
    }
  }, [])

  useEffect(() => {
    echarts.getInstanceByDom(ref.current!)?.setOption(option, true)
  }, [option])

  return <div ref={ref} role="img" aria-label={label} className={className} />
}
