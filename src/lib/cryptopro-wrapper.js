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
 * Подписывает XML через CryptoPro плагин согласно официальной документации
 * https://docs.cryptopro.ru/cades/plugin/plugin-samples/plugin-samples-sign-xml
 * 
 * Алгоритм согласно документации:
 * 1. Создать объект CAdESCOM.CPSigner
 * 2. Создать объект CAdESCOM.SignedXML
 * 3. Установить сертификат в CPSigner
 * 4. Установить Content через propset_Content
 * 5. Установить SignatureType (ENVELOPED)
 * 6. Вызвать Sign(cadesSigner) с объектом CPSigner
 * 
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
    
    if (!window.cadesplugin || typeof window.cadesplugin.CreateObjectAsync !== 'function') {
      throw new Error('CryptoPro плагин не доступен для подписания')
    }

    // Согласно документации CryptoPro: создаем объект CAdESCOM.CPSigner
    const cadesSigner = await window.cadesplugin.CreateObjectAsync('CAdESCOM.CPSigner')
    console.log('✓ Объект CAdESCOM.CPSigner создан')

    // Согласно документации CryptoPro: создаем объект CAdESCOM.SignedXML
    const cadesSignedXML = await window.cadesplugin.CreateObjectAsync('CAdESCOM.SignedXML')
    console.log('✓ Объект CAdESCOM.SignedXML создан')

    // Получаем сертификат для подписания
    const cadesCertificate = await getCurrentCadesCert(thumbprint)
    console.log('✓ Сертификат получен')

    // Устанавливаем сертификат в CPSigner согласно документации
    // propset методы могут быть асинхронными, поэтому используем await если это Promise
    const setCertResult = cadesSigner.propset_Certificate(cadesCertificate)
    if (setCertResult instanceof Promise) {
      await setCertResult
    }
    console.log('✓ Сертификат установлен в CPSigner')

    // Устанавливаем проверку сертификата
    const setCheckCertResult = cadesSigner.propset_CheckCertificate(true)
    if (setCheckCertResult instanceof Promise) {
      await setCheckCertResult
    }
    console.log('✓ CheckCertificate установлен')

    // Устанавливаем Content через propset_Content согласно документации
    const setContentResult = cadesSignedXML.propset_Content(xmlString)
    if (setContentResult instanceof Promise) {
      await setContentResult
    }
    console.log('✓ Content установлен через propset_Content')

    // Устанавливаем тип подписи (ENVELOPED - встроенная подпись)
    const signatureTypeConst = window.cadesplugin.CADESCOM_XML_SIGNATURE_TYPE_ENVELOPED || 0
    const setSigTypeResult = cadesSignedXML.propset_SignatureType(signatureTypeConst)
    if (setSigTypeResult instanceof Promise) {
      await setSigTypeResult
    }
    console.log('✓ SignatureType установлен (ENVELOPED)')

    // Устанавливаем метод подписи (по умолчанию ГОСТ 2012)
    const signatureMethod = window.cadesplugin.XmlDsigGost3410Url2012256 || 
                           window.cadesplugin.XmlDsigGost3410Url2012512 ||
                           'urn:ietf:params:xml:ns:cpxmlsec:algorithms:gostr34102012-gostr34112012-256'
    const setSigMethodResult = cadesSignedXML.propset_SignatureMethod(signatureMethod)
    if (setSigMethodResult instanceof Promise) {
      await setSigMethodResult
    }
    console.log('✓ SignatureMethod установлен')

    // Устанавливаем метод формирования дайджеста (по умолчанию ГОСТ 2012)
    const digestMethod = window.cadesplugin.XmlDsigGost3411Url2012256 || 
                        window.cadesplugin.XmlDsigGost3411Url2012512 ||
                        'urn:ietf:params:xml:ns:cpxmlsec:algorithms:gostr34112012-256'
    const setDigestResult = cadesSignedXML.propset_DigestMethod(digestMethod)
    if (setDigestResult instanceof Promise) {
      await setDigestResult
    }
    console.log('✓ DigestMethod установлен')

    // Вызываем Sign() с объектом CPSigner согласно документации
    const signedXML = await cadesSignedXML.Sign(cadesSigner)
    console.log('✓ Sign() выполнен успешно, длина результата:', signedXML?.length)
    
    return signedXML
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
    if (!window.cadesplugin || typeof window.cadesplugin.CreateObjectAsync !== 'function') {
      throw new Error('CryptoPro плагин не доступен для подписания Base64')
    }

    console.log('signBase64 вызван с параметрами:', {
      thumbprint,
      base64Length: base64Data?.length,
      type
    })

    if (!thumbprint) {
      throw new Error('Не указан thumbprint сертификата')
    }
    if (!base64Data || typeof base64Data !== 'string') {
      throw new Error('Данные для подписи должны быть строкой Base64')
    }

    // Нормализуем Base64 (убираем переносы строк, как рекомендуют в примерах File API)
    const normalizedBase64 = base64Data.replace(/[\r\n]+/g, '')

    // 1. Создаем объект подписанта
    const cadesSigner = await window.cadesplugin.CreateObjectAsync('CAdESCOM.CPSigner')

    // 2. Получаем сертификат по thumbprint
    const cadesCertificate = await getCurrentCadesCert(thumbprint)

    // 3. Устанавливаем сертификат в подписанта
    let setCertResult = cadesSigner.propset_Certificate(cadesCertificate)
    if (setCertResult instanceof Promise) {
      await setCertResult
    }

    // Включаем проверку сертификата (аналогично XML-подписи)
    let setCheckCertResult = cadesSigner.propset_CheckCertificate(true)
    if (setCheckCertResult instanceof Promise) {
      await setCheckCertResult
    }

    // 4. Создаем объект CadesSignedData
    const cadesSignedData = await window.cadesplugin.CreateObjectAsync('CAdESCOM.CadesSignedData')

    // 5. Указываем, что контент передается в Base64
    const CADESCOM_BASE64_TO_BINARY =
      window.cadesplugin.CADESCOM_BASE64_TO_BINARY !== undefined
        ? window.cadesplugin.CADESCOM_BASE64_TO_BINARY
        : 1

    let setEncodingResult = cadesSignedData.propset_ContentEncoding(CADESCOM_BASE64_TO_BINARY)
    if (setEncodingResult instanceof Promise) {
      await setEncodingResult
    }

    // 6. Устанавливаем контент (Base64 данных файла)
    let setContentResult = cadesSignedData.propset_Content(normalizedBase64)
    if (setContentResult instanceof Promise) {
      await setContentResult
    }

    // 7. Тип подписи CAdES (по умолчанию CAdES-BES, как в примерах File API)
    const CADESCOM_CADES_BES =
      window.cadesplugin.CADESCOM_CADES_BES !== undefined
        ? window.cadesplugin.CADESCOM_CADES_BES
        : 1

    const cadesType = type || CADESCOM_CADES_BES

    // 8. Подписываем данные
    const signedData = await cadesSignedData.SignCades(
      cadesSigner,
      cadesType,
      true // detached подпись, как для файлов в File API
    )

    console.log('signBase64: подпись успешно сформирована, длина:', signedData?.length)
    return signedData
  } catch (error) {
    console.error('Ошибка подписания Base64:', error)
    throw new Error(`Не удалось подписать данные: ${error.message}`)
  }
}

/**
 * Проверяет подпись XML документа через CryptoPro плагин согласно официальной документации
 * https://docs.cryptopro.ru/cades/plugin/plugin-samples/plugin-samples-sign-xml
 * 
 * Алгоритм согласно документации:
 * 1. Создать объект CAdESCOM.SignedXML
 * 2. Установить Content = signedXMLString
 * 3. Вызвать Verify()
 * 
 * @param {string} signedXMLString - Подписанный XML документ
 * @returns {Promise<Object>} - Результат проверки с информацией о подписях
 */
export async function verifyXmlSignature(signedXMLString) {
  try {
    console.log('=== НАЧАЛО ПРОВЕРКИ ПОДПИСИ ===')
    console.log('Длина XML:', signedXMLString.length)
    console.log('Первые 500 символов XML:', signedXMLString.substring(0, 500))
    
    if (!window.cadesplugin || typeof window.cadesplugin.CreateObjectAsync !== 'function') {
      throw new Error('CryptoPro плагин не доступен для проверки подписи')
    }
    
    // Проверяем наличие подписи в XML перед началом проверки
    if (!signedXMLString.includes('<Signature') && !signedXMLString.includes('Signature')) {
      console.warn('⚠ В XML не найдено элементов Signature')
    }

    // Парсим XML для извлечения информации о подписях
    const parser = new DOMParser()
    const xmlDoc = parser.parseFromString(signedXMLString, 'text/xml')
    console.log('✓ XML успешно распарсен')
    
    // Проверяем ошибки парсинга
    const parseError = xmlDoc.querySelector('parsererror')
    if (parseError) {
      throw new Error('Ошибка парсинга XML: ' + parseError.textContent)
    }
    console.log('✓ Ошибок парсинга не обнаружено')

    // Находим все элементы Signature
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
    
    console.log('✓ Найдено элементов Signature:', signatures.length)
    
    if (signatures.length === 0) {
      return {
        isValid: false,
        signatures: [],
        totalSignatures: 0,
        error: 'В документе не найдено подписей. Убедитесь, что документ содержит элементы <Signature> или был подписан.'
      }
    }

    const signatureResults = []
    let allValid = true

    // Проверяем каждую подпись согласно документации CryptoPro
    console.log('Начинаем проверку подписей...')
    for (let i = 0; i < signatures.length; i++) {
      console.log(`\n--- Проверка подписи ${i + 1} из ${signatures.length} ---`)
      
      let subjectName = 'Неизвестно'
      let issuerName = 'Неизвестно'
      let thumbprint = null
      let isValid = false
      let verifyError = null
      
      try {
        // Согласно документации CryptoPro: создаем объект CAdESCOM.SignedXML
        const signedXmlObj = await window.cadesplugin.CreateObjectAsync('CAdESCOM.SignedXML')
        console.log('✓ Объект CAdESCOM.SignedXML создан')

        // Пробуем установить Content через propset_Content согласно документации
        // ВАЖНО: При проверке подписанного XML не нужно устанавливать SignatureMethod/DigestMethod,
        // так как эти параметры уже содержатся в самой подписи
        try {
          const setContentResult = signedXmlObj.propset_Content(signedXMLString)
          if (setContentResult instanceof Promise) {
            await setContentResult
          }
          console.log('✓ Content установлен через propset_Content')
          
          // ВАЖНО: При проверке подписанного XML НЕ нужно устанавливать SignatureType/SignatureMethod/DigestMethod,
          // так как эти параметры уже содержатся в самой подписи. Verify() автоматически извлекает их из подписи.
          // Установка этих параметров может вызвать конфликт и привести к неверной проверке.
          
          // Вызываем Verify() согласно документации
          // Verify() автоматически извлекает все параметры подписи (SignatureType, SignatureMethod, DigestMethod)
          // из самого подписанного XML и проверяет подпись
          console.log('Вызов Verify()...')
          const verifyResult = await signedXmlObj.Verify()
          console.log('✓ Verify() вернул результат:', verifyResult, 'тип:', typeof verifyResult)
          
          // Проверяем тип результата - Verify() должен возвращать boolean
          // Но в некоторых версиях плагина может возвращать число (0/1) или строку
          if (typeof verifyResult === 'boolean') {
            isValid = verifyResult
          } else if (verifyResult === 1 || verifyResult === '1' || verifyResult === true) {
            isValid = true
            console.log('✓ Verify() вернул 1/true, интерпретировано как true')
          } else if (verifyResult === 0 || verifyResult === '0' || verifyResult === false || verifyResult === null || verifyResult === undefined) {
            isValid = false
            console.log('✓ Verify() вернул 0/false/null, интерпретировано как false')
          } else {
            // Если результат не boolean, пробуем преобразовать
            isValid = Boolean(verifyResult)
            console.warn('⚠ Verify() вернул нестандартный результат, преобразован в boolean:', verifyResult, '->', isValid)
          }
          
          console.log('✓ Финальный результат проверки:', isValid)
          
          // Если подпись недействительна, пытаемся получить детальную информацию об ошибке
          if (!isValid) {
            console.warn('⚠ Подпись недействительна, пытаемся получить детали ошибки...')
            try {
              // Пробуем получить информацию через Signers для диагностики
              const signers = signedXmlObj.Signers
              if (signers) {
                console.log('Signers доступен, пытаемся получить информацию...')
                try {
                  let signersCount = 0
                  if (typeof signers.Count === 'function') {
                    signersCount = await signers.Count()
                  } else if (typeof signers.Count !== 'undefined') {
                    signersCount = signers.Count
                  }
                  console.log('Количество подписей в Signers:', signersCount)
                  
                  if (signersCount > 0) {
                    let signer = null
                    try {
                      if (typeof signers.Item === 'function') {
                        signer = await signers.Item(1)
                      } else if (signers[0]) {
                        signer = signers[0]
                      }
                      
                      if (signer) {
                        console.log('Signer получен, пытаемся получить информацию о сертификате...')
                        // Пробуем получить информацию о сертификате даже если подпись недействительна
                        // Это поможет понять причину ошибки
                      }
                    } catch (signerErr) {
                      console.warn('Ошибка получения Signer:', signerErr.message)
                    }
                  }
                } catch (signersErr) {
                  console.warn('Ошибка работы с Signers:', signersErr.message)
                }
              }
            } catch (diagErr) {
              console.warn('Ошибка диагностики:', diagErr.message)
            }
          }
        } catch (verifyContentError) {
          const errorMsg = String(verifyContentError.message || verifyContentError).toLowerCase()
          console.warn('Ошибка при установке Content или Verify:', verifyContentError.message)
          
          // Если ошибка связана с параметрами, пробуем альтернативные способы
          if (errorMsg.includes('parameter') || errorMsg.includes('0x80070057') || errorMsg.includes('incorrect')) {
            console.log('Пробуем альтернативный способ проверки...')
            
            // Способ 1: Пробуем Verify с параметром XML
            try {
              console.log('Попытка Verify(XML)...')
              const verifyResult = await signedXmlObj.Verify(signedXMLString)
              isValid = Boolean(verifyResult)
              console.log('✓ Verify(XML) вернул результат:', isValid)
            } catch (verifyParamError) {
              console.warn('Verify(XML) не работает:', verifyParamError.message)
              
              // Способ 2: Пробуем LoadXml перед Verify
              try {
                if (typeof signedXmlObj.LoadXml === 'function') {
                  console.log('Попытка LoadXml + Verify()...')
                  await signedXmlObj.LoadXml(signedXMLString)
                  console.log('✓ LoadXml выполнен успешно')
                  isValid = await signedXmlObj.Verify()
                  console.log('✓ Verify() после LoadXml вернул результат:', isValid)
                } else {
                  throw new Error('Метод LoadXml не доступен')
                }
              } catch (loadXmlError) {
                console.warn('LoadXml не работает:', loadXmlError.message)
                // Если все способы не сработали, пробрасываем исходную ошибку
                throw verifyContentError
              }
            }
          } else {
            // Если ошибка не связана с параметрами, пробрасываем её дальше
            throw verifyContentError
          }
        }

        // Извлекаем информацию о сертификате из подписи
        // Важно: Signers может быть свойством только для чтения, нужно правильно обращаться
        try {
          const signers = signedXmlObj.Signers
          if (signers) {
            // Получаем количество подписей (может быть свойством или методом)
            let signersCount = 0
            try {
              if (typeof signers.Count === 'function') {
                signersCount = await signers.Count()
              } else if (typeof signers.Count !== 'undefined') {
                signersCount = signers.Count
              } else if (typeof signers.length !== 'undefined') {
                signersCount = signers.length
              }
            } catch (countErr) {
              console.warn('Ошибка получения Count:', countErr)
              // Пробуем получить через propset или другие методы
              try {
                signersCount = await signers.propset_Count()
              } catch (e) {
                // Игнорируем
              }
            }
            
            console.log('Количество подписей в Signers:', signersCount)
            
            if (signersCount > 0) {
              // Получаем первую подпись (индексация может начинаться с 0 или 1)
              let signer = null
              try {
                if (typeof signers.Item === 'function') {
                  signer = await signers.Item(1)
                } else if (typeof signers.Item !== 'undefined') {
                  signer = signers.Item
                } else if (signers[0]) {
                  signer = signers[0]
                }
              } catch (itemErr) {
                console.warn('Ошибка получения Item(1):', itemErr)
                // Пробуем индекс 0
                try {
                  if (signers[0]) {
                    signer = signers[0]
                  }
                } catch (e) {
                  // Игнорируем
                }
              }
              
              if (signer) {
                // Получаем сертификат из подписи
                let cert = null
                try {
                  if (typeof signer.Certificate === 'function') {
                    cert = await signer.Certificate()
                  } else if (typeof signer.Certificate !== 'undefined') {
                    cert = signer.Certificate
                  } else if (typeof signer.get_Certificate === 'function') {
                    cert = await signer.get_Certificate()
                  }
                } catch (certErr) {
                  console.warn('Ошибка получения Certificate:', certErr)
                }
                
                if (cert) {
                  // Получаем информацию о сертификате
                  try {
                    if (typeof cert.SubjectName === 'function') {
                      subjectName = await cert.SubjectName() || 'Неизвестно'
                    } else if (typeof cert.SubjectName !== 'undefined') {
                      subjectName = cert.SubjectName || 'Неизвестно'
                    } else if (typeof cert.get_SubjectName === 'function') {
                      subjectName = await cert.get_SubjectName() || 'Неизвестно'
                    }
                    
                    if (typeof cert.IssuerName === 'function') {
                      issuerName = await cert.IssuerName() || 'Неизвестно'
                    } else if (typeof cert.IssuerName !== 'undefined') {
                      issuerName = cert.IssuerName || 'Неизвестно'
                    } else if (typeof cert.get_IssuerName === 'function') {
                      issuerName = await cert.get_IssuerName() || 'Неизвестно'
                    }
                    
                    if (typeof cert.Thumbprint === 'function') {
                      thumbprint = await cert.Thumbprint() || null
                    } else if (typeof cert.Thumbprint !== 'undefined') {
                      thumbprint = cert.Thumbprint || null
                    } else if (typeof cert.get_Thumbprint === 'function') {
                      thumbprint = await cert.get_Thumbprint() || null
                    }
                    
                    console.log('Информация о сертификате получена:', {
                      subjectName,
                      issuerName,
                      thumbprint: thumbprint ? thumbprint.substring(0, 20) + '...' : null
                    })
                    
                    // Проверяем срок действия сертификата
                    try {
                      let validFrom = null
                      let validTo = null
                      
                      if (typeof cert.ValidFromDate === 'function') {
                        validFrom = await cert.ValidFromDate()
                      } else if (typeof cert.ValidFromDate !== 'undefined') {
                        validFrom = cert.ValidFromDate
                      } else if (typeof cert.get_ValidFromDate === 'function') {
                        validFrom = await cert.get_ValidFromDate()
                      }
                      
                      if (typeof cert.ValidToDate === 'function') {
                        validTo = await cert.ValidToDate()
                      } else if (typeof cert.ValidToDate !== 'undefined') {
                        validTo = cert.ValidToDate
                      } else if (typeof cert.get_ValidToDate === 'function') {
                        validTo = await cert.get_ValidToDate()
                      }
                      
                      if (validFrom && validTo) {
                        const now = new Date()
                        const validFromDate = new Date(validFrom)
                        const validToDate = new Date(validTo)
                        
                        if (now < validFromDate) {
                          verifyError = `Сертификат еще не действителен (действителен с ${validFromDate.toLocaleDateString('ru-RU')})`
                          isValid = false
                        } else if (now > validToDate) {
                          verifyError = `Сертификат истек (действителен до ${validToDate.toLocaleDateString('ru-RU')})`
                          isValid = false
                        }
                      }
                    } catch (dateErr) {
                      console.warn('Ошибка проверки дат сертификата:', dateErr.message)
                    }
                  } catch (infoErr) {
                    console.warn('Ошибка получения информации о сертификате:', infoErr)
                  }
                }
              }
            }
          }
        } catch (certErr) {
          console.warn('Не удалось извлечь информацию о сертификате:', certErr)
          // Если Verify() вернул true, но не удалось получить информацию о сертификате,
          // это не критично - подпись все равно действительна
          if (isValid && !verifyError) {
            verifyError = null // Подпись действительна, просто нет информации о сертификате
          }
        }

        if (!isValid && !verifyError) {
          verifyError = 'Подпись недействительна. Возможные причины: данные изменены после подписания, проблема с сертификатом или цепочкой доверия.'
        }
        
      } catch (verifyErr) {
        // Если ошибка возникла при получении информации о сертификате, но Verify() уже выполнился успешно,
        // то подпись действительна, просто нет информации о сертификате
        const errorMsg = String(verifyErr.message || verifyErr).toLowerCase()
        
        // Если это ошибка параметров при доступе к Signers/Certificate, но Verify() уже вернул результат
        if ((errorMsg.includes('parameter') || errorMsg.includes('0x80070057') || errorMsg.includes('incorrect')) && isValid) {
          console.warn('Ошибка при получении информации о сертификате, но подпись действительна:', verifyErr.message)
          verifyError = 'Подпись действительна, но не удалось получить информацию о сертификате: ' + verifyErr.message
        } else {
          // Если это ошибка при самом Verify(), то подпись недействительна
          console.error('Ошибка проверки подписи:', verifyErr)
          isValid = false
          verifyError = verifyErr.message || 'Ошибка при проверке подписи через CryptoPro плагин'
        }
        console.error('Ошибка проверки подписи:', verifyErr)
        isValid = false
        verifyError = verifyErr.message || 'Ошибка при проверке подписи через CryptoPro плагин'
        
        // Анализируем тип ошибки
        const errorMessage = String(verifyErr.message || verifyErr).toLowerCase()
        if (errorMessage.includes('content') && (errorMessage.includes('getter') || errorMessage.includes('readonly'))) {
          verifyError = 'Свойство Content доступно только для чтения. Попробуйте обновить CryptoPro плагин до последней версии.'
        } else if (errorMessage.includes('certificate') || errorMessage.includes('сертификат')) {
          verifyError = 'Проблема с сертификатом: возможно, сертификат не найден или недействителен'
        } else if (errorMessage.includes('signature') || errorMessage.includes('подпись')) {
          verifyError = 'Проблема с подписью: возможно, данные были изменены после подписания'
        } else if (errorMessage.includes('parse') || errorMessage.includes('парс')) {
          verifyError = 'Ошибка парсинга XML: проверьте корректность формата документа'
        }
      }

      signatureResults.push({
        index: i + 1,
        isValid: isValid,
        subjectName: subjectName,
        issuerName: issuerName,
        thumbprint: thumbprint,
        error: verifyError || null
      })

      if (!isValid) {
        allValid = false
      }
    }

    console.log('\n=== РЕЗУЛЬТАТ ПРОВЕРКИ ===')
    console.log('Общий результат:', allValid ? '✓ Все подписи действительны' : '✗ Обнаружены недействительные подписи')
    console.log('Всего подписей:', signatures.length)
    signatureResults.forEach((result, idx) => {
      console.log(`Подпись ${idx + 1}:`, result.isValid ? '✓ Действительна' : '✗ Недействительна')
      if (result.error) {
        console.log(`  Ошибка: ${result.error}`)
      }
    })
    console.log('=== КОНЕЦ ПРОВЕРКИ ===\n')

    return {
      isValid: allValid,
      signatures: signatureResults,
      totalSignatures: signatures.length
    }
  } catch (error) {
    console.error('\n=== ОШИБКА ПРОВЕРКИ ПОДПИСИ ===')
    console.error('Ошибка:', error)
    console.error('Стек ошибки:', error.stack)
    console.error('=== КОНЕЦ ОШИБКИ ===\n')
    throw new Error(`Не удалось проверить подпись XML: ${error.message}`)
  }
}

/**
 * Шифрует XML документ через CryptoPro плагин
 * @param {string} xmlString - XML документ для шифрования
 * @param {Array<Object>} recipientCertificates - Массив сертификатов получателей
 * @param {Object} options - Опции шифрования
 * @returns {Promise<string>} - Зашифрованный XML документ
 */
export async function encryptXml(xmlString, recipientCertificates, options = {}) {
  try {
    if (!window.cadesplugin || typeof window.cadesplugin.CreateObjectAsync !== 'function') {
      throw new Error('CryptoPro плагин не доступен для шифрования')
    }

    if (!recipientCertificates || recipientCertificates.length === 0) {
      throw new Error('Необходимо указать хотя бы один сертификат получателя')
    }

    console.log('Начало шифрования XML, получателей:', recipientCertificates.length)

    // Пробуем использовать CAdESCOM.EncryptedData для шифрования
    let encryptedDataObj
    try {
      encryptedDataObj = await window.cadesplugin.CreateObjectAsync('CAdESCOM.EncryptedData')
      console.log('CAdESCOM.EncryptedData создан успешно')
    } catch (e) {
      console.warn('Не удалось создать CAdESCOM.EncryptedData, пробуем SignedXML:', e)
      // Если EncryptedData недоступен, используем SignedXML
      encryptedDataObj = await window.cadesplugin.CreateObjectAsync('CAdESCOM.SignedXML')
    }
    
    // Получаем коллекцию получателей
    let recipients = null
    try {
      recipients = encryptedDataObj.Recipients
      console.log('Recipients получен:', recipients ? 'успешно' : 'undefined')
    } catch (e) {
      console.warn('Не удалось получить Recipients:', e)
    }
    
    // Если Recipients недоступен, пробуем альтернативный подход
    if (!recipients) {
      throw new Error('Коллекция получателей недоступна. Объект не поддерживает свойство Recipients.')
    }
    
    // Проверяем, что recipients имеет метод Add
    if (typeof recipients.Add !== 'function') {
      throw new Error('Коллекция получателей не имеет метода Add. Тип: ' + typeof recipients.Add)
    }
    
    // Получаем и добавляем сертификаты получателей
    const recipientCerts = []
    for (const cert of recipientCertificates) {
      if (!cert.thumbprint) {
        throw new Error('Сертификат получателя должен содержать thumbprint')
      }
      
      try {
        // Получаем сертификат - пробуем использовать объект из certificate.certificate, если доступен
        let recipientCert = null
        
        // Способ 1: используем объект сертификата напрямую, если он есть
        if (cert.certificate) {
          recipientCert = cert.certificate
          console.log('Используется объект сертификата из certificate.certificate')
        } else {
          // Способ 2: через getCurrentCadesCert
          try {
            recipientCert = await getCurrentCadesCert(cert.thumbprint)
            console.log('Сертификат получен через getCurrentCadesCert')
          } catch (e1) {
            console.warn('getCurrentCadesCert не сработал, пробуем getCert:', e1)
            // Способ 3: через getCert
            try {
              recipientCert = await getCert(cert.thumbprint)
              console.log('Сертификат получен через getCert')
            } catch (e2) {
              console.warn('getCert не сработал, пробуем напрямую через API:', e2)
              // Способ 4: напрямую через API
              try {
                const api = await initPlugin()
                if (api && typeof api.getCert === 'function') {
                  recipientCert = await api.getCert(cert.thumbprint)
                  console.log('Сертификат получен через API.getCert')
                }
              } catch (e3) {
                throw new Error(`Все способы получения сертификата не удались: ${e1.message}, ${e2.message}, ${e3.message}`)
              }
            }
          }
        }
        
        console.log('Получен сертификат получателя для thumbprint:', cert.thumbprint.substring(0, 10) + '...', recipientCert ? 'успешно' : 'не найден')
        
        if (recipientCert) {
          recipientCerts.push(recipientCert)
        } else {
          throw new Error('Не удалось получить сертификат по thumbprint: ' + cert.thumbprint)
        }
      } catch (certErr) {
        console.error('Ошибка получения сертификата получателя:', certErr)
        throw new Error(`Не удалось получить сертификат получателя: ${certErr.message}`)
      }
    }
    
    // Добавляем все сертификаты в коллекцию
    for (const recipientCert of recipientCerts) {
      try {
        recipients.Add(recipientCert)
        console.log('Сертификат добавлен в коллекцию получателей')
      } catch (addErr) {
        console.error('Ошибка добавления сертификата в коллекцию:', addErr)
        throw new Error(`Не удалось добавить сертификат в коллекцию получателей: ${addErr.message}`)
      }
    }

    // Выполняем шифрование
    console.log('Вызов метода Encrypt...')
    let encryptedXML
    try {
      // Пробуем вызвать Encrypt с XML как параметром
      encryptedXML = await encryptedDataObj.Encrypt(xmlString)
    } catch (e) {
      // Если не сработало, пробуем без параметров
      console.log('Попытка Encrypt с параметром не удалась, пробуем без параметра...')
      try {
        // Устанавливаем Content, если доступен
        if (typeof encryptedDataObj.SetContent === 'function') {
          await encryptedDataObj.SetContent(xmlString)
        }
        encryptedXML = await encryptedDataObj.Encrypt()
      } catch (e2) {
        throw new Error(`Не удалось выполнить шифрование: ${e.message || e2.message}`)
      }
    }
    
    console.log('Шифрование XML завершено успешно')
    return encryptedXML
  } catch (error) {
    console.error('Ошибка шифрования XML:', error)
    throw new Error(`Не удалось зашифровать XML: ${error.message}`)
  }
}

/**
 * Расшифровывает XML документ через CryptoPro плагин
 * @param {string} encryptedXMLString - Зашифрованный XML документ
 * @param {Object} certificate - Сертификат для расшифровки (должен содержать thumbprint)
 * @returns {Promise<string>} - Расшифрованный XML документ
 */
export async function decryptXml(encryptedXMLString, certificate) {
  try {
    if (!window.cadesplugin || typeof window.cadesplugin.CreateObjectAsync !== 'function') {
      throw new Error('CryptoPro плагин не доступен для расшифровки')
    }

    if (!certificate || !certificate.thumbprint) {
      throw new Error('Необходимо указать сертификат с thumbprint для расшифровки')
    }

    console.log('Начало расшифровки XML')

    // Создаем объект для расшифровки
    const signedXmlObj = await window.cadesplugin.CreateObjectAsync('CAdESCOM.SignedXML')
    
    // Получаем сертификат для расшифровки
    const decryptCert = await getCurrentCadesCert(certificate.thumbprint)
    
    // Выполняем расшифровку, передавая зашифрованный XML и сертификат
    const decryptedXML = await signedXmlObj.Decrypt(encryptedXMLString, decryptCert)
    
    console.log('Расшифровка XML завершена успешно')
    return decryptedXML
  } catch (error) {
    console.error('Ошибка расшифровки XML:', error)
    throw new Error(`Не удалось расшифровать XML: ${error.message}`)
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
  verifyXmlSignature,
  encryptXml,
  decryptXml
}
