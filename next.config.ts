import { cp } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import type { NextConfig } from 'next'
import {
  PHASE_DEVELOPMENT_SERVER,
  PHASE_PRODUCTION_BUILD,
} from 'next/constants'

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
        as: '*.css',
      },
    },
  },
}

export default async function configureNext(
  phase: string,
): Promise<NextConfig> {
  if (phase === PHASE_DEVELOPMENT_SERVER || phase === PHASE_PRODUCTION_BUILD) {
    const projectRoot = process.cwd()
    const resolveDependency = createRequire(
      join(projectRoot, 'package.json'),
    ).resolve
    const pdfjsRoot = dirname(resolveDependency('pdfjs-dist/package.json'))
    await cp(
      join(pdfjsRoot, 'cmaps'),
      join(projectRoot, 'public', 'pdfjs', 'cmaps'),
      { recursive: true },
    )
  }

  return nextConfig
}
