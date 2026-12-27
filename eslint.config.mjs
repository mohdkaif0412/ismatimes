import nextVitals from 'eslint-config-next/core-web-vitals'
import nextTypescript from 'eslint-config-next/typescript'

const config = [
  {
    ignores: [
      '.next/',
      'next-env.d.ts',
      'playwright-report/',
      'test-results/',
      'src/payload-types.ts',
      'src/migrations/',
      'src/app/(payload)/',
    ],
  },
  ...nextVitals,
  ...nextTypescript,
]

export default config
