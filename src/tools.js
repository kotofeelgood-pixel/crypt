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
            regex: /(\d{1,2})\/(\d{1,2})\/(\d{4})/,
            handler: (match) => {
              const [, day, month, year] = match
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

