'use strict'
const { audit } = require('../skills/askslice/audit/audit.cjs')
const language = process.argv.includes('--zh') ? 'zh' : 'en'
const t = (zh, en) => (language === 'zh' ? zh : en)
const files = [
  { path: 'package.json', text: '{"version":"0.3.0"}' },
  { path: 'LICENSE', text: 'Original' },
  { path: 'cart.ts', text: 'quantity || 1' },
]
const { record } = audit({
  requirements: [
    {
      id: 'A',
      title: t('版本号为 0.3.0', 'Version is 0.3.0'),
      kind: 'jsonString',
      path: 'package.json',
      keys: ['version'],
      value: '0.3.0',
    },
    {
      id: 'B',
      title: t('不得修改许可证', 'Keep license unchanged'),
      kind: 'unchanged',
      path: 'LICENSE',
    },
    { id: 'C', title: t('购物车测试通过', 'Cart tests pass'), watch: ['cart.ts'] },
    { id: 'D', title: t('手机端能下单', 'Mobile checkout works') },
    { id: 'E', title: t('发布到 GitHub', 'Publish to GitHub') },
  ],
  reports: [
    { id: 'C', source: 'ci', outcome: 'pass', detail: t('3 项通过', '3 tests passed') },
    {
      id: 'D',
      source: 'assistant',
      outcome: 'pass',
      detail: t('助手称已测，未附设备记录', 'No device log supplied'),
    },
  ],
  lessons: [t('保留数量 0，不能把它改成 1。', 'Keep zero as zero.')],
  files,
})
files[1].text = 'Rewritten'
files[2].text = 'quantity ?? 1'
console.log(audit({ record, files, language }).summary)
