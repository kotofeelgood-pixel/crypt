import { getCurrentCadesCert } from './cryptopro-certificates'

/**
 * Нормализует подписанный XML перед проверкой:
 * - убирает BOM и лишние пробелы/переводы строк в начале
 * - обрезает любые данные после закрывающего тега корневого элемента (по умолчанию </Document>)
 * @param {string} xml
 * @param {string} [rootTag='Document']
 * @returns {string}
 */
function normalizeSignedXml(xml, rootTag = 'Document') {
  if (!xml || typeof xml !== 'string') {
    return xml
  }

  // убираем BOM и пробелы/переводы строк в начале
  let result = xml.replace(/^\uFEFF?[\s]*/u, '')

  // обрезаем всё, что идёт после закрывающего тега корневого элемента
  // ищем последний </Document> (или другой корневой тег), чтобы отрезать возможный "хвост"
  const closeTagRegex = new RegExp(`([\\s\\S]*<\\/${rootTag}>)[\\s\\S]*$`, 'i')
  const match = result.match(closeTagRegex)
  if (match && match[1]) {
    result = match[1]
  }

  return result
}

/**
 * Подписывает XML через CryptoPro плагин согласно официальной документации
 * https://docs.cryptopro.ru/cades/plugin/plugin-samples/plugin-samples-sign-xml
 * 
 * Алгоритм согласно документации:
 * 1. Создать объект CAdESCOM.CPSigner
 * 2. Создать объект CAdESCOM.SignedXML
 * 3. Установить сертификат в CPSigner
 * 4. Установить Content через propset_Content
 * 5. Установить SignatureType (ENVELOPED)
 * 6. Вызвать Sign(cadesSigner) с объектом CPSigner
 * 
 * @param {string} thumbprint - Отпечаток сертификата
 * @param {string} xmlString - XML документ
 * @param {number} signatureType - Тип подписи (0 = XMLDSIG, 1 = XAdES)
 * @returns {Promise<string>}
 */
export async function signXml(thumbprint, xmlString, signatureType = 0) {
  try {
    console.log('signXml вызван с параметрами:', { 
      thumbprint, 
      signatureType, 
      xmlLength: xmlString?.length 
    })
    
    if (!window.cadesplugin || typeof window.cadesplugin.CreateObjectAsync !== 'function') {
      throw new Error('CryptoPro плагин не доступен для подписания')
    }

    // Согласно документации CryptoPro: создаем объект CAdESCOM.CPSigner
    const cadesSigner = await window.cadesplugin.CreateObjectAsync('CAdESCOM.CPSigner')
    console.log('✓ Объект CAdESCOM.CPSigner создан')

    // Согласно документации CryptoPro: создаем объект CAdESCOM.SignedXML
    const cadesSignedXML = await window.cadesplugin.CreateObjectAsync('CAdESCOM.SignedXML')
    console.log('✓ Объект CAdESCOM.SignedXML создан')

    // Получаем сертификат для подписания
    const cadesCertificate = await getCurrentCadesCert(thumbprint)
    console.log('✓ Сертификат получен')

    // Устанавливаем сертификат в CPSigner согласно документации
    // propset методы могут быть асинхронными, поэтому используем await если это Promise
    const setCertResult = cadesSigner.propset_Certificate(cadesCertificate)
    if (setCertResult instanceof Promise) {
      await setCertResult
    }
    console.log('✓ Сертификат установлен в CPSigner')

    // Устанавливаем проверку сертификата
    const setCheckCertResult = cadesSigner.propset_CheckCertificate(true)
    if (setCheckCertResult instanceof Promise) {
      await setCheckCertResult
    }
    console.log('✓ CheckCertificate установлен')

    // Устанавливаем Content через propset_Content согласно документации
    const setContentResult = cadesSignedXML.propset_Content(xmlString)
    if (setContentResult instanceof Promise) {
      await setContentResult
    }
    console.log('✓ Content установлен через propset_Content')

    // Устанавливаем тип подписи (ENVELOPED - встроенная подпись)
    const signatureTypeConst = window.cadesplugin.CADESCOM_XML_SIGNATURE_TYPE_ENVELOPED || 0
    const setSigTypeResult = cadesSignedXML.propset_SignatureType(signatureTypeConst)
    if (setSigTypeResult instanceof Promise) {
      await setSigTypeResult
    }
    console.log('✓ SignatureType установлен (ENVELOPED)')

    // Устанавливаем метод подписи (по умолчанию ГОСТ 2012)
    const signatureMethod = window.cadesplugin.XmlDsigGost3410Url2012256 || 
                           window.cadesplugin.XmlDsigGost3410Url2012512 ||
                           'urn:ietf:params:xml:ns:cpxmlsec:algorithms:gostr34102012-gostr34112012-256'
    const setSigMethodResult = cadesSignedXML.propset_SignatureMethod(signatureMethod)
    if (setSigMethodResult instanceof Promise) {
      await setSigMethodResult
    }
    console.log('✓ SignatureMethod установлен')

    // Устанавливаем метод формирования дайджеста (по умолчанию ГОСТ 2012)
    const digestMethod = window.cadesplugin.XmlDsigGost3411Url2012256 || 
                        window.cadesplugin.XmlDsigGost3411Url2012512 ||
                        'urn:ietf:params:xml:ns:cpxmlsec:algorithms:gostr34112012-256'
    const setDigestResult = cadesSignedXML.propset_DigestMethod(digestMethod)
    if (setDigestResult instanceof Promise) {
      await setDigestResult
    }
    console.log('✓ DigestMethod установлен')

    // Вызываем Sign() с объектом CPSigner согласно документации
    const signedXML = await cadesSignedXML.Sign(cadesSigner)
    console.log('✓ Sign() выполнен успешно, длина результата:', signedXML?.length)
    
    return signedXML
  } catch (error) {
    console.error('Ошибка подписания XML:', error)
    console.error('Детали ошибки:', {
      message: error.message,
      stack: error.stack,
      signatureType
    })
    throw new Error(`Не удалось подписать XML: ${error.message}`)
  }
}

/**
 * Подписывает данные в формате Base64 через crypto-pro-cadesplugin
 * @param {string} thumbprint - Отпечаток сертификата
 * @param {string} base64Data - Данные в формате Base64
 * @param {number} type - Тип подписи
 * @returns {Promise<string>}
 */
export async function signBase64(thumbprint, base64Data, type = 0) {
  try {
    if (!window.cadesplugin || typeof window.cadesplugin.CreateObjectAsync !== 'function') {
      throw new Error('CryptoPro плагин не доступен для подписания Base64')
    }

    console.log('signBase64 вызван с параметрами:', {
      thumbprint,
      base64Length: base64Data?.length,
      type
    })

    if (!thumbprint) {
      throw new Error('Не указан thumbprint сертификата')
    }
    if (!base64Data || typeof base64Data !== 'string') {
      throw new Error('Данные для подписи должны быть строкой Base64')
    }

    // Нормализуем Base64 (убираем переносы строк, как рекомендуют в примерах File API)
    const normalizedBase64 = base64Data.replace(/[\r\n]+/g, '')

    // 1. Создаем объект подписанта
    const cadesSigner = await window.cadesplugin.CreateObjectAsync('CAdESCOM.CPSigner')

    // 2. Получаем сертификат по thumbprint
    const cadesCertificate = await getCurrentCadesCert(thumbprint)

    // 3. Устанавливаем сертификат в подписанта
    let setCertResult = cadesSigner.propset_Certificate(cadesCertificate)
    if (setCertResult instanceof Promise) {
      await setCertResult
    }

    // Включаем проверку сертификата (аналогично XML-подписи)
    let setCheckCertResult = cadesSigner.propset_CheckCertificate(true)
    if (setCheckCertResult instanceof Promise) {
      await setCheckCertResult
    }

    // 4. Создаем объект CadesSignedData
    const cadesSignedData = await window.cadesplugin.CreateObjectAsync('CAdESCOM.CadesSignedData')

    // 5. Указываем, что контент передается в Base64
    const CADESCOM_BASE64_TO_BINARY =
      window.cadesplugin.CADESCOM_BASE64_TO_BINARY !== undefined
        ? window.cadesplugin.CADESCOM_BASE64_TO_BINARY
        : 1

    let setEncodingResult = cadesSignedData.propset_ContentEncoding(CADESCOM_BASE64_TO_BINARY)
    if (setEncodingResult instanceof Promise) {
      await setEncodingResult
    }

    // 6. Устанавливаем контент (Base64 данных файла)
    let setContentResult = cadesSignedData.propset_Content(normalizedBase64)
    if (setContentResult instanceof Promise) {
      await setContentResult
    }

    // 7. Тип подписи CAdES (по умолчанию CAdES-BES, как в примерах File API)
    const CADESCOM_CADES_BES =
      window.cadesplugin.CADESCOM_CADES_BES !== undefined
        ? window.cadesplugin.CADESCOM_CADES_BES
        : 1

    const cadesType = type || CADESCOM_CADES_BES

    // 8. Подписываем данные
    const signedData = await cadesSignedData.SignCades(
      cadesSigner,
      cadesType,
      true // detached подпись, как для файлов в File API
    )

    console.log('signBase64: подпись успешно сформирована, длина:', signedData?.length)
    return signedData
  } catch (error) {
    console.error('Ошибка подписания Base64:', error)
    throw new Error(`Не удалось подписать данные: ${error.message}`)
  }
}

/**
 * Проверяет подпись XML документа через CryptoPro плагин согласно официальной документации
 * https://docs.cryptopro.ru/cades/plugin/plugin-samples/plugin-samples-sign-xml
 * 
 * @param {string} signedXMLString - Подписанный XML документ
 * @returns {Promise<Object>} - Результат проверки с информацией о подписях
 */
export async function verifyXmlSignature(signedXMLString) {
  try {
    console.log('=== НАЧАЛО ПРОВЕРКИ ПОДПИСИ ===')

    // Нормализуем XML перед проверкой, чтобы убрать возможный "хвост"
    const normalizedXml = normalizeSignedXml(signedXMLString, 'Document')

    console.log('Длина XML (оригинал):', signedXMLString.length)
    console.log('Длина XML (нормализованный):', normalizedXml.length)
    console.log('Первые 500 символов XML (нормализованный):', normalizedXml.substring(0, 500))
    console.log('Последние 300 символов XML (нормализованный):', normalizedXml.slice(-300))
    
    if (!window.cadesplugin || typeof window.cadesplugin.CreateObjectAsync !== 'function') {
      throw new Error('CryptoPro плагин не доступен для проверки подписи')
    }
    
    // Проверяем наличие подписи в XML перед началом проверки
    if (!normalizedXml.includes('<Signature') && !normalizedXml.includes('Signature')) {
      console.warn('⚠ В XML не найдено элементов Signature')
    }

    // Парсим XML для извлечения информации о подписях
    const parser = new DOMParser()
    const xmlDoc = parser.parseFromString(normalizedXml, 'text/xml')
    console.log('✓ XML успешно распарсен')
    
    // Проверяем ошибки парсинга
    const parseError = xmlDoc.querySelector('parsererror')
    if (parseError) {
      throw new Error('Ошибка парсинга XML: ' + parseError.textContent)
    }
    console.log('✓ Ошибок парсинга не обнаружено')

    // Находим все элементы Signature
    let signatures = []
    
    // Способ 1: Стандартное пространство имен XMLDSIG
    try {
      const nsSignatures = xmlDoc.getElementsByTagNameNS('http://www.w3.org/2000/09/xmldsig#', 'Signature')
      if (nsSignatures.length > 0) {
        signatures = Array.from(nsSignatures)
      }
    } catch (e) {
      console.warn('Ошибка поиска подписей по пространству имен:', e)
    }
    
    // Способ 2: Без пространства имен
    if (signatures.length === 0) {
      try {
        const tagSignatures = xmlDoc.getElementsByTagName('Signature')
        if (tagSignatures.length > 0) {
          signatures = Array.from(tagSignatures)
        }
      } catch (e) {
        console.warn('Ошибка поиска подписей по тегу:', e)
      }
    }
    
    console.log('✓ Найдено элементов Signature:', signatures.length)
    
    if (signatures.length === 0) {
      return {
        isValid: false,
        signatures: [],
        totalSignatures: 0,
        error: 'В документе не найдено подписей. Убедитесь, что документ содержит элементы <Signature> или был подписан.'
      }
    }

    const signatureResults = []
    let allValid = true

    // Проверяем каждую подпись согласно документации CryptoPro
    console.log('Начинаем проверку подписей...')
    for (let i = 0; i < signatures.length; i++) {
      console.log(`\n--- Проверка подписи ${i + 1} из ${signatures.length} ---`)
      
      let subjectName = 'Неизвестно'
      let issuerName = 'Неизвестно'
      let thumbprint = null
      let isValid = false
      let verifyError = null
      
      try {
        // Согласно документации CryptoPro: создаем объект CAdESCOM.SignedXML
        const signedXmlObj = await window.cadesplugin.CreateObjectAsync('CAdESCOM.SignedXML')
        console.log('✓ Объект CAdESCOM.SignedXML создан')

        // Пробуем установить Content через propset_Content согласно документации
        // ВАЖНО: При проверке подписанного XML не нужно устанавливать SignatureMethod/DigestMethod,
        // так как эти параметры уже содержатся в самой подписи
        try {
          const setContentResult = signedXmlObj.propset_Content(normalizedXml)
          if (setContentResult instanceof Promise) {
            await setContentResult
          }
          console.log('✓ Content установлен через propset_Content')
          
          // ВАЖНО: При проверке подписанного XML НЕ нужно устанавливать SignatureType/SignatureMethod/DigestMethod,
          // так как эти параметры уже содержатся в самой подписи. Verify() автоматически извлекает их из подписи.
          
          // Вызываем Verify() согласно документации
          // Verify() автоматически извлекает все параметры подписи (SignatureType, SignatureMethod, DigestMethod)
          // из самого подписанного XML и проверяет подпись
          console.log('Вызов Verify()...')
          const verifyResult = await signedXmlObj.Verify()
          console.log('✓ Verify() вернул результат:', verifyResult, 'тип:', typeof verifyResult)
          
          // Проверяем тип результата - Verify() должен возвращать boolean
          // Но в некоторых версиях плагина может возвращать число (0/1) или строку
          if (typeof verifyResult === 'boolean') {
            isValid = verifyResult
          } else if (verifyResult === 1 || verifyResult === '1' || verifyResult === true) {
            isValid = true
            console.log('✓ Verify() вернул 1/true, интерпретировано как true')
          } else if (verifyResult === 0 || verifyResult === '0' || verifyResult === false || verifyResult === null || verifyResult === undefined) {
            isValid = false
            console.log('✓ Verify() вернул 0/false/null, интерпретировано как false')
          } else {
            // Если результат не boolean, пробуем преобразовать
            isValid = Boolean(verifyResult)
            console.warn('⚠ Verify() вернул нестандартный результат, преобразован в boolean:', verifyResult, '->', isValid)
          }
          
          console.log('✓ Финальный результат проверки:', isValid)
          
          // Если подпись недействительна, пытаемся получить детальную информацию об ошибке
          if (!isValid) {
            console.warn('⚠ Подпись недействительна, пытаемся получить детали ошибки...')
            try {
              // Пробуем получить информацию через Signers для диагностики
              const signers = signedXmlObj.Signers
              if (signers) {
                console.log('Signers доступен, пытаемся получить информацию...')
                try {
                  let signersCount = 0
                  if (typeof signers.Count === 'function') {
                    signersCount = await signers.Count()
                  } else if (typeof signers.Count !== 'undefined') {
                    signersCount = signers.Count
                  }
                  console.log('Количество подписей в Signers:', signersCount)
                  
                  if (signersCount > 0) {
                    let signer = null
                    try {
                      if (typeof signers.Item === 'function') {
                        signer = await signers.Item(1)
                      } else if (signers[0]) {
                        signer = signers[0]
                      }
                      
                      if (signer) {
                        console.log('Signer получен, пытаемся получить информацию о сертификате...')
                        // Пробуем получить информацию о сертификате даже если подпись недействительна
                        // Это поможет понять причину ошибки
                      }
                    } catch (signerErr) {
                      console.warn('Ошибка получения Signer:', signerErr.message)
                    }
                  }
                } catch (signersErr) {
                  console.warn('Ошибка работы с Signers:', signersErr.message)
                }
              }
            } catch (diagErr) {
              console.warn('Ошибка диагностики:', diagErr.message)
            }
          }
        } catch (verifyContentError) {
          const errorMsg = String(verifyContentError.message || verifyContentError).toLowerCase()
          console.warn('Ошибка при установке Content или Verify:', verifyContentError.message)
          
          // Если ошибка связана с параметрами, пробуем альтернативные способы
          if (errorMsg.includes('parameter') || errorMsg.includes('0x80070057') || errorMsg.includes('incorrect')) {
            console.log('Пробуем альтернативный способ проверки...')
            
            // Способ 1: Пробуем Verify с параметром XML
            try {
              console.log('Попытка Verify(XML)...')
              const verifyResult = await signedXmlObj.Verify(normalizedXml)
              isValid = Boolean(verifyResult)
              console.log('✓ Verify(XML) вернул результат:', isValid)
            } catch (verifyParamError) {
              console.warn('Verify(XML) не работает:', verifyParamError.message)
              
              // Способ 2: Пробуем LoadXml перед Verify
              try {
                if (typeof signedXmlObj.LoadXml === 'function') {
                  console.log('Попытка LoadXml + Verify()...')
                  await signedXmlObj.LoadXml(normalizedXml)
                  console.log('✓ LoadXml выполнен успешно')
                  isValid = await signedXmlObj.Verify()
                  console.log('✓ Verify() после LoadXml вернул результат:', isValid)
                } else {
                  throw new Error('Метод LoadXml не доступен')
                }
              } catch (loadXmlError) {
                console.warn('LoadXml не работает:', loadXmlError.message)
                // Если все способы не сработали, пробрасываем исходную ошибку
                throw verifyContentError
              }
            }
          } else {
            // Если ошибка не связана с параметрами, пробрасываем её дальше
            throw verifyContentError
          }
        }

        // Извлекаем информацию о сертификате из подписи
        // Важно: Signers может быть свойством только для чтения, нужно правильно обращаться
        try {
          const signers = signedXmlObj.Signers
          if (signers) {
            // Получаем количество подписей (может быть свойством или методом)
            let signersCount = 0
            try {
              if (typeof signers.Count === 'function') {
                signersCount = await signers.Count()
              } else if (typeof signers.Count !== 'undefined') {
                signersCount = signers.Count
              } else if (typeof signers.length !== 'undefined') {
                signersCount = signers.length
              }
            } catch (countErr) {
              console.warn('Ошибка получения Count:', countErr)
              // Пробуем получить через propset или другие методы
              try {
                signersCount = await signers.propset_Count()
              } catch (e) {
                // Игнорируем
              }
            }
            
            console.log('Количество подписей в Signers:', signersCount)
            
            if (signersCount > 0) {
              // Получаем первую подпись (индексация может начинаться с 0 или 1)
              let signer = null
              try {
                if (typeof signers.Item === 'function') {
                  signer = await signers.Item(1)
                } else if (typeof signers.Item !== 'undefined') {
                  signer = signers.Item
                } else if (signers[0]) {
                  signer = signers[0]
                }
              } catch (itemErr) {
                console.warn('Ошибка получения Item(1):', itemErr)
                // Пробуем индекс 0
                try {
                  if (signers[0]) {
                    signer = signers[0]
                  }
                } catch (e) {
                  // Игнорируем
                }
              }
              
              if (signer) {
                // Получаем сертификат из подписи
                let cert = null
                try {
                  if (typeof signer.Certificate === 'function') {
                    cert = await signer.Certificate()
                  } else if (typeof signer.Certificate !== 'undefined') {
                    cert = signer.Certificate
                  } else if (typeof signer.get_Certificate === 'function') {
                    cert = await signer.get_Certificate()
                  }
                } catch (certErr) {
                  console.warn('Ошибка получения Certificate:', certErr)
                }
                
                if (cert) {
                  // Получаем информацию о сертификате
                  try {
                    if (typeof cert.SubjectName === 'function') {
                      subjectName = await cert.SubjectName() || 'Неизвестно'
                    } else if (typeof cert.SubjectName !== 'undefined') {
                      subjectName = cert.SubjectName || 'Неизвестно'
                    } else if (typeof cert.get_SubjectName === 'function') {
                      subjectName = await cert.get_SubjectName() || 'Неизвестно'
                    }
                    
                    if (typeof cert.IssuerName === 'function') {
                      issuerName = await cert.IssuerName() || 'Неизвестно'
                    } else if (typeof cert.IssuerName !== 'undefined') {
                      issuerName = cert.IssuerName || 'Неизвестно'
                    } else if (typeof cert.get_IssuerName === 'function') {
                      issuerName = await cert.get_IssuerName() || 'Неизвестно'
                    }
                    
                    if (typeof cert.Thumbprint === 'function') {
                      thumbprint = await cert.Thumbprint() || null
                    } else if (typeof cert.Thumbprint !== 'undefined') {
                      thumbprint = cert.Thumbprint || null
                    } else if (typeof cert.get_Thumbprint === 'function') {
                      thumbprint = await cert.get_Thumbprint() || null
                    }
                    
                    console.log('Информация о сертификате получена:', {
                      subjectName,
                      issuerName,
                      thumbprint: thumbprint ? thumbprint.substring(0, 20) + '...' : null
                    })
                    
                    // Проверяем срок действия сертификата
                    try {
                      let validFrom = null
                      let validTo = null
                      
                      if (typeof cert.ValidFromDate === 'function') {
                        validFrom = await cert.ValidFromDate()
                      } else if (typeof cert.ValidFromDate !== 'undefined') {
                        validFrom = cert.ValidFromDate
                      } else if (typeof cert.get_ValidFromDate === 'function') {
                        validFrom = await cert.get_ValidFromDate()
                      }
                      
                      if (typeof cert.ValidToDate === 'function') {
                        validTo = await cert.ValidToDate()
                      } else if (typeof cert.ValidToDate !== 'undefined') {
                        validTo = cert.ValidToDate
                      } else if (typeof cert.get_ValidToDate === 'function') {
                        validTo = await cert.get_ValidToDate()
                      }
                      
                      if (validFrom && validTo) {
                        const now = new Date()
                        const validFromDate = new Date(validFrom)
                        const validToDate = new Date(validTo)
                        
                        if (now < validFromDate) {
                          verifyError = `Сертификат еще не действителен (действителен с ${validFromDate.toLocaleDateString('ru-RU')})`
                          isValid = false
                        } else if (now > validToDate) {
                          verifyError = `Сертификат истек (действителен до ${validToDate.toLocaleDateString('ru-RU')})`
                          isValid = false
                        }
                      }
                    } catch (dateErr) {
                      console.warn('Ошибка проверки дат сертификата:', dateErr.message)
                    }
                  } catch (infoErr) {
                    console.warn('Ошибка получения информации о сертификате:', infoErr)
                  }
                }
              }
            }
          }
        } catch (certErr) {
          console.warn('Не удалось извлечь информацию о сертификате:', certErr)
          // Если Verify() вернул true, но не удалось получить информацию о сертификате,
          // это не критично - подпись все равно действительна
          if (isValid && !verifyError) {
            verifyError = null // Подпись действительна, просто нет информации о сертификате
          }
        }

        if (!isValid && !verifyError) {
          // Verify() вернул false, но CryptoPro не дал текст ошибки
          verifyError = 'Verify() вернул false без текстового сообщения от CryptoPro.'
        }
        
      } catch (verifyErr) {
        // Сохраняем «сырое» сообщение от CryptoPro для вывода пользователю
        const rawMessage = verifyErr && verifyErr.message ? verifyErr.message : String(verifyErr)
        console.error('Ошибка проверки подписи (CryptoPro, raw):', rawMessage)
        console.error('Полный объект ошибки CryptoPro:', verifyErr)

        // Если ошибка возникла при получении информации о сертификате, но Verify() уже выполнился успешно,
        // то подпись может быть действительна, просто нет информации о сертификате
        const errorMsg = rawMessage.toLowerCase()
        
        if ((errorMsg.includes('parameter') || errorMsg.includes('0x80070057') || errorMsg.includes('incorrect')) && isValid) {
          console.warn('Ошибка при получении информации о сертификате, но подпись действительна:', rawMessage)
          // здесь тоже возвращаем «сырой» ответ CryptoPro
          verifyError = rawMessage
        } else {
          // Если это ошибка при самом Verify(), то подпись недействительна
          console.error('Ошибка проверки подписи:', verifyErr)
          isValid = false

          // По умолчанию в результат возвращаем только оригинальное сообщение плагина
          verifyError = rawMessage
        }
      }

      signatureResults.push({
        index: i + 1,
        isValid: isValid,
        subjectName: subjectName,
        issuerName: issuerName,
        thumbprint: thumbprint,
        error: verifyError || null
      })

      if (!isValid) {
        allValid = false
      }
    }

    console.log('\n=== РЕЗУЛЬТАТ ПРОВЕРКИ ===')
    console.log('Общий результат:', allValid ? '✓ Все подписи действительны' : '✗ Обнаружены недействительные подписи')
    console.log('Всего подписей:', signatures.length)
    signatureResults.forEach((result, idx) => {
      console.log(`Подпись ${idx + 1}:`, result.isValid ? '✓ Действительна' : '✗ Недействительна')
      if (result.error) {
        console.log(`  Ошибка: ${result.error}`)
      }
    })
    console.log('=== КОНЕЦ ПРОВЕРКИ ===\n')

    return {
      isValid: allValid,
      signatures: signatureResults,
      totalSignatures: signatures.length
    }
  } catch (error) {
    console.error('\n=== ОШИБКА ПРОВЕРКИ ПОДПИСИ ===')
    console.error('Ошибка:', error)
    console.error('Стек ошибки:', error.stack)
    console.error('=== КОНЕЦ ОШИБКИ ===\n')
    throw new Error(`Не удалось проверить подпись XML: ${error.message}`)
  }
}

