/**
 * Сервис для шифрования XML документов
 * Реализует требования раздела 5 спецификации ЭЛН МО v 2.0
 */

import { signXML } from '@/services/xml-signer'
import { encryptXml, decryptXml } from '@/lib/cryptopro-encrypt'

/**
 * Шифрует XML документ через CryptoPro плагин
 * @param {string} xmlString - XML документ в виде строки
 * @param {Array<Object>} recipientCertificates - Массив сертификатов получателей
 * @param {Object} options - Опции шифрования
 * @returns {Promise<string>} - Зашифрованный XML документ
 */
export async function encryptXML(xmlString, recipientCertificates, options = {}) {
  try {
    if (!xmlString || xmlString.trim() === '') {
      throw new Error('XML документ не может быть пустым')
    }

    if (!recipientCertificates || recipientCertificates.length === 0) {
      throw new Error('Необходимо указать хотя бы один сертификат получателя')
    }

    console.log('Шифрование XML через CryptoPro...')
    const encryptedXML = await encryptXml(xmlString, recipientCertificates, options)
    console.log('Шифрование завершено успешно')
    
    return encryptedXML
  } catch (error) {
    console.error('Ошибка шифрования XML:', error)
    throw new Error(`Не удалось зашифровать XML: ${error.message}`)
  }
}

/**
 * Расшифровывает XML документ через CryptoPro плагин
 * @param {string} encryptedXMLString - Зашифрованный XML документ
 * @param {Object} certificate - Сертификат для расшифровки (личный сертификат получателя)
 * @returns {Promise<string>} - Расшифрованный XML документ
 */
export async function decryptXML(encryptedXMLString, certificate) {
  try {
    if (!encryptedXMLString || encryptedXMLString.trim() === '') {
      throw new Error('Зашифрованный XML документ не может быть пустым')
    }

    if (!certificate || !certificate.thumbprint) {
      throw new Error('Необходимо указать сертификат с thumbprint для расшифровки')
    }

    console.log('Расшифровка XML через CryptoPro...')
    const decryptedXML = await decryptXml(encryptedXMLString, certificate)
    console.log('Расшифровка завершена успешно')
    
    return decryptedXML
  } catch (error) {
    console.error('Ошибка расшифровки XML:', error)
    throw new Error(`Не удалось расшифровать XML: ${error.message}`)
  }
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
