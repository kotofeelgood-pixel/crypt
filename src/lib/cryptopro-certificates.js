import { initPlugin } from './cryptopro-init'

/**
 * Получает список сертификатов из хранилища
 * Использует crypto-pro-cadesplugin API
 * @param {string} storeLocation - Расположение хранилища ('CurrentUser' или 'LocalMachine')
 * @param {string} storeName - Имя хранилища (например, 'My')
 * @returns {Promise<Array>}
 */
export async function getCertificates(storeLocation = 'CurrentUser', storeName = 'My') {
  try {
    const api = await initPlugin()
    
    if (!api || typeof api.getCertsList !== 'function') {
      throw new Error('CryptoPro плагин не инициализирован. Перезагрузите страницу.')
    }
    
    // Получаем список сертификатов через crypto-pro-cadesplugin
    const certsList = await api.getCertsList()
    
    if (!certsList || certsList.length === 0) {
      console.warn(`Сертификаты не найдены в хранилище "${storeName}". Убедитесь, что сертификат установлен в хранилище "Личное" (My), а не в "Доверенные корневые центры сертификации".`)
      return []
    }

    // Преобразуем формат сертификатов для совместимости с существующим кодом
    const certList = certsList.map((cert, index) => {
      try {
        // Получаем детальную информацию о сертификате через методы пакета
        const friendlySubjectInfo = cert.friendlySubjectInfo ? cert.friendlySubjectInfo() : []
        const friendlyIssuerInfo = cert.friendlyIssuerInfo ? cert.friendlyIssuerInfo() : []
        const friendlyValidPeriod = cert.friendlyValidPeriod ? cert.friendlyValidPeriod() : null
        
        // Извлекаем имя владельца и очищаем от лишних кавычек
        let ownerName = friendlySubjectInfo.find(el => el.value === 'Владелец')?.text || 
                        friendlySubjectInfo.find(el => el.value === 'CN')?.text ||
                        cert.subjectInfo ||
                        'Неизвестно'
        
        // Очищаем имя от лишних кавычек (убираем двойные кавычки в начале и конце)
        if (typeof ownerName === 'string') {
          ownerName = ownerName.trim()
          // Убираем двойные кавычки в начале и конце
          if (ownerName.startsWith('"') && ownerName.endsWith('"')) {
            ownerName = ownerName.slice(1, -1)
          }
          // Убираем повторяющиеся кавычки внутри строки
          ownerName = ownerName.replace(/""/g, '"')
        }
        
        // Извлекаем даты разными способами
        let validFrom = null
        let validTo = null
        
        // Способ 1: через friendlyValidPeriod
        if (friendlyValidPeriod) {
          // Если это массив объектов (как friendlySubjectInfo)
          if (Array.isArray(friendlyValidPeriod)) {
            const fromItem = friendlyValidPeriod.find(el => 
              el.value === 'Действителен с' || 
              el.value === 'Valid from' || 
              el.value === 'from' ||
              el.text?.includes('с')
            )
            const toItem = friendlyValidPeriod.find(el => 
              el.value === 'Действителен до' || 
              el.value === 'Valid to' || 
              el.value === 'to' ||
              el.text?.includes('до')
            )
            
            if (fromItem) {
              validFrom = fromItem.text || fromItem.date || fromItem.value
            }
            if (toItem) {
              validTo = toItem.text || toItem.date || toItem.value
            }
          }
          
          // Если это объект с полями from/to
          if (!validFrom && friendlyValidPeriod.from) {
            // Проверяем структуру с полями ddmmyy и hhmmss
            if (friendlyValidPeriod.from.ddmmyy) {
              // Извлекаем строку ddmmyy (формат: "26/1/2026" или "26/01/2026")
              validFrom = friendlyValidPeriod.from.ddmmyy
            } else if (typeof friendlyValidPeriod.from === 'object' && friendlyValidPeriod.from !== null) {
              // Если это объект без ddmmyy, проверяем наличие date
              if (friendlyValidPeriod.from.date) {
                validFrom = friendlyValidPeriod.from.date
              } else {
                // Сохраняем весь объект (formatDate обработает)
                validFrom = friendlyValidPeriod.from
              }
            } else if (typeof friendlyValidPeriod.from === 'string') {
              validFrom = friendlyValidPeriod.from
            } else {
              validFrom = friendlyValidPeriod.from.date || 
                         friendlyValidPeriod.from.text ||
                         null
            }
          }
          if (!validTo && friendlyValidPeriod.to) {
            // Проверяем структуру с полями ddmmyy и hhmmss
            if (friendlyValidPeriod.to.ddmmyy) {
              // Извлекаем строку ddmmyy (формат: "26/3/2026" или "26/03/2026")
              validTo = friendlyValidPeriod.to.ddmmyy
            } else if (typeof friendlyValidPeriod.to === 'object' && friendlyValidPeriod.to !== null) {
              // Если это объект без ddmmyy, проверяем наличие date
              if (friendlyValidPeriod.to.date) {
                validTo = friendlyValidPeriod.to.date
              } else {
                // Сохраняем весь объект (formatDate обработает)
                validTo = friendlyValidPeriod.to
              }
            } else if (typeof friendlyValidPeriod.to === 'string') {
              validTo = friendlyValidPeriod.to
            } else {
              validTo = friendlyValidPeriod.to.date || 
                       friendlyValidPeriod.to.text ||
                       null
            }
          }
          
          // Если структура другая (массив значений)
          if (!validFrom && friendlyValidPeriod[0]) {
            validFrom = friendlyValidPeriod[0].date || 
                       friendlyValidPeriod[0].text ||
                       friendlyValidPeriod[0]
          }
          if (!validTo && friendlyValidPeriod[1]) {
            validTo = friendlyValidPeriod[1].date || 
                     friendlyValidPeriod[1].text ||
                     friendlyValidPeriod[1]
          }
        }
        
        // Способ 2: напрямую из объекта сертификата (если доступны методы)
        if (!validFrom || !validTo) {
          try {
            // Пробуем получить через свойства и методы сертификата
            const methodsToTry = [
              'ValidFromDate', 'validFromDate', 'ValidFrom', 'validFrom',
              'getValidFromDate', 'GetValidFrom'
            ]
            
            for (const methodName of methodsToTry) {
              if (!validFrom && cert[methodName]) {
                try {
                  const result = typeof cert[methodName] === 'function' 
                    ? cert[methodName]() 
                    : cert[methodName]
                  // Если результат - Promise, пропускаем (не можем await в map)
                  if (result && !(result instanceof Promise)) {
                    validFrom = result
                    break
                  }
                } catch (e) {
                  // Пробуем следующий метод
                }
              }
            }
            
            const toMethodsToTry = [
              'ValidToDate', 'validToDate', 'ValidTo', 'validTo',
              'getValidToDate', 'GetValidTo'
            ]
            
            for (const methodName of toMethodsToTry) {
              if (!validTo && cert[methodName]) {
                try {
                  const result = typeof cert[methodName] === 'function' 
                    ? cert[methodName]() 
                    : cert[methodName]
                  // Если результат - Promise, пропускаем (не можем await в map)
                  if (result && !(result instanceof Promise)) {
                    validTo = result
                    break
                  }
                } catch (e) {
                  // Пробуем следующий метод
                }
              }
            }
          } catch (dateErr) {
            console.warn(`Не удалось получить даты через свойства сертификата:`, dateErr)
          }
        }
        
        // Нормализуем даты - если это строки в формате "26/3/2026", преобразуем в Date для единообразия
        if (validFrom && typeof validFrom === 'string' && validFrom.match(/^\d{1,2}\/\d{1,2}\/\d{4}$/)) {
          try {
            const [day, month, year] = validFrom.split('/')
            validFrom = new Date(parseInt(year), parseInt(month) - 1, parseInt(day))
          } catch (e) {
            // Оставляем как есть, если не удалось преобразовать
          }
        }
        if (validTo && typeof validTo === 'string' && validTo.match(/^\d{1,2}\/\d{1,2}\/\d{4}$/)) {
          try {
            const [day, month, year] = validTo.split('/')
            validTo = new Date(parseInt(year), parseInt(month) - 1, parseInt(day))
          } catch (e) {
            // Оставляем как есть, если не удалось преобразовать
          }
        }
        
        // Логируем структуру для отладки (только для первого сертификата)
        if (index === 0) {
          console.log('Структура friendlyValidPeriod:', friendlyValidPeriod)
          console.log('Извлеченные даты (после нормализации):', { validFrom, validTo })
        }
        
        return {
          index: index + 1,
          subjectName: ownerName,
          issuerName: friendlyIssuerInfo.find(el => el.value === 'Владелец')?.text || 
                     friendlyIssuerInfo.find(el => el.value === 'CN')?.text ||
                     cert.issuerInfo ||
                     'Неизвестно',
          thumbprint: cert.thumbprint,
          validFrom: validFrom,
          validTo: validTo,
          certificate: cert, // Сохраняем объект сертификата для использования в операциях
          // Дополнительные поля для совместимости
          friendlySubjectInfo,
          friendlyIssuerInfo,
          friendlyValidPeriod
        }
      } catch (err) {
        console.error(`Ошибка обработки сертификата ${index + 1}:`, err)
        // Возвращаем базовую информацию
        return {
          index: index + 1,
          subjectName: cert.subjectInfo || 'Неизвестно',
          issuerName: cert.issuerInfo || 'Неизвестно',
          thumbprint: cert.thumbprint,
          validFrom: null,
          validTo: null,
          certificate: cert
        }
      }
    })
    
    return certList
  } catch (error) {
    console.error('Ошибка получения сертификатов:', error)
    
    // Более информативное сообщение об ошибке
    if (error.message.includes('не инициализирован')) {
      throw new Error('CryptoPro плагин не инициализирован. Перезагрузите страницу и убедитесь, что расширение CryptoPro установлено и включено.')
    }
    
    throw new Error(`Не удалось получить сертификаты: ${error.message}`)
  }
}

/**
 * Получает сертификат по thumbprint через crypto-pro-cadesplugin
 * @param {string} thumbprint - Отпечаток сертификата
 * @returns {Promise<Object>}
 */
export async function getCert(thumbprint) {
  try {
    const api = await initPlugin()
    
    if (!api || typeof api.getCert !== 'function') {
      throw new Error('Метод getCert() недоступен')
    }
    
    return await api.getCert(thumbprint)
  } catch (error) {
    console.error('Ошибка получения сертификата:', error)
    throw new Error(`Не удалось получить сертификат: ${error.message}`)
  }
}

/**
 * Получает сертификат по thumbprint через crypto-pro-cadesplugin (currentCadesCert)
 * @param {string} thumbprint - Отпечаток сертификата
 * @returns {Promise<Object>}
 */
export async function getCurrentCadesCert(thumbprint) {
  try {
    const api = await initPlugin()
    
    if (!api || typeof api.currentCadesCert !== 'function') {
      throw new Error('Метод currentCadesCert() недоступен')
    }
    
    return await api.currentCadesCert(thumbprint)
  } catch (error) {
    console.error('Ошибка получения сертификата:', error)
    throw new Error(`Не удалось получить сертификат: ${error.message}`)
  }
}

