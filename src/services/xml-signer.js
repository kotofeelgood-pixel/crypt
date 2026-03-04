/**
 * Сервис для подписания XML документов
 * Использует ТОЛЬКО crypto-pro-cadesplugin
 * Реализует требования раздела 4 спецификации ЭЛН МО v 2.0
 */

import { signXml, verifyXmlSignature } from '@/lib/cryptopro-sign'
import { verifyXMLSignatureViaDSS } from './dss-api'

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
 * @param {Object} options - Опции проверки
 * @param {string} options.method - Метод проверки: 'local' (по умолчанию) или 'dss-api'
 * @param {string} options.filename - Имя файла для DSS API (по умолчанию 'signed-document.xml')
 * @returns {Promise<Object>} - Результат проверки с информацией о подписях
 */
export async function verifyXMLSignature(signedXMLString, options = {}) {
  try {
    if (!signedXMLString || typeof signedXMLString !== 'string') {
      throw new Error('Необходимо указать подписанный XML документ')
    }

    const method = options.method || 'local'

    if (method === 'dss-api') {
      // Проверка через облачный сервис CryptoPro DSS
      console.log('Проверка подписи через DSS API...')
      const filename = options.filename || 'signed-document.xml'
      const result = await verifyXMLSignatureViaDSS(signedXMLString, filename, options)
      return result
    } else {
      // Локальная проверка через CryptoPro плагин (см. документацию:
      // https://docs.cryptopro.ru/cades/plugin/plugin-activation)
      const result = await verifyXmlSignature(signedXMLString)
      return result
    }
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

/**
 * Подписывает SOAP XML и добавляет блок PersonalSignature внутрь
 * SenderProvidedRequestData, используя CryptoPro через signXml.
 *
 * Алгоритм:
 * 1. Подписываем весь исходный XML через signXml (enveloped подпись).
 * 2. Из подписанного XML извлекаем первый узел ds:Signature.
 * 3. Создаем в исходном (неподписанном) XML элемент PersonalSignature
 *    в пространстве имен СМЭВ и вкладываем внутрь извлеченный ds:Signature.
 * 4. Возвращаем получившийся XML как строку.
 *
 * @param {string} xmlString - исходный SOAP XML (без PersonalSignature)
 * @param {Object} certificate - сертификат с thumbprint
 * @param {Object} options - опции (зарезервировано на будущее)
 * @returns {Promise<string>} - XML с добавленным PersonalSignature
 */
export async function signXMLWithPersonalSignature(xmlString, certificate, options = {}) {
  try {
    if (!xmlString || xmlString.trim() === '') {
      throw new Error('XML документ пустой')
    }

    if (!certificate || !certificate.thumbprint) {
      throw new Error('Необходимо указать сертификат с thumbprint')
    }

    // 1. Подписываем весь XML через CryptoPro (enveloped подпись)
    const signedXMLString = await signXml(certificate.thumbprint, xmlString, 0)

    // 2. Разбираем исходный и подписанный XML
    const parser = new DOMParser()
    const unsignedDoc = parser.parseFromString(xmlString, 'text/xml')
    const signedDoc = parser.parseFromString(signedXMLString, 'text/xml')

    const parseErrorUnsigned = unsignedDoc.querySelector('parsererror')
    if (parseErrorUnsigned) {
      throw new Error('Ошибка парсинга исходного XML: ' + parseErrorUnsigned.textContent)
    }

    const parseErrorSigned = signedDoc.querySelector('parsererror')
    if (parseErrorSigned) {
      throw new Error('Ошибка парсинга подписанного XML: ' + parseErrorSigned.textContent)
    }

    // 3. Ищем первый узел Signature в подписанном документе
    const dsNamespace = 'http://www.w3.org/2000/09/xmldsig#'
    let signatureNode = signedDoc.getElementsByTagNameNS(dsNamespace, 'Signature')[0]
    if (!signatureNode) {
      signatureNode = signedDoc.getElementsByTagName('Signature')[0]
    }

    if (!signatureNode) {
      throw new Error('В подписанном XML не найден элемент Signature')
    }

    // 4. Ищем SenderProvidedRequestData в исходном документе
    const smevTypesNamespace = 'urn://x-artefacts-smev-gov-ru/services/message-exchange/types/1.2'
    let senderProvidedNode = unsignedDoc.getElementsByTagNameNS(
      smevTypesNamespace,
      'SenderProvidedRequestData'
    )[0]

    if (!senderProvidedNode) {
      // fallback на поиск по имени тега без учета пространства имен
      const candidates = unsignedDoc.getElementsByTagName('SenderProvidedRequestData')
      if (candidates && candidates.length > 0) {
        senderProvidedNode = candidates[0]
      }
    }

    if (!senderProvidedNode) {
      throw new Error('В XML не найден элемент SenderProvidedRequestData')
    }

    // 5. Создаем элемент PersonalSignature в нужном пространстве имен
    // Используем локальное имя без префикса, чтобы при сериализации
    // структура была максимально близка к образцу podisaniys.xml
    const personalSignatureEl = unsignedDoc.createElementNS(smevTypesNamespace, 'PersonalSignature')
    // Явно указываем xmlns, чтобы получить вид:
    // <PersonalSignature xmlns="urn://x-artefacts-smev-gov-ru/services/message-exchange/types/1.2">
    personalSignatureEl.setAttribute('xmlns', smevTypesNamespace)

    // 6. Создаем новый элемент ds:Signature и копируем в него содержимое
    const dsSignatureEl = unsignedDoc.createElementNS(dsNamespace, 'ds:Signature')

    // Копируем атрибуты исходного Signature
    if (signatureNode.attributes) {
      for (let i = 0; i < signatureNode.attributes.length; i += 1) {
        const attr = signatureNode.attributes[i]
        dsSignatureEl.setAttribute(attr.name, attr.value)
      }
    }

    // Копируем всех детей (SignedInfo, SignatureValue, KeyInfo и т.д.)
    let child = signatureNode.firstChild
    while (child) {
      dsSignatureEl.appendChild(unsignedDoc.importNode(child, true))
      child = child.nextSibling
    }

    // Добавляем xmlns:ds, чтобы структура совпадала с podisaniys.xml
    dsSignatureEl.setAttribute('xmlns:ds', dsNamespace)

    personalSignatureEl.appendChild(dsSignatureEl)

    // 7. Добавляем PersonalSignature внутрь SenderProvidedRequestData
    senderProvidedNode.appendChild(personalSignatureEl)

    // 8. Сериализуем результат в строку
    const serializer = new XMLSerializer()
    const resultXml = serializer.serializeToString(unsignedDoc)

    return resultXml
  } catch (error) {
    console.error('Ошибка подписания XML с PersonalSignature:', error)
    console.error('Стек ошибки:', error.stack)
    throw new Error(`Не удалось подписать XML с PersonalSignature: ${error.message}`)
  }
}

export default {
  signXML,
  verifyXMLSignature,
  signXMLWithXAdES,
  signXMLWithPersonalSignature
}
