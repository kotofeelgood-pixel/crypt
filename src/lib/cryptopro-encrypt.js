import { initPlugin } from './cryptopro-init'
import { getCert, getCurrentCadesCert } from './cryptopro-certificates'

/**
 * Шифрует XML документ через CryptoPro плагин
 * @param {string} xmlString - XML документ для шифрования
 * @param {Array<Object>} recipientCertificates - Массив сертификатов получателей
 * @param {Object} options - Опции шифрования
 * @returns {Promise<string>} - Зашифрованный XML документ
 */
export async function encryptXml(xmlString, recipientCertificates, options = {}) {
  try {
    // Получаем ссылку на плагин согласно документации
    const cadesplugin = window.cadesplugin
    
    if (!cadesplugin || typeof cadesplugin.CreateObjectAsync !== 'function') {
      throw new Error('CryptoPro плагин не доступен для шифрования')
    }

    if (!recipientCertificates || recipientCertificates.length === 0) {
      throw new Error('Необходимо указать хотя бы один сертификат получателя')
    }

    console.log('Начало шифрования XML, получателей:', recipientCertificates.length)

    // Пробуем использовать CAdESCOM.EncryptedData для шифрования
    let encryptedDataObj
    try {
      encryptedDataObj = await cadesplugin.CreateObjectAsync('CAdESCOM.EncryptedData')
      console.log('CAdESCOM.EncryptedData создан успешно')
    } catch (e) {
      console.warn('Не удалось создать CAdESCOM.EncryptedData, пробуем SignedXML:', e)
      // Если EncryptedData недоступен, используем SignedXML
      encryptedDataObj = await cadesplugin.CreateObjectAsync('CAdESCOM.SignedXML')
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
    // Получаем ссылку на плагин согласно документации
    const cadesplugin = window.cadesplugin
    
    if (!cadesplugin || typeof cadesplugin.CreateObjectAsync !== 'function') {
      throw new Error('CryptoPro плагин не доступен для расшифровки')
    }

    if (!certificate || !certificate.thumbprint) {
      throw new Error('Необходимо указать сертификат с thumbprint для расшифровки')
    }

    console.log('Начало расшифровки XML')

    // Создаем объект для расшифровки
    const signedXmlObj = await cadesplugin.CreateObjectAsync('CAdESCOM.SignedXML')
    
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

