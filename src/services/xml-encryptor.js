/**
 * Сервис для шифрования XML документов
 * ВАЖНО: crypto-pro-cadesplugin не поддерживает шифрование XML
 * Эти функции оставлены для совместимости, но требуют нативного доступа к плагину
 * Реализует требования раздела 5 спецификации ЭЛН МО v 2.0
 */

import { signXML } from '@/services/xml-signer'

/**
 * Шифрует XML документ
 * ВАЖНО: crypto-pro-cadesplugin не поддерживает шифрование XML
 * @param {string} xmlString - XML документ в виде строки
 * @param {Array<Object>} recipientCertificates - Массив сертификатов получателей
 * @param {Object} options - Опции шифрования
 * @returns {Promise<string>} - Зашифрованный XML документ
 */
export async function encryptXML(xmlString, recipientCertificates, options = {}) {
  throw new Error('Шифрование XML не поддерживается через crypto-pro-cadesplugin. Используйте нативный доступ к плагину для этой операции.')
}

/**
 * Расшифровывает XML документ
 * ВАЖНО: crypto-pro-cadesplugin не поддерживает расшифровку XML
 * @param {string} encryptedXMLString - Зашифрованный XML документ
 * @param {Object} certificate - Сертификат для расшифровки (личный сертификат получателя)
 * @returns {Promise<string>} - Расшифрованный XML документ
 */
export async function decryptXML(encryptedXMLString, certificate) {
  throw new Error('Расшифровка XML не поддерживается через crypto-pro-cadesplugin. Используйте нативный доступ к плагину для этой операции.')
}

/**
 * Шифрует и подписывает XML документ
 * @param {string} xmlString - XML документ
 * @param {Object} signerCertificate - Сертификат для подписания
 * @param {Array<Object>} recipientCertificates - Массив сертификатов получателей
 * @param {Object} options - Опции шифрования и подписания
 * @returns {Promise<string>} - Зашифрованный и подписанный XML
 */
export async function signAndEncryptXML(xmlString, signerCertificate, recipientCertificates, options = {}) {
  try {
    // Сначала подписываем (это поддерживается)
    const signedXML = await signXML(xmlString, signerCertificate, options.signingOptions || {})

    // Шифрование не поддерживается через пакет
    throw new Error('Шифрование XML не поддерживается через crypto-pro-cadesplugin. Используйте нативный доступ к плагину для этой операции.')
  } catch (error) {
    console.error('Ошибка подписания и шифрования XML:', error)
    throw error
  }
}

/**
 * Расшифровывает и проверяет подпись XML документа
 * @param {string} encryptedXMLString - Зашифрованный XML документ
 * @param {Object} certificate - Сертификат для расшифровки
 * @returns {Promise<Object>} - Результат расшифровки и проверки подписи
 */
export async function decryptAndVerifyXML(encryptedXMLString, certificate) {
  throw new Error('Расшифровка и проверка подписи XML не поддерживается через crypto-pro-cadesplugin. Используйте нативный доступ к плагину для этой операции.')
}

export default {
  encryptXML,
  decryptXML,
  signAndEncryptXML,
  decryptAndVerifyXML
}
