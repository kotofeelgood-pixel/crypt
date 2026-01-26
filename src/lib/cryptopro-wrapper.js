/**
 * Обертка для работы с CryptoPro CAdES Browser Plugin
 * Использует ТОЛЬКО crypto-pro-cadesplugin, без нативных методов
 */

import cadesplugin from 'crypto-pro-cadesplugin'

// Кэш для API плагина
let pluginApi = null

/**
 * Инициализирует плагин через crypto-pro-cadesplugin
 * @returns {Promise<Object>} - API объект плагина
 */
async function initPlugin() {
  if (pluginApi) {
    return pluginApi
  }

  try {
    // Детальная диагностика перед инициализацией
    console.log('=== Диагностика перед инициализацией ===')
    console.log('window.cadesplugin:', window.cadesplugin)
    console.log('window.cadesplugin type:', typeof window.cadesplugin)
    console.log('window.cadesplugin instanceof Promise:', window.cadesplugin instanceof Promise)
    console.log('window.cadesplugin_async:', window.cadesplugin_async)
    
    // Если window.cadesplugin - Promise, проверяем его разрешение
    if (window.cadesplugin instanceof Promise) {
      try {
        const resolved = await Promise.race([
          window.cadesplugin,
          new Promise((_, reject) => setTimeout(() => reject(new Error('Timeout')), 3000))
        ])
        console.log('window.cadesplugin разрешился:', resolved)
        console.log('resolved type:', typeof resolved)
        console.log('resolved === undefined:', resolved === undefined)
        if (resolved !== undefined) {
          console.log('resolved имеет CreateObjectAsync:', typeof resolved.CreateObjectAsync === 'function')
        }
        
        if (resolved === undefined) {
          throw new Error('Расширение CryptoPro не установлено или не работает. Установите расширение "CryptoPro Extension for CAdES Browser Plug-in" из Chrome Web Store или Opera Add-ons.')
        }
      } catch (e) {
        if (e.message.includes('Расширение')) {
          throw e
        }
        console.warn('Ошибка при проверке window.cadesplugin Promise:', e)
      }
    }
    
    console.log('Инициализация crypto-pro-cadesplugin...')
    
    // Инициализируем плагин через crypto-pro-cadesplugin
    // Пакет сам обрабатывает ожидание window.cadesplugin
    pluginApi = await cadesplugin
    
    console.log('cadesplugin разрешился:', pluginApi)
    console.log('pluginApi type:', typeof pluginApi)
    console.log('pluginApi keys:', pluginApi ? Object.keys(pluginApi) : 'null')
    
    if (!pluginApi) {
      throw new Error('Не удалось инициализировать CryptoPro плагин через crypto-pro-cadesplugin')
    }
    
    // Проверяем доступные методы
    const availableMethods = Object.keys(pluginApi).filter(key => typeof pluginApi[key] === 'function')
    console.log('Доступные методы в pluginApi:', availableMethods)
    
    // Проверяем, что API имеет необходимые методы
    if (typeof pluginApi.getCertsList !== 'function') {
      console.error('Метод getCertsList отсутствует!')
      console.error('Доступные методы:', availableMethods)
      throw new Error('API плагина не содержит метод getCertsList. Возможно, плагин не полностью инициализирован.')
    }

    // Вызываем about() для диагностики - проверяем, что видит плагин
    try {
      if (typeof pluginApi.about === 'function') {
        console.log('Вызов about()...')
        const pluginInfo = await pluginApi.about()
        console.log('Информация о плагине (about()):', pluginInfo)
        console.log('about() type:', typeof pluginInfo)
        if (pluginInfo && typeof pluginInfo === 'object') {
          console.log('about() keys:', Object.keys(pluginInfo))
        }
      } else {
        console.warn('Метод about() недоступен в API плагина')
      }
    } catch (error) {
      console.error('Ошибка при вызове about():', error)
      console.error('Ошибка about() stack:', error.stack)
    }

    console.log('CryptoPro плагин успешно инициализирован через crypto-pro-cadesplugin')
    return pluginApi
  } catch (error) {
    console.error('Ошибка инициализации плагина:', error)
    
    // Проверяем, разрешился ли Promise с undefined (расширение не загружено)
    if (window.cadesplugin instanceof Promise) {
      try {
        const resolved = await Promise.race([
          window.cadesplugin,
          new Promise((_, reject) => setTimeout(() => reject(new Error('Timeout')), 2000))
        ])
        
        if (resolved === undefined) {
          throw new Error('Расширение CryptoPro не установлено или не работает. Установите расширение "CryptoPro Extension for CAdES Browser Plug-in" из Chrome Web Store или Opera Add-ons.')
        }
      } catch (e) {
        if (e.message.includes('Расширение')) {
          throw e
        }
      }
    }
    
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

    // Даем время на загрузку скрипта
    if (!window.cadesplugin && !window.cadesplugin_async) {
      console.log('Ожидание загрузки скрипта плагина...')
      for (let i = 0; i < 30; i++) {
        await new Promise(resolve => setTimeout(resolve, 300))
        if (window.cadesplugin || window.cadesplugin_async) {
          console.log('Скрипт плагина обнаружен после', (i + 1) * 300, 'мс')
          break
        }
      }
    }

    // Пытаемся инициализировать плагин через пакет
    await initPlugin()
    
    return true
  } catch (error) {
    console.error('Ошибка проверки плагина CryptoPro:', error)
    
    // Проверяем специфические ошибки
    if (error.message.includes('Расширение')) {
      throw error
    }
    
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
        
        return {
          index: index + 1,
          subjectName: ownerName,
          issuerName: friendlyIssuerInfo.find(el => el.value === 'Владелец')?.text || 
                     friendlyIssuerInfo.find(el => el.value === 'CN')?.text ||
                     cert.issuerInfo ||
                     'Неизвестно',
          thumbprint: cert.thumbprint,
          validFrom: friendlyValidPeriod?.from?.date || null,
          validTo: friendlyValidPeriod?.to?.date || null,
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
    
    if (error.message.includes('Расширение')) {
      throw error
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
    const api = await initPlugin()
    
    if (!api || typeof api.signXml !== 'function') {
      throw new Error('Метод signXml() недоступен')
    }
    
    return await api.signXml(thumbprint, xmlString, signatureType)
  } catch (error) {
    console.error('Ошибка подписания XML:', error)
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

export default {
  checkPluginAvailable,
  getPluginInfo,
  getCertificates,
  getCert,
  getCurrentCadesCert,
  signXml,
  signBase64
}
