// Illustrative recreation of the cost view. Every number here is invented.
window.addEventListener('DOMContentLoaded', () => {
  if (!window.echarts) return;
  const ink = '#17181C', mute = '#8A877F', accent = '#1F7A8C', amber = '#D98E32', grid = '#ECE6DA';
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const actual = [412, 405, 398, 421, 409, 396, 388, 384, 379, 382, 371, 366];
  const budget = months.map(() => 400);
  const base = { textStyle: { fontFamily: 'Inter Tight, Segoe UI, sans-serif', color: ink }, animationDuration: 900 };

  const narrow = document.getElementById('trend').clientWidth < 420;
  const trend = echarts.init(document.getElementById('trend'));
  trend.setOption({
    ...base,
    title: { text: 'Logistics cost per vehicle (€)', textStyle: { fontSize: 14, fontWeight: 600 } },
    tooltip: { trigger: 'axis' },
    legend: narrow ? { left: 0, top: 24, textStyle: { color: mute } } : { right: 0, top: 0, textStyle: { color: mute } },
    grid: { left: 40, right: 12, top: narrow ? 64 : 44, bottom: 28 },
    xAxis: { type: 'category', data: months, axisLine: { lineStyle: { color: grid } }, axisLabel: { color: mute } },
    yAxis: { type: 'value', min: 340, splitLine: { lineStyle: { color: grid } }, axisLabel: { color: mute } },
    series: [
      { name: 'Actual', type: 'line', data: actual, smooth: true, symbolSize: 6, lineStyle: { width: 3, color: accent }, itemStyle: { color: accent },
        areaStyle: { color: 'rgba(31,122,140,.08)' } },
      { name: 'Budget', type: 'line', data: budget, symbol: 'none', lineStyle: { type: 'dashed', color: amber, width: 2 }, itemStyle: { color: amber } }
    ]
  });

  const mix = echarts.init(document.getElementById('mix'));
  const cats = ['Special transport', 'Line feeding', 'Warehousing', 'Packaging', 'Freight'];
  mix.setOption({
    ...base,
    title: { text: 'Cost by category (€ per vehicle)', textStyle: { fontSize: 14, fontWeight: 600 } },
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
    grid: { left: 112, right: 16, top: 44, bottom: 24 },
    xAxis: { type: 'value', splitLine: { lineStyle: { color: grid } }, axisLabel: { color: mute } },
    yAxis: { type: 'category', data: cats, axisLine: { show: false }, axisTick: { show: false }, axisLabel: { color: ink } },
    series: [{ type: 'bar', data: [18, 54, 71, 86, 137], barWidth: 16, itemStyle: { color: accent, borderRadius: [0, 6, 6, 0] },
      label: { show: true, position: 'right', color: mute } }]
  });

  addEventListener('resize', () => { trend.resize(); mix.resize(); });
});
