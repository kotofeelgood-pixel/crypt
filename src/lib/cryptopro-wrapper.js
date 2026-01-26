/**
 * Обертка для работы с CryptoPro CAdES Browser Plugin
 * Использует ТОЛЬКО crypto-pro-cadesplugin, без нативных методов
 * 
 * ВАЖНО: Проблема с Chromium GOST
 * - window.cadesplugin - это Promise объект с методами (async_spawn, CreateObjectAsync)
 * - Promise разрешается с undefined (plugin_resolve() вызывается без аргументов)
 * - Пакет делает await window.cadesplugin, который разрешается с undefined
 * - РЕШЕНИЕ: Используем методы CertificatesApi напрямую, обходя проблему await
 */

import cadesplugin from 'crypto-pro-cadesplugin'

// Кэш для API плагина
let pluginApi = null

/**
 * Инициализирует плагин через crypto-pro-cadesplugin
 * ОБХОДНОЙ ПУТЬ: Используем CertificatesApi напрямую, если пакет не работает
 * @returns {Promise<Object>} - API объект плагина
 */
async function initPlugin() {
  if (pluginApi) {
    return pluginApi
  }

  try {
    // Детальная диагностика перед инициализацией
    console.log('=== Диагностика перед инициализацией ===')
    console.log('User Agent:', navigator.userAgent)
    console.log('window.cadesplugin:', window.cadesplugin)
    console.log('window.cadesplugin type:', typeof window.cadesplugin)
    console.log('window.cadesplugin instanceof Promise:', window.cadesplugin instanceof Promise)
    
    // КРИТИЧЕСКОЕ ПОНИМАНИЕ:
    // В cadesplugin_api.js:
    // - Строка 21-24: cadesplugin = new Promise(...) - создается Promise
    // - Строка 614: cadesplugin.async_spawn = async_spawn - метод добавляется на Promise объект
    // - Строка 620: cadesplugin.CreateObjectAsync = CreateObjectAsync - метод добавляется
    // - Строка 637: window.cadesplugin = cadesplugin - устанавливается Promise объект с методами
    //
    // Значит, window.cadesplugin - это Promise объект, который ИМЕЕТ методы!
    // Promise разрешается с undefined (строка 506: plugin_resolve() без аргументов)
    // НО методы доступны на window.cadesplugin ДО разрешения Promise!
    //
    // Пакет crypto-pro-cadesplugin делает await window.cadesplugin (строка 19 index.js)
    // await разрешается с undefined, поэтому пакет возвращает undefined
    //
    // РЕШЕНИЕ: Используем CertificatesApi напрямую, передав ему window.cadesplugin
    // Методы CertificatesApi используют window.cadesplugin.CreateObjectAsync
    // Это должно работать, так как методы доступны на объекте Promise!
    
    console.log('Проверка методов на window.cadesplugin...')
    const hasAsyncSpawn = window.cadesplugin && typeof window.cadesplugin.async_spawn === 'function'
    const hasCreateObjectAsync = window.cadesplugin && typeof window.cadesplugin.CreateObjectAsync === 'function'
    
    console.log('- window.cadesplugin.async_spawn:', hasAsyncSpawn ? 'доступен' : 'недоступен')
    console.log('- window.cadesplugin.CreateObjectAsync:', hasCreateObjectAsync ? 'доступен' : 'недоступен')
    
    if (!hasCreateObjectAsync) {
      throw new Error('window.cadesplugin не имеет метода CreateObjectAsync. Плагин не инициализирован.')
    }
    
    // Пробуем использовать пакет стандартным способом
    console.log('Попытка инициализации через crypto-pro-cadesplugin...')
    try {
      pluginApi = await Promise.race([
        cadesplugin,
        new Promise((_, reject) => setTimeout(() => reject(new Error('Timeout')), 5000))
      ])
      
      if (pluginApi && typeof pluginApi.getCertsList === 'function') {
        console.log('✓ Пакет работает стандартным способом')
        return pluginApi
      }
    } catch (error) {
      console.warn('Пакет не работает стандартным способом:', error.message)
    }
    
    // ОБХОДНОЙ ПУТЬ: Используем динамический импорт CertificatesApi
    // Методы CertificatesApi используют window.cadesplugin.CreateObjectAsync
    // Это должно работать, так как методы доступны на объекте Promise
    console.log('Использование обходного пути: динамический импорт CertificatesApi...')
    
    // Проверяем, что window.cadesplugin доступен как объект с методами
    if (!window.cadesplugin || typeof window.cadesplugin.CreateObjectAsync !== 'function') {
      throw new Error('window.cadesplugin не имеет метода CreateObjectAsync. Плагин не инициализирован.')
    }
    
    // Динамический импорт CertificatesApi для обхода проблемы с require
    let CertificatesApi
    try {
      const certApiModule = await import('crypto-pro-cadesplugin/dist/certificatesApi')
      CertificatesApi = certApiModule.default || certApiModule
      console.log('✓ CertificatesApi импортирован через динамический import')
    } catch (importError) {
      console.error('Ошибка динамического импорта CertificatesApi:', importError)
      // Если динамический импорт не работает, пробуем использовать методы напрямую через window.cadesplugin
      // Но это требует реализации методов вручную, что сложно
      throw new Error('Не удалось импортировать CertificatesApi. Проблема с модульной системой.')
    }
    
    // Создаем обертку с методами CertificatesApi
    // Методы используют window.cadesplugin напрямую, поэтому должны работать
    pluginApi = {
      getCertsList: CertificatesApi.getCertsList,
      getCert: CertificatesApi.getCert,
      currentCadesCert: CertificatesApi.currentCadesCert,
      signBase64: CertificatesApi.signBase64,
      signXml: CertificatesApi.signXml,
      about: CertificatesApi.about
    }
    
    console.log('✓ Использован обходной путь: CertificatesApi через динамический import')
    console.log('Доступные методы:', Object.keys(pluginApi).filter(key => typeof pluginApi[key] === 'function'))
    
    // Проверяем, что методы работают
    if (typeof pluginApi.getCertsList !== 'function') {
      throw new Error('Метод getCertsList недоступен в CertificatesApi')
    }
    
    // Вызываем about() для диагностики
    try {
      if (typeof pluginApi.about === 'function') {
        console.log('Вызов about() через обходной путь...')
        const pluginInfo = await pluginApi.about()
        console.log('Информация о плагине (about()):', pluginInfo)
      }
    } catch (error) {
      console.warn('Ошибка при вызове about():', error)
    }

    console.log('CryptoPro плагин успешно инициализирован через обходной путь')
    return pluginApi
  } catch (error) {
    console.error('Ошибка инициализации плагина:', error)
    throw new Error(`Не удалось инициализировать CryptoPro плагин: ${error.message}`)
  }
}

/**
 * Проверяет доступность CryptoPro плагина
 * @returns {Promise<boolean>}
 */
export async function checkPluginAvailable() {
  try {
    if (typeof window === 'undefined') {
      console.error('checkPluginAvailable: window не определен')
      return false
    }

    // Проверяем, загружен ли скрипт
    const scriptTag = document.querySelector('script[src*="cadesplugin_api.js"]')
    if (!scriptTag) {
      console.error('Скрипт cadesplugin_api.js не найден в DOM')
      return false
    }

    // Даем время на загрузку скрипта (для Chromium GOST может потребоваться больше времени)
    if (!window.cadesplugin && !window.cadesplugin_async) {
      console.log('Ожидание загрузки скрипта плагина...')
      for (let i = 0; i < 50; i++) { // Увеличено до 50 попыток (15 секунд)
        await new Promise(resolve => setTimeout(resolve, 300))
        if (window.cadesplugin || window.cadesplugin_async) {
          console.log('Скрипт плагина обнаружен после', (i + 1) * 300, 'мс')
          break
        }
      }
    }

    // Если после ожидания плагин все еще не загружен
    if (!window.cadesplugin && !window.cadesplugin_async) {
      console.error('window.cadesplugin не найден после ожидания')
      return false
    }
    
    // Проверяем, что window.cadesplugin имеет методы
    if (window.cadesplugin && typeof window.cadesplugin.CreateObjectAsync !== 'function') {
      console.warn('window.cadesplugin не имеет метода CreateObjectAsync, ждем...')
      // Даем дополнительное время на инициализацию
      for (let i = 0; i < 20; i++) {
        await new Promise(resolve => setTimeout(resolve, 200))
        if (window.cadesplugin && typeof window.cadesplugin.CreateObjectAsync === 'function') {
          console.log('✓ window.cadesplugin.CreateObjectAsync стал доступен')
          break
        }
      }
    }
    
    // Пытаемся инициализировать плагин
    await initPlugin()
    
    return true
  } catch (error) {
    console.error('Ошибка проверки плагина CryptoPro:', error)
    return false
  }
}

/**
 * Получает информацию о плагине через crypto-pro-cadesplugin
 * @returns {Promise<Object>}
 */
export async function getPluginInfo() {
  try {
    const api = await initPlugin()
    
    if (!api || typeof api.about !== 'function') {
      throw new Error('Метод about() недоступен')
    }
    
    return await api.about()
  } catch (error) {
    console.error('Ошибка получения информации о плагине:', error)
    throw new Error(`Не удалось получить информацию о плагине: ${error.message}`)
  }
}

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
        
        // Извлекаем имя владельца
        const ownerName = friendlySubjectInfo.find(el => el.value === 'Владелец')?.text || 
                         friendlySubjectInfo.find(el => el.value === 'CN')?.text ||
                         cert.subjectInfo ||
                         'Неизвестно'
        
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
              // Извлекаем строку ddmmyy
              validFrom = friendlyValidPeriod.from.ddmmyy
            } else if (typeof friendlyValidPeriod.from === 'object' && friendlyValidPeriod.from !== null) {
              // Если это объект без ddmmyy, сохраняем весь объект (formatDate обработает)
              validFrom = friendlyValidPeriod.from
            } else {
              validFrom = friendlyValidPeriod.from.date || 
                         friendlyValidPeriod.from.text ||
                         (typeof friendlyValidPeriod.from === 'string' ? friendlyValidPeriod.from : null)
            }
          }
          if (!validTo && friendlyValidPeriod.to) {
            // Проверяем структуру с полями ddmmyy и hhmmss
            if (friendlyValidPeriod.to.ddmmyy) {
              // Извлекаем строку ddmmyy
              validTo = friendlyValidPeriod.to.ddmmyy
            } else if (typeof friendlyValidPeriod.to === 'object' && friendlyValidPeriod.to !== null) {
              // Если это объект без ddmmyy, сохраняем весь объект (formatDate обработает)
              validTo = friendlyValidPeriod.to
            } else {
              validTo = friendlyValidPeriod.to.date || 
                       friendlyValidPeriod.to.text ||
                       (typeof friendlyValidPeriod.to === 'string' ? friendlyValidPeriod.to : null)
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
        
        // Логируем структуру для отладки (только для первого сертификата)
        if (index === 0) {
          console.log('Структура friendlyValidPeriod:', friendlyValidPeriod)
          console.log('Извлеченные даты:', { validFrom, validTo })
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

/**
 * Подписывает XML через crypto-pro-cadesplugin
 * @param {string} thumbprint - Отпечаток сертификата
 * @param {string} xmlString - XML документ
 * @param {number} signatureType - Тип подписи (0 = XMLDSIG, 1 = XAdES)
 * @returns {Promise<string>}
 */
export async function signXml(thumbprint, xmlString, signatureType = 0) {
  try {
    console.log('signXml вызван с параметрами:', { 
      thumbprint, 
      signatureType, 
      xmlLength: xmlString?.length 
    })
    
    const api = await initPlugin()
    
    if (!api || typeof api.signXml !== 'function') {
      throw new Error('Метод signXml() недоступен')
    }
    
    console.log('Вызов api.signXml с signatureType:', signatureType)
    const result = await api.signXml(thumbprint, xmlString, signatureType)
    console.log('api.signXml завершен успешно, длина результата:', result?.length)
    
    return result
  } catch (error) {
    console.error('Ошибка подписания XML:', error)
    console.error('Детали ошибки:', {
      message: error.message,
      stack: error.stack,
      signatureType
    })
    throw new Error(`Не удалось подписать XML: ${error.message}`)
  }
}

/**
 * Подписывает данные в формате Base64 через crypto-pro-cadesplugin
 * @param {string} thumbprint - Отпечаток сертификата
 * @param {string} base64Data - Данные в формате Base64
 * @param {number} type - Тип подписи
 * @returns {Promise<string>}
 */
export async function signBase64(thumbprint, base64Data, type = 0) {
  try {
    const api = await initPlugin()
    
    if (!api || typeof api.signBase64 !== 'function') {
      throw new Error('Метод signBase64() недоступен')
    }
    
    return await api.signBase64(thumbprint, base64Data, type)
  } catch (error) {
    console.error('Ошибка подписания Base64:', error)
    throw new Error(`Не удалось подписать данные: ${error.message}`)
  }
}

/**
 * Проверяет подпись XML документа через CryptoPro плагин
 * @param {string} signedXMLString - Подписанный XML документ
 * @returns {Promise<Object>} - Результат проверки с информацией о подписях
 */
export async function verifyXmlSignature(signedXMLString) {
  try {
    if (!window.cadesplugin || typeof window.cadesplugin.CreateObjectAsync !== 'function') {
      throw new Error('CryptoPro плагин не доступен для проверки подписи')
    }

    // Парсим XML для извлечения информации о подписях
    const parser = new DOMParser()
    const xmlDoc = parser.parseFromString(signedXMLString, 'text/xml')
    
    // Проверяем ошибки парсинга
    const parseError = xmlDoc.querySelector('parsererror')
    if (parseError) {
      throw new Error('Ошибка парсинга XML: ' + parseError.textContent)
    }

    // Находим все элементы Signature (пробуем разные пространства имен и способы)
    let signatures = []
    
    // Способ 1: Стандартное пространство имен XMLDSIG
    try {
      const nsSignatures = xmlDoc.getElementsByTagNameNS('http://www.w3.org/2000/09/xmldsig#', 'Signature')
      if (nsSignatures.length > 0) {
        signatures = Array.from(nsSignatures)
      }
    } catch (e) {
      console.warn('Ошибка поиска подписей по пространству имен:', e)
    }
    
    // Способ 2: Без пространства имен
    if (signatures.length === 0) {
      try {
        const tagSignatures = xmlDoc.getElementsByTagName('Signature')
        if (tagSignatures.length > 0) {
          signatures = Array.from(tagSignatures)
        }
      } catch (e) {
        console.warn('Ошибка поиска подписей по тегу:', e)
      }
    }
    
    // Способ 3: Поиск по атрибуту Id или любому элементу с именем Signature (регистронезависимо)
    if (signatures.length === 0) {
      try {
        const allElements = xmlDoc.getElementsByTagName('*')
        for (let i = 0; i < allElements.length; i++) {
          const elem = allElements[i]
          if (elem.localName && elem.localName.toLowerCase() === 'signature') {
            signatures.push(elem)
          }
        }
      } catch (e) {
        console.warn('Ошибка поиска подписей по всем элементам:', e)
      }
    }
    
    // Способ 4: Поиск элементов с атрибутами, указывающими на подпись
    if (signatures.length === 0) {
      try {
        const allElements = xmlDoc.getElementsByTagName('*')
        for (let i = 0; i < allElements.length; i++) {
          const elem = allElements[i]
          // Проверяем наличие элементов, характерных для подписи
          const hasSignedInfo = elem.getElementsByTagNameNS('http://www.w3.org/2000/09/xmldsig#', 'SignedInfo').length > 0 ||
                                elem.getElementsByTagName('SignedInfo').length > 0
          const hasSignatureValue = elem.getElementsByTagNameNS('http://www.w3.org/2000/09/xmldsig#', 'SignatureValue').length > 0 ||
                                    elem.getElementsByTagName('SignatureValue').length > 0
          
          if (hasSignedInfo && hasSignatureValue && !signatures.includes(elem)) {
            signatures.push(elem)
          }
        }
      } catch (e) {
        console.warn('Ошибка поиска подписей по содержимому:', e)
      }
    }
    
    console.log('Найдено элементов Signature:', signatures.length)
    
    if (signatures.length === 0) {
      // Логируем структуру XML для отладки
      console.log('XML документ для отладки:', signedXMLString.substring(0, 500))
      return {
        isValid: false,
        signatures: [],
        totalSignatures: 0,
        error: 'В документе не найдено подписей. Убедитесь, что документ содержит элементы <Signature> или был подписан.'
      }
    }

    const signatureResults = []
    let allValid = true

    // Проверяем каждую подпись
    for (let i = 0; i < signatures.length; i++) {
      const signatureElement = signatures[i]
      
      try {
        // Извлекаем информацию о сертификате из подписи
        let x509Certificate = signatureElement.getElementsByTagNameNS('http://www.w3.org/2000/09/xmldsig#', 'X509Certificate')
        if (x509Certificate.length === 0) {
          x509Certificate = signatureElement.getElementsByTagName('X509Certificate')
        }
        
        let subjectName = 'Неизвестно'
        let issuerName = 'Неизвестно'
        let thumbprint = null
        let isValid = false

        // Пытаемся проверить подпись через CryptoPro
        try {
          const signedXmlObj = await window.cadesplugin.CreateObjectAsync('CAdESCOM.SignedXML')
          
          // Устанавливаем XML документ
          signedXmlObj.Content = signedXMLString
          
          // Проверяем подпись
          isValid = await signedXmlObj.Verify()
          
          // Извлекаем информацию о сертификате
          try {
            const signers = signedXmlObj.Signers
            if (signers && signers.Count > 0) {
              const signer = signers.Item(1)
              const cert = signer.Certificate
              
              if (cert) {
                subjectName = await cert.SubjectName || 'Неизвестно'
                issuerName = await cert.IssuerName || 'Неизвестно'
                thumbprint = await cert.Thumbprint || null
              }
            }
          } catch (certErr) {
            console.warn('Не удалось извлечь информацию о сертификате из SignedXML:', certErr)
          }
        } catch (verifyErr) {
          console.warn('Ошибка проверки через CAdESCOM.SignedXML:', verifyErr)
          // Если проверка через SignedXML не удалась, пытаемся извлечь информацию из XML
          isValid = false
        }

        // Если не удалось получить информацию через SignedXML, извлекаем из XML
        if (subjectName === 'Неизвестно' && x509Certificate.length > 0) {
          try {
            // Пытаемся найти информацию о владельце в других элементах подписи
            const keyInfo = signatureElement.getElementsByTagNameNS('http://www.w3.org/2000/09/xmldsig#', 'KeyInfo')
            if (keyInfo.length > 0) {
              // Можно попробовать декодировать сертификат, но это сложно
              subjectName = 'Сертификат найден в подписи'
            }
          } catch (e) {
            // Игнорируем
          }
        }

        signatureResults.push({
          index: i + 1,
          isValid: isValid,
          subjectName: subjectName,
          issuerName: issuerName,
          thumbprint: thumbprint
        })

        if (!isValid) {
          allValid = false
        }
      } catch (sigErr) {
        console.error(`Ошибка проверки подписи ${i + 1}:`, sigErr)
        signatureResults.push({
          index: i + 1,
          isValid: false,
          subjectName: 'Неизвестно',
          error: sigErr.message || 'Ошибка проверки подписи'
        })
        allValid = false
      }
    }

    return {
      isValid: allValid,
      signatures: signatureResults,
      totalSignatures: signatures.length
    }
  } catch (error) {
    console.error('Ошибка проверки подписи XML:', error)
    throw new Error(`Не удалось проверить подпись XML: ${error.message}`)
  }
}

export default {
  checkPluginAvailable,
  getPluginInfo,
  getCertificates,
  getCert,
  getCurrentCadesCert,
  signXml,
  signBase64,
  verifyXmlSignature
}
