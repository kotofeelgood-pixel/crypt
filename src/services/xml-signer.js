/**
 * Сервис для подписания XML документов
 * Использует ТОЛЬКО crypto-pro-cadesplugin
 * Реализует требования раздела 4 спецификации ЭЛН МО v 2.0
 */

import { signXml } from '@/lib/cryptopro-wrapper'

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
 * Проверяет подпись XML документа
 * ВАЖНО: crypto-pro-cadesplugin не предоставляет метод проверки подписи
 * Эта функция оставлена для совместимости, но требует нативного доступа к плагину
 * @param {string} signedXMLString - Подписанный XML документ
 * @returns {Promise<Object>} - Результат проверки
 */
export async function verifyXMLSignature(signedXMLString) {
  throw new Error('Проверка подписи XML не поддерживается через crypto-pro-cadesplugin. Используйте нативный доступ к плагину для этой операции.')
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
    if (!certificate || !certificate.thumbprint) {
      throw new Error('Необходимо указать сертификат с thumbprint')
    }

    // Используем XAdES формат (signatureType = 1)
    const signedXMLString = await signXml(certificate.thumbprint, xmlString, 1)

    return signedXMLString
  } catch (error) {
    console.error('Ошибка подписания XML с XAdES:', error)
    throw new Error(`Не удалось подписать XML с XAdES: ${error.message}`)
  }
}

export default {
  signXML,
  verifyXMLSignature,
  signXMLWithXAdES
}
