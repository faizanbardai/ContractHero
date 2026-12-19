import { expect, test } from 'vitest'
import { formatFileSize } from '@/helpers/format-file-size'

test.each([
  [0, '0 bytes'],
  [1023, '1023 bytes'],
  [1024, '1.0 KB'],
  [1536, '1.5 KB'],
  [1024 * 1024, '1.0 MB'],
  [2.5 * 1024 * 1024, '2.5 MB'],
])('formats %i bytes as %s', (bytes, expected) => {
  expect(formatFileSize(bytes)).toBe(expected)
})
