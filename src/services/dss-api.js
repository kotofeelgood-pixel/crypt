/**
 * Сервис для работы с API CryptoPro DSS (Digital Signature Service)
 * https://dss.cryptopro.ru/verify/
 *
 * В режиме разработки запросы идут через прокси Vite (/api/dss),
 * чтобы cookies сессии сохранялись (иначе при запросах с localhost на другой домен cookies не передаются).
 */

const DSS_BASE_URL =
  import.meta.env.DEV
    ? '/api/dss' // через прокси Vite — один origin, cookies работают
    : 'https://dss.cryptopro.ru/verify/rest/api'

/**
 * Загружает документ в DSS API
 * @param {string|Blob|File} document - XML документ (строка, Blob или File)
 * @param {string} filename - Имя файла (опционально)
 * @returns {Promise<Object>} - Объект с id документа и ExpiresIn
 */
export async function uploadDocument(document, filename = 'document.xml') {
  try {
    // Преобразуем документ в Blob если это строка
    let blob
    if (typeof document === 'string') {
      blob = new Blob([document], { type: 'application/xml' })
    } else if (document instanceof Blob || document instanceof File) {
      blob = document
    } else {
      throw new Error('Неподдерживаемый тип документа. Ожидается строка, Blob или File.')
    }

    // Создаем FormData для загрузки документа
    const formData = new FormData()
    formData.append('document', blob, filename)

    // Отправляем запрос на загрузку документа
    console.log('📤 POST запрос к /documents/...')
    const response = await fetch(`${DSS_BASE_URL}/documents/`, {
      method: 'POST',
      body: formData,
      credentials: 'include' // Включаем отправку cookies
    })

    console.log(`Статус POST /documents/: ${response.status} ${response.statusText}`)
    
    // Логируем заголовки ответа для отладки
    const responseHeaders = {}
    response.headers.forEach((value, key) => {
      responseHeaders[key] = value
    })
    console.log('Заголовки ответа POST /documents/:', responseHeaders)
    
    // Проверяем наличие set-cookie заголовка
    const setCookieHeader = response.headers.get('set-cookie')
    if (setCookieHeader) {
      console.log('✓ Получен set-cookie заголовок:', setCookieHeader.substring(0, 100) + '...')
    } else {
      console.warn('⚠ set-cookie заголовок не найден в ответе')
    }

    if (!response.ok) {
      const errorText = await response.text()
      throw new Error(`Ошибка загрузки документа: ${response.status} ${response.statusText}. ${errorText}`)
    }

    const result = await response.json()
    console.log('Результат POST /documents/:', result)
    
    // В браузере cookies автоматически сохраняются из set-cookie заголовка
    // при использовании credentials: 'include'
    // Не нужно извлекать их вручную - браузер сделает это автоматически

    return {
      documentId: result.id,
      expiresIn: result.ExpiresIn,
      name: result.Name
    }
  } catch (error) {
    console.error('Ошибка загрузки документа в DSS API:', error)
    throw new Error(`Не удалось загрузить документ в DSS API: ${error.message}`)
  }
}

/**
 * Получает список документов из DSS API
 * @returns {Promise<Array>} - Массив документов с их ID и метаданными
 */
export async function getDocuments() {
  try {
    console.log('📥 GET запрос к /documents/...')
    
    // В браузере cookies автоматически отправляются с credentials: 'include'
    // Не передаем cookies вручную, чтобы избежать конфликтов
    const response = await fetch(`${DSS_BASE_URL}/documents/`, {
      method: 'GET',
      headers: {
        'Accept': 'application/json'
      },
      credentials: 'include' // Браузер автоматически отправит cookies
    })

    console.log(`Статус GET /documents/: ${response.status} ${response.statusText}`)
    
    // Логируем заголовки ответа для отладки
    const responseHeaders = {}
    response.headers.forEach((value, key) => {
      responseHeaders[key] = value
    })
    console.log('Заголовки ответа GET /documents/:', responseHeaders)

    if (!response.ok) {
      const errorText = await response.text()
      console.error('Ошибка GET /documents/:', errorText)
      throw new Error(`Ошибка получения списка документов: ${response.status} ${response.statusText}. ${errorText}`)
    }

    const result = await response.json()
    console.log('Результат GET /documents/:', result)
    
    // API возвращает массив документов
    const documents = Array.isArray(result) ? result : [result]
    console.log(`✓ Получено документов: ${documents.length}`)
    
    return documents
  } catch (error) {
    console.error('Ошибка получения списка документов из DSS API:', error)
    throw new Error(`Не удалось получить список документов из DSS API: ${error.message}`)
  }
}

/**
 * Проверяет подпись документа через DSS API
 * @param {string} documentId - ID документа, полученный при загрузке
 * @param {Object} options - Дополнительные опции
 * @returns {Promise<Object>} - Результат проверки подписи
 */
export async function verifySignature(documentId, options = {}) {
  try {
    if (!documentId) {
      throw new Error('Не указан ID документа для проверки')
    }

    const verifyPayload = {
      DocumentIds: [documentId],
      CustomParams: {
        CertVerifiersPluginsIds: options.certVerifiersPluginsIds || []
      }
    }

    // В браузере cookies автоматически отправляются с credentials: 'include'
    // Не передаем cookies вручную, чтобы избежать конфликтов
    const response = await fetch(`${DSS_BASE_URL}/signatures/package/session`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(verifyPayload),
      credentials: 'include' // Браузер автоматически отправит cookies
    })

    if (!response.ok) {
      const errorText = await response.text()
      let errorMessage = `Ошибка проверки подписи: ${response.status} ${response.statusText}`
      
      try {
        const errorJson = JSON.parse(errorText)
        errorMessage = errorJson.Message || errorJson.ErrorDescription || errorMessage
      } catch (e) {
        errorMessage += `. ${errorText}`
      }
      
      throw new Error(errorMessage)
    }

    const result = await response.json()
    return result
  } catch (error) {
    console.error('Ошибка проверки подписи через DSS API:', error)
    throw new Error(`Не удалось проверить подпись через DSS API: ${error.message}`)
  }
}

/**
 * Проверяет подпись XML документа через DSS API (полный цикл)
 * @param {string|Blob|File} signedDocument - Подписанный XML документ
 * @param {string} filename - Имя файла (опционально)
 * @param {Object} options - Дополнительные опции
 * @returns {Promise<Object>} - Результат проверки подписи в формате, совместимом с локальной проверкой
 */
export async function verifyXMLSignatureViaDSS(signedDocument, filename = 'signed-document.xml', options = {}) {
  try {
    // Шаг 1: Загружаем документ через POST /documents/
    // Браузер автоматически сохранит cookies из ответа
    console.log('📤 Шаг 1: Загрузка документа...')
    const uploadResult = await uploadDocument(signedDocument, filename)
    const { documentId } = uploadResult
    console.log(`✓ Документ загружен, получен ID: ${documentId}`)

    // Шаг 2: Получаем список документов через GET /documents/ для подтверждения
    // Браузер автоматически отправит сохраненные cookies
    // Важно: делаем это сразу после загрузки, пока сессия активна
    console.log('📥 Шаг 2: Получение списка документов...')
    try {
      // Небольшая задержка, чтобы сервер успел обработать документ
      await new Promise(resolve => setTimeout(resolve, 300))
      
      const documents = await getDocuments()
      console.log(`✓ Получено документов: ${documents.length}`)
      
      if (documents.length === 0) {
        console.warn('⚠ GET /documents/ вернул пустой массив. Возможные причины:')
        console.warn('  1. Cookies не передаются между запросами (проверьте CORS настройки)')
        console.warn('  2. Сессия не сохраняется (проверьте, что используете credentials: include)')
        console.warn('  3. Документ еще не обработан на сервере')
        console.warn('  Продолжаем проверку подписи с ID из POST ответа...')
      } else {
        // Проверяем, что наш документ есть в списке
        const foundDocument = documents.find(doc => doc.id === documentId)
        if (foundDocument) {
          console.log(`✓ Документ найден в списке: ${foundDocument.Name || documentId}`)
        } else {
          console.warn(`⚠ Документ с ID ${documentId} не найден в списке, но продолжаем проверку...`)
          console.warn(`  Найдены документы:`, documents.map(d => d.id))
        }
      }
    } catch (getError) {
      console.warn('⚠ Не удалось получить список документов, продолжаем проверку:', getError.message)
      // Продолжаем выполнение даже если GET не удался
    }

    // Небольшая задержка перед проверкой (на случай если нужна обработка на сервере)
    const delay = options.delayBeforeVerify || 1000
    console.log(`⏳ Ожидание ${delay}ms перед проверкой подписи...`)
    await new Promise(resolve => setTimeout(resolve, delay))

    // Шаг 3: Проверяем подпись через POST /signatures/package/session
    // Браузер автоматически отправит сохраненные cookies
    console.log('🔍 Шаг 3: Проверка подписи...')
    const verifyResult = await verifySignature(documentId, options)
    console.log('✓ Проверка подписи завершена')

    // Преобразуем результат DSS API в формат, совместимый с локальной проверкой
    return transformDSSResultToLocalFormat(verifyResult)
  } catch (error) {
    console.error('Ошибка проверки подписи через DSS API:', error)
    throw error
  }
}

/**
 * Преобразует результат DSS API в формат, совместимый с локальной проверкой
 * @param {Object} dssResult - Результат от DSS API
 * @returns {Object} - Результат в формате локальной проверки
 */
function transformDSSResultToLocalFormat(dssResult) {
  if (!dssResult.Results || !Array.isArray(dssResult.Results) || dssResult.Results.length === 0) {
    return {
      isValid: false,
      signatures: [],
      totalSignatures: 0,
      error: 'Не найдено результатов проверки в ответе DSS API'
    }
  }

  const signatures = []
  let allValid = true

  for (const result of dssResult.Results) {
    if (!result.VerificationResults || !Array.isArray(result.VerificationResults)) {
      continue
    }

    for (const verificationResult of result.VerificationResults) {
      const isValid = verificationResult.Result === true
      if (!isValid) {
        allValid = false
      }

      const certInfo = verificationResult.SignerCertificateInfo || {}
      
      signatures.push({
        isValid,
        subjectName: certInfo.SubjectName || 'Неизвестно',
        issuerName: certInfo.IssuerName || 'Неизвестно',
        thumbprint: certInfo.Thumbprint || null,
        serialNumber: certInfo.SerialNumber || null,
        notBefore: certInfo.NotBefore || null,
        notAfter: certInfo.NotAfter || null,
        notBeforeUTC: certInfo.NotBeforeUTC || null,
        notAfterUTC: certInfo.NotAfterUTC || null,
        keyIdentifier: certInfo.KeyIdentifier || null,
        message: verificationResult.Message || (isValid ? 'Подпись корректна' : 'Подпись некорректна'),
        error: verificationResult.Message && !isValid ? verificationResult.Message : null,
        signatureType: result.SignatureType || 'XMLDSig',
        signedDocumentName: result.SignedDocumentName || null,
        verificationTime: result.VerificationTime || null,
        signatureDocumentHash: result.SignatureDocumentHash || null,
        // Дополнительные данные из DSS API
        dssData: {
          signerCertificate: verificationResult.SignerCertificate,
          additionalCertificatesInfo: verificationResult.AdditionalCertificatesInfo,
          signatureInfo: verificationResult.SignatureInfo
        }
      })
    }
  }

  return {
    isValid: allValid,
    signatures,
    totalSignatures: signatures.length,
    source: 'dss-api',
    dssRawResult: dssResult
  }
}

/**
 * Скачивает сертификат из Base64 строки
 * @param {string} base64Certificate - Сертификат в формате Base64
 * @param {string} filename - Имя файла (по умолчанию 'certificate.cer')
 * @returns {void}
 */
export function downloadCertificate(base64Certificate, filename = 'certificate.cer') {
  if (!base64Certificate) {
    throw new Error('Сертификат не указан')
  }

  try {
    // Декодируем Base64 в бинарные данные
    const binaryString = atob(base64Certificate)
    const bytes = new Uint8Array(binaryString.length)
    for (let i = 0; i < binaryString.length; i++) {
      bytes[i] = binaryString.charCodeAt(i)
    }

    // Создаем Blob с типом для сертификата
    const blob = new Blob([bytes], { type: 'application/x-x509-ca-cert' })
    
    // Создаем ссылку для скачивания
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    a.style.display = 'none'
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  } catch (error) {
    console.error('Ошибка скачивания сертификата:', error)
    throw new Error(`Не удалось скачать сертификат: ${error.message}`)
  }
}

/**
 * Запрашивает PDF-отчёт о проверке подписи
 * GET /signatures/report/print — использует текущую сессию
 * @returns {Promise<{ blob: Blob, filename: string }>}
 */
export async function getReportFile() {
  const response = await fetch(`${DSS_BASE_URL}/signatures/report/print`, {
    method: 'GET',
    credentials: 'include'
  })

  if (!response.ok) {
    const text = await response.text()
    throw new Error(`Ошибка загрузки отчёта: ${response.status} ${response.statusText}. ${text}`)
  }

  const blob = await response.blob()
  let filename = 'Отчет_проверки_подписи.pdf'
  const disposition = response.headers.get('content-disposition')
  if (disposition) {
    const match = disposition.match(/filename\*?=(?:UTF-8'')?=?([^;\s]+)/i) || disposition.match(/filename="?([^";\n]+)"?/i)
    if (match && match[1]) {
      let name = match[1].trim()
      if (/^=\?utf-8\?B\?/i.test(name)) {
        try {
          const b64 = name.replace(/^=\?utf-8\?B\?/i, '').replace(/\?=$/, '')
          name = decodeURIComponent(escape(atob(b64)))
        } catch (e) {
          name = filename
        }
      }
      if (name) filename = name
    }
  }

  return { blob, filename }
}

export default {
  uploadDocument,
  getDocuments,
  verifySignature,
  verifyXMLSignatureViaDSS,
  getReportFile,
  downloadCertificate
}
