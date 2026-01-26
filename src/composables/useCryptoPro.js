/**
 * Composable для работы с CryptoPro в Vue 3
 * Предоставляет реактивные методы для подписания и шифрования XML
 */

import { ref, computed } from 'vue'
import { checkPluginAvailable, getCertificates, getPluginInfo } from '@/lib/cryptopro-wrapper'
import { signXML, verifyXMLSignature as verifyXMLSignatureService, signXMLWithXAdES } from '@/services/xml-signer'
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
   * Загрузка списка сертификатов
   */
  const loadCertificates = async (storeLocation = 'CurrentUser', storeName = 'My') => {
    try {
      isLoading.value = true
      error.value = null

      const certs = await getCertificates(storeLocation, storeName)
      certificates.value = certs

      if (certs.length > 0 && !selectedCertificate.value) {
        selectedCertificate.value = certs[0]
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
   * Проверка подписи XML документа
   */
  const verifyXMLSignature = async (signedXMLString) => {
    try {
      isLoading.value = true
      error.value = null

      const result = await verifyXMLSignatureService(signedXMLString)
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
    verifyXMLSignature,
    encryptXMLDocument,
    decryptXMLDocument,
    signAndEncryptXMLDocument,
    decryptAndVerifyXMLDocument
  }
}
