export const formatDate = (dateValue) => {
  if (!dateValue) return 'Не указано'

  try {
    if (typeof dateValue === 'object' && dateValue !== null && !(dateValue instanceof Date)) {
      if (dateValue.ddmmyy) {
        const dateStr = String(dateValue.ddmmyy).trim()
        const match = dateStr.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/)
        if (match) {
          const [, day, month, year] = match
          return `${day.padStart(2, '0')}.${month.padStart(2, '0')}.${year}`
        }
        return dateStr
      }
    }

    if (dateValue instanceof Date) {
      if (isNaN(dateValue.getTime())) return 'Неверная дата'
      return dateValue.toLocaleDateString('ru-RU', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
      })
    }

    const date = new Date(dateValue)

    if (isNaN(date.getTime())) {
      const dateStr = String(dateValue).trim()
      if (dateStr) {
        const formats = [
          {
            // Обрабатываем формат "26/3/2026" или "26/03/2026" (день/месяц/год)
            // Этот формат должен обрабатываться первым, так как он более общий
            regex: /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/,
            handler: (match) => {
              const [, day, month, year] = match
              // Преобразуем в формат DD.MM.YYYY с ведущими нулями
              return `${day.padStart(2, '0')}.${month.padStart(2, '0')}.${year}`
            }
          },
          {
            regex: /(\d{2})\.(\d{2})\.(\d{4})/,
            handler: (match) => match[0]
          },
          {
            regex: /(\d{4})-(\d{2})-(\d{2})/,
            handler: (match) => {
              const [, year, month, day] = match
              return `${day}.${month}.${year}`
            }
          },
          {
            regex: /(\d{4})(\d{2})(\d{2})/,
            handler: (match) => {
              const [, year, month, day] = match
              return `${day}.${month}.${year}`
            }
          }
        ]

        for (const format of formats) {
          const match = dateStr.match(format.regex)
          if (match) {
            return format.handler(match)
          }
        }
      }
      return 'Неверная дата'
    }

    return date.toLocaleDateString('ru-RU', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    })
  } catch (err) {
    console.warn('Ошибка форматирования даты:', dateValue, err)
    return String(dateValue) || 'Не указано'
  }
}

/**
 * Скачивает содержимое как файл
 * @param {string} content - Содержимое файла
 * @param {string} filename - Имя файла (например, 'signed-document.xml')
 * @param {string} [mimeType='application/xml'] - MIME-тип
 */
export function downloadFile(content, filename, mimeType = 'application/xml') {
  if (!content) return
  const blob = new Blob([content], { type: mimeType })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

/**
 * Формирует имя файла для подписанного документа с датой и временем
 * @param {string} [prefix='signed-document'] - Префикс имени
 * @param {string} [ext='xml'] - Расширение
 * @returns {string}
 */
export function signedFileName(prefix = 'signed-document', ext = 'xml') {
  const now = new Date()
  const pad = (n) => String(n).padStart(2, '0')
  const dateStr = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}_${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`
  return `${prefix}-${dateStr}.${ext}`
}

