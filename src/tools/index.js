export const signedFileName = (baseName, extension) => {
  const now = new Date()
  const pad = (n) => String(n).padStart(2, '0')

  const datePart = [
    now.getFullYear(),
    pad(now.getMonth() + 1),
    pad(now.getDate())
  ].join('-')

  const timePart = [pad(now.getHours()), pad(now.getMinutes()), pad(now.getSeconds())].join('-')

  const safeBase = (baseName || 'file').toString().replace(/[^\w.-]+/g, '_')
  const safeExt = (extension || '').toString().replace(/^\./, '')

  return safeExt
    ? `${safeBase}-${datePart}-${timePart}.${safeExt}`
    : `${safeBase}-${datePart}-${timePart}`
}

export const downloadFile = (content, filename, mimeType = 'application/octet-stream') => {
  const blob = new Blob([content], { type: mimeType })
  const url = URL.createObjectURL(blob)

  const link = document.createElement('a')
  link.href = url
  link.download = filename || 'download'
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)

  URL.revokeObjectURL(url)
}

export const formatDate = (value) => {
  if (!value) return ''

  // Частый формат CryptoPro: YYYYMMDDHHmmss или YYYYMMDDHHmmssZ
  const match = String(value).match(/^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})Z?$/)
  if (match) {
    const [, y, M, d, h, m, s] = match
    const date = new Date(
      Number(y),
      Number(M) - 1,
      Number(d),
      Number(h),
      Number(m),
      Number(s)
    )
    const pad = (n) => String(n).padStart(2, '0')
    return `${pad(date.getDate())}.${pad(date.getMonth() + 1)}.${date.getFullYear()}`
  }

  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return String(value)

  const pad = (n) => String(n).padStart(2, '0')
  return `${pad(date.getDate())}.${pad(date.getMonth() + 1)}.${date.getFullYear()}`
}


