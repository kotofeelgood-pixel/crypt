/**
 * Composable для работы с CryptoPro в Vue 3
 * Предоставляет реактивные методы для подписания и шифрования XML
 * и подписи файлов по File API (см. документацию CryptoPro:
 * https://docs.cryptopro.ru/cades/plugin/plugin-samples/plugin-samples-fileapi)
 */

import { ref, computed } from 'vue'
import { checkPluginAvailable, getPluginInfo } from '@/lib/cryptopro-init'
import { getCertificates } from '@/lib/cryptopro-certificates'
import { signBase64 } from '@/lib/cryptopro-sign'
import {
  signXML,
  verifyXMLSignature as verifyXMLSignatureService,
  signXMLWithXAdES,
  signXMLWithPersonalSignature
} from '@/services/xml-signer'
import { encryptXML, decryptXML, signAndEncryptXML, decryptAndVerifyXML } from '@/services/xml-encryptor'

export function useCryptoPro() {
  const isPluginAvailable = ref(false)
  const isLoading = ref(false)
  const error = ref(null)
  const certificates = ref([])
  const selectedCertificate = ref(null)

  /**
   * Инициализация и проверка доступности плагина
   */
  const init = async () => {
    try {
      isLoading.value = true
      error.value = null

      console.log('Начало инициализации CryptoPro...')
      const available = await checkPluginAvailable()
      isPluginAvailable.value = available

      if (available) {
        console.log('Плагин доступен, загрузка сертификатов...')
        
        // Пытаемся получить информацию о плагине через about()
        try {
          const pluginInfo = await getPluginInfo()
          console.log('Детальная информация о плагине:', pluginInfo)
        } catch (err) {
          console.warn('Не удалось получить информацию о плагине:', err)
        }
        
        await loadCertificates()
        console.log('Инициализация завершена успешно')
      } else {
        // Формируем детальное сообщение об ошибке
        let errorMsg = 'CryptoPro плагин не инициализирован.\n\n'
        
        if (!window.cadesplugin && !window.cadesplugin_async) {
          errorMsg += 'Скрипт плагина не загружен. Проверьте:\n'
          errorMsg += '1. Загружен ли скрипт cadesplugin_api.js\n'
          errorMsg += '2. Установлено ли расширение "CryptoPro Extension for CAdES Browser Plug-in"\n'
          errorMsg += '3. Включено ли расширение в настройках браузера\n'
        } else if (window.cadesplugin instanceof Promise) {
          try {
            const resolved = await Promise.race([
              window.cadesplugin,
              new Promise((_, reject) => setTimeout(() => reject(new Error('Timeout')), 2000))
            ])
            if (resolved === undefined) {
              errorMsg += 'Расширение CryptoPro не загружено. Установите и включите расширение в браузере.'
            }
          } catch (e) {
            errorMsg += 'Ошибка инициализации расширения.'
          }
        } else {
          errorMsg += 'Перезагрузите страницу (Ctrl+Shift+R или Cmd+Shift+R) и убедитесь, что расширение CryptoPro включено.'
        }
        
        error.value = errorMsg
      }
    } catch (err) {
      error.value = err.message || 'Ошибка инициализации CryptoPro'
      console.error('Ошибка инициализации:', err)
      isPluginAvailable.value = false
    } finally {
      isLoading.value = false
    }
  }

  /**
   * Сохраняет выбранный сертификат по умолчанию в localStorage
   */
  const saveDefaultCertificate = (certificate) => {
    if (certificate && certificate.thumbprint) {
      try {
        localStorage.setItem('cryptopro_default_certificate', certificate.thumbprint)
        console.log('Сертификат по умолчанию сохранен:', certificate.thumbprint.substring(0, 20) + '...')
      } catch (err) {
        console.warn('Не удалось сохранить сертификат по умолчанию:', err)
      }
    }
  }

  /**
   * Загружает сохраненный сертификат по умолчанию из localStorage
   */
  const loadDefaultCertificate = () => {
    try {
      const savedThumbprint = localStorage.getItem('cryptopro_default_certificate')
      return savedThumbprint
    } catch (err) {
      console.warn('Не удалось загрузить сертификат по умолчанию:', err)
      return null
    }
  }

  /**
   * Загрузка списка сертификатов
   */
  const loadCertificates = async (storeLocation = 'CurrentUser', storeName = 'My') => {
    try {
      isLoading.value = true
      error.value = null

      const certs = await getCertificates(storeLocation, storeName)
      certificates.value = certs

      if (certs.length > 0) {
        // Пытаемся загрузить сохраненный сертификат по умолчанию
        const savedThumbprint = loadDefaultCertificate()
        let defaultCert = null

        if (savedThumbprint) {
          // Ищем сертификат с сохраненным thumbprint
          defaultCert = certs.find(cert => cert.thumbprint === savedThumbprint)
          if (defaultCert) {
            console.log('Найден сохраненный сертификат по умолчанию:', defaultCert.subjectName)
            selectedCertificate.value = defaultCert
          } else {
            console.log('Сохраненный сертификат не найден в списке, выбираем первый доступный')
            // Если сохраненный сертификат не найден, выбираем первый
            selectedCertificate.value = certs[0]
            // Обновляем сохраненный сертификат на первый доступный
            saveDefaultCertificate(certs[0])
          }
        } else {
          // Если нет сохраненного сертификата, выбираем первый
          if (!selectedCertificate.value) {
            selectedCertificate.value = certs[0]
            // Сохраняем первый сертификат как сертификат по умолчанию
            saveDefaultCertificate(certs[0])
          }
        }
      }
    } catch (err) {
      error.value = err.message || 'Ошибка загрузки сертификатов'
      console.error('Ошибка загрузки сертификатов:', err)
    } finally {
      isLoading.value = false
    }
  }

  /**
   * Подписание XML документа
   */
  const signXMLDocument = async (xmlString, options = {}) => {
    if (!selectedCertificate.value) {
      throw new Error('Не выбран сертификат для подписания')
    }

    try {
      isLoading.value = true
      error.value = null

      const signedXML = await signXML(xmlString, selectedCertificate.value, options)
      return signedXML
    } catch (err) {
      error.value = err.message || 'Ошибка подписания XML'
      throw err
    } finally {
      isLoading.value = false
    }
  }

  /**
   * Подписание XML с использованием XAdES
   */
  const signXMLWithXAdESFormat = async (xmlString, options = {}) => {
    if (!selectedCertificate.value) {
      throw new Error('Не выбран сертификат для подписания')
    }

    try {
      isLoading.value = true
      error.value = null

      const signedXML = await signXMLWithXAdES(xmlString, selectedCertificate.value, options)
      return signedXML
    } catch (err) {
      error.value = err.message || 'Ошибка подписания XML с XAdES'
      throw err
    } finally {
      isLoading.value = false
    }
  }

  /**
   * Подписание SOAP XML с добавлением блока PersonalSignature
   */
  const signXMLWithPersonalSignatureBlock = async (xmlString, options = {}) => {
    if (!selectedCertificate.value) {
      throw new Error('Не выбран сертификат для подписания')
    }

    try {
      isLoading.value = true
      error.value = null

      const signedXML = await signXMLWithPersonalSignature(
        xmlString,
        selectedCertificate.value,
        options
      )
      return signedXML
    } catch (err) {
      error.value = err.message || 'Ошибка подписания XML с PersonalSignature'
      throw err
    } finally {
      isLoading.value = false
    }
  }

  /**
   * Проверка подписи XML документа
   * @param {string} signedXMLString - Подписанный XML документ
   * @param {Object} options - Опции проверки
   * @param {string} options.method - Метод проверки: 'local' (по умолчанию) или 'dss-api'
   * @param {string} options.filename - Имя файла для DSS API
   */
  const verifyXMLSignature = async (signedXMLString, options = {}) => {
    try {
      isLoading.value = true
      error.value = null

      const result = await verifyXMLSignatureService(signedXMLString, options)
      return result
    } catch (err) {
      error.value = err.message || 'Ошибка проверки подписи'
      throw err
    } finally {
      isLoading.value = false
    }
  }

  /**
   * Шифрование XML документа
   */
  const encryptXMLDocument = async (xmlString, recipientCertificates, options = {}) => {
    if (!recipientCertificates || recipientCertificates.length === 0) {
      throw new Error('Необходимо указать сертификаты получателей')
    }

    try {
      isLoading.value = true
      error.value = null

      const encryptedXML = await encryptXML(xmlString, recipientCertificates, options)
      return encryptedXML
    } catch (err) {
      error.value = err.message || 'Ошибка шифрования XML'
      throw err
    } finally {
      isLoading.value = false
    }
  }

  /**
   * Расшифровка XML документа
   */
  const decryptXMLDocument = async (encryptedXMLString, certificate = null) => {
    const cert = certificate || selectedCertificate.value
    if (!cert) {
      throw new Error('Не выбран сертификат для расшифровки')
    }

    try {
      isLoading.value = true
      error.value = null

      const decryptedXML = await decryptXML(encryptedXMLString, cert)
      return decryptedXML
    } catch (err) {
      error.value = err.message || 'Ошибка расшифровки XML'
      throw err
    } finally {
      isLoading.value = false
    }
  }

  /**
   * Подписание и шифрование XML документа
   */
  const signAndEncryptXMLDocument = async (xmlString, recipientCertificates, options = {}) => {
    if (!selectedCertificate.value) {
      throw new Error('Не выбран сертификат для подписания')
    }

    if (!recipientCertificates || recipientCertificates.length === 0) {
      throw new Error('Необходимо указать сертификаты получателей')
    }

    try {
      isLoading.value = true
      error.value = null

      const result = await signAndEncryptXML(
        xmlString,
        selectedCertificate.value,
        recipientCertificates,
        options
      )
      return result
    } catch (err) {
      error.value = err.message || 'Ошибка подписания и шифрования XML'
      throw err
    } finally {
      isLoading.value = false
    }
  }

  /**
   * Вспомогательная функция: читает файл и возвращает его содержимое в Base64.
   * Реализует логику, аналогичную примерам File API в документации CryptoPro
   * (чтение произвольного файла и последующая передача его в CAdES-подпись).
   * @param {File} file
   * @returns {Promise<string>} base64 содержимое файла
   */
  const readFileAsBase64 = (file) => {
    return new Promise((resolve, reject) => {
      if (!file) {
        reject(new Error('Файл не выбран'))
        return
      }

      const reader = new FileReader()

      reader.onerror = () => {
        reject(new Error('Ошибка чтения файла'))
      }

      reader.onload = () => {
        try {
          const arrayBuffer = reader.result
          const bytes = new Uint8Array(arrayBuffer)
          const chunkSize = 0x8000
          let binary = ''

          for (let i = 0; i < bytes.length; i += chunkSize) {
            const chunk = bytes.subarray(i, i + chunkSize)
            binary += String.fromCharCode(...chunk)
          }

          const base64 = btoa(binary)
          resolve(base64)
        } catch (e) {
          reject(new Error('Не удалось преобразовать файл в Base64'))
        }
      }

      reader.readAsArrayBuffer(file)
    })
  }

  /**
   * Подписание произвольного файла с использованием выбранного сертификата.
   * Файл читается в браузере, преобразуется в Base64 и подписывается через
   * CryptoPro CAdES Browser Plug-in (метод signBase64).
   *
   * Этот метод соответствует схеме из примеров File API в документации:
   * - получить содержимое файла
   * - передать его в механизм CAdES-подписи
   * - получить PKCS#7-подпись (как строку Base64)
   *
   * @param {File} file - объект файла из input[type="file"]
   * @param {Object} options - дополнительные опции, например { type: 0 }
   * @returns {Promise<string>} - подпись файла (PKCS#7 в Base64)
   */
  const signFileWithSelectedCertificate = async (file, options = {}) => {
    if (!selectedCertificate.value) {
      throw new Error('Не выбран сертификат для подписания')
    }

    if (!file) {
      throw new Error('Файл не выбран')
    }

    try {
      isLoading.value = true
      error.value = null

      const base64Data = await readFileAsBase64(file)
      const type = options.type !== undefined ? options.type : 0

      const signature = await signBase64(
        selectedCertificate.value.thumbprint,
        base64Data,
        type
      )

      return signature
    } catch (err) {
      error.value = err.message || 'Ошибка подписания файла'
      throw err
    } finally {
      isLoading.value = false
    }
  }

  /**
   * Расшифровка и проверка подписи XML документа
   */
  const decryptAndVerifyXMLDocument = async (encryptedXMLString, certificate = null) => {
    const cert = certificate || selectedCertificate.value
    if (!cert) {
      throw new Error('Не выбран сертификат для расшифровки')
    }

    try {
      isLoading.value = true
      error.value = null

      const result = await decryptAndVerifyXML(encryptedXMLString, cert)
      return result
    } catch (err) {
      error.value = err.message || 'Ошибка расшифровки и проверки подписи'
      throw err
    } finally {
      isLoading.value = false
    }
  }

  /**
   * Выбор сертификата
   */
  const selectCertificate = (certificate) => {
    selectedCertificate.value = certificate
    // Сохраняем выбранный сертификат как сертификат по умолчанию
    if (certificate) {
      saveDefaultCertificate(certificate)
    }
  }

  const hasCertificates = computed(() => certificates.value.length > 0)
  const hasSelectedCertificate = computed(() => selectedCertificate.value !== null)

  return {
    // Состояние
    isPluginAvailable,
    isLoading,
    error,
    certificates,
    selectedCertificate,
    hasCertificates,
    hasSelectedCertificate,

    // Методы
    init,
    loadCertificates,
    selectCertificate,
    signXMLDocument,
    signXMLWithXAdESFormat,
    signXMLWithPersonalSignatureBlock,
    verifyXMLSignature,
    encryptXMLDocument,
    decryptXMLDocument,
    signAndEncryptXMLDocument,
    decryptAndVerifyXMLDocument,
    signFileWithSelectedCertificate
  }
}
