/**
 * Сервис для подписания XML документов
 * Использует ТОЛЬКО crypto-pro-cadesplugin
 * Реализует требования раздела 4 спецификации ЭЛН МО v 2.0
 */

import { signXml, verifyXmlSignature } from '@/lib/cryptopro-wrapper'

/**
 * Подписывает XML документ через crypto-pro-cadesplugin
 * @param {string} xmlString - XML документ в виде строки
 * @param {Object} certificate - Сертификат для подписания (должен содержать thumbprint)
 * @param {Object} options - Опции подписания
 * @returns {Promise<string>} - Подписанный XML документ
 */
export async function signXML(xmlString, certificate, options = {}) {
  try {
    if (!certificate || !certificate.thumbprint) {
      throw new Error('Необходимо указать сертификат с thumbprint')
    }

    // Используем тип подписи из опций (0 = XMLDSIG, 1 = XAdES)
    const signatureType = options.signatureType !== undefined ? options.signatureType : 0

    // Подписываем через crypto-pro-cadesplugin
    const signedXMLString = await signXml(certificate.thumbprint, xmlString, signatureType)

    return signedXMLString
  } catch (error) {
    console.error('Ошибка подписания XML:', error)
    throw new Error(`Не удалось подписать XML: ${error.message}`)
  }
}

/**
 * Проверяет подпись XML документа.
 *
 * @param {string} signedXMLString - Подписанный XML документ
 * @returns {Promise<Object>} - Результат проверки с информацией о подписях
 */
export async function verifyXMLSignature(signedXMLString) {
  try {
    if (!signedXMLString || typeof signedXMLString !== 'string') {
      throw new Error('Необходимо указать подписанный XML документ')
    }

    // Локальная проверка через CryptoPro плагин (см. документацию:
    // https://docs.cryptopro.ru/cades/plugin/plugin-activation)
    const result = await verifyXmlSignature(signedXMLString)
    return result
  } catch (error) {
    console.error('Ошибка проверки подписи XML:', error)
    throw new Error(`Не удалось проверить подпись XML: ${error.message}`)
  }
}

/**
 * Создает подписанный XML с использованием XAdES через crypto-pro-cadesplugin
 * @param {string} xmlString - XML документ
 * @param {Object} certificate - Сертификат для подписания (должен содержать thumbprint)
 * @param {Object} options - Опции подписания
 * @returns {Promise<string>}
 */
export async function signXMLWithXAdES(xmlString, certificate, options = {}) {
  try {
    console.log('signXMLWithXAdES вызван')
    
    if (!xmlString || xmlString.trim() === '') {
      throw new Error('XML документ пустой')
    }
    
    if (!certificate || !certificate.thumbprint) {
      throw new Error('Необходимо указать сертификат с thumbprint')
    }

    console.log('Подписание XAdES с thumbprint:', certificate.thumbprint)
    
    // Используем XAdES формат (signatureType = 1)
    const signedXMLString = await signXml(certificate.thumbprint, xmlString, 1)
    
    console.log('XAdES подписание завершено успешно')

    return signedXMLString
  } catch (error) {
    console.error('Ошибка подписания XML с XAdES:', error)
    console.error('Стек ошибки:', error.stack)
    throw new Error(`Не удалось подписать XML с XAdES: ${error.message}`)
  }
}

export default {
  signXML,
  verifyXMLSignature,
  signXMLWithXAdES
}
