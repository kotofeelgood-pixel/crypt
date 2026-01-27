import cadesplugin from 'crypto-pro-cadesplugin'

// Кэш для API плагина
let pluginApi = null

/**
 * Инициализирует плагин через crypto-pro-cadesplugin
 * ОБХОДНОЙ ПУТЬ: Используем CertificatesApi напрямую, если пакет не работает
 * @returns {Promise<Object>} - API объект плагина
 */
export async function initPlugin() {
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

