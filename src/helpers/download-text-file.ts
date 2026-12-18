export function downloadTextFile(text: string, fileName: string): void {
  const link = document.createElement('a')
  const blob = new Blob([text], { type: 'text/plain;charset=utf-8' })
  const url = URL.createObjectURL(blob)

  try {
    link.href = url
    link.download = fileName
    document.body.append(link)
    link.click()
  } finally {
    link.remove()
    // Let the browser start reading the URL before releasing it.
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
}
