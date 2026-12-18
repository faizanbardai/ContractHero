export async function copyText(text: string): Promise<void> {
  const clipboard = globalThis.navigator?.clipboard

  if (typeof clipboard?.writeText !== 'function') {
    throw new Error('Clipboard access is unavailable')
  }

  await clipboard.writeText(text)
}
