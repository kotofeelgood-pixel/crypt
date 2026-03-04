# Интеграция с CryptoPro DSS API

Проект теперь поддерживает проверку подписей через облачный сервис CryptoPro DSS (Digital Signature Service).

## Описание

Добавлена возможность проверки электронных подписей XML документов через официальный API CryptoPro DSS (`https://dss.cryptopro.ru/verify/`).

## Использование

### В компоненте VerifyModal

При открытии модального окна проверки подписи доступны два метода:

1. **Локальная проверка** (по умолчанию)
   - Использует CryptoPro плагин в браузере
   - Работает без интернета
   - Требует установленный плагин CryptoPro

2. **Облачная проверка (DSS API)**
   - Использует официальный сервис CryptoPro DSS
   - Работает через интернет
   - Не требует установки плагина на клиенте
   - Предоставляет более детальную информацию о сертификатах

### Программное использование

```javascript
import { verifyXMLSignatureViaDSS } from '@/services/dss-api'

// Проверка через DSS API
const result = await verifyXMLSignatureViaDSS(signedXmlString, 'document.xml')
console.log(result.isValid) // true/false
console.log(result.signatures) // массив результатов проверки
```

### Использование через сервис xml-signer

```javascript
import { verifyXMLSignature } from '@/services/xml-signer'

// Локальная проверка (по умолчанию)
const result1 = await verifyXMLSignature(signedXmlString)

// Проверка через DSS API
const result2 = await verifyXMLSignature(signedXmlString, {
  method: 'dss-api',
  filename: 'my-document.xml'
})
```

## Структура результата

Результат проверки имеет единый формат для обоих методов:

```javascript
{
  isValid: boolean,           // Общий результат проверки
  signatures: [               // Массив результатов для каждой подписи
    {
      isValid: boolean,       // Результат проверки конкретной подписи
      subjectName: string,    // Имя владельца сертификата
      issuerName: string,    // Имя издателя сертификата
      thumbprint: string,     // Отпечаток сертификата
      serialNumber: string,   // Серийный номер сертификата
      notBefore: string,      // Дата начала действия
      notAfter: string,       // Дата окончания действия
      message: string,        // Сообщение о результате проверки
      error: string | null,   // Ошибка (если есть)
      signatureType: string,  // Тип подписи (XMLDSig, XAdES и т.д.)
      verificationTime: string // Время проверки (для DSS API)
    }
  ],
  totalSignatures: number,    // Количество найденных подписей
  source: string              // 'local' или 'dss-api'
}
```

## API Endpoints

Сервис использует следующие endpoints CryptoPro DSS:

1. **POST `/verify/rest/api/documents/`** - загрузка документа
   - Принимает: FormData с полем `document` (файл)
   - Возвращает: `{id: string, ExpiresIn: number, Name: string | null}`
   - Устанавливает cookies сессии

2. **GET `/verify/rest/api/documents/`** - получение списка загруженных документов
   - Принимает: cookies сессии
   - Возвращает: массив документов `[{id, ExpiresIn, Name}]`
   - Используется для подтверждения, что документ загружен

3. **POST `/verify/rest/api/signatures/package/session`** - проверка подписи
   - Принимает: `{DocumentIds: string[], CustomParams: {CertVerifiersPluginsIds: string[]}}`
   - Возвращает: результат проверки подписи
   - Требует cookies сессии

## Процесс работы с API

Процесс проверки подписи через DSS API состоит из следующих шагов:

1. **Загрузка документа** (`POST /documents/`)
   - Документ отправляется как FormData
   - Сервер возвращает ID документа и устанавливает cookies сессии

2. **Получение списка документов** (`GET /documents/`)
   - Опциональный шаг для подтверждения, что документ загружен
   - Использует cookies из предыдущего запроса

3. **Проверка подписи** (`POST /signatures/package/session`)
   - Отправляется ID документа и параметры проверки
   - Использует cookies сессии
   - Возвращает детальный результат проверки

## Особенности

1. **Cookies сессии**: API требует передачи cookies между запросами для поддержания сессии. Cookies автоматически сохраняются и передаются во всех запросах.

2. **Задержка**: После загрузки документа рекомендуется задержка перед проверкой (1000ms по умолчанию) для обработки документа на сервере.

3. **Формат данных**: 
   - Документ передается как FormData с полем `document`
   - Проверка подписи использует JSON формат

4. **Credentials**: Все запросы используют `credentials: 'include'` для автоматической отправки cookies браузером.

## Преимущества DSS API

- ✅ Не требует установки плагина на клиенте
- ✅ Работает на любых устройствах и браузерах
- ✅ Предоставляет детальную информацию о сертификатах
- ✅ Официальный сервис CryptoPro
- ✅ Поддержка различных типов подписей

## Ограничения

- ⚠️ Требует интернет-соединение
- ⚠️ Документы отправляются на внешний сервер
- ⚠️ Зависимость от доступности сервиса CryptoPro DSS

## Тестирование

Для тестирования API можно использовать скрипт `test-dss-api.js`:

```bash
node test-dss-api.js
```

Скрипт проверяет:
1. Загрузку документа в DSS API
2. Проверку подписи через DSS API
3. Выводит детальные результаты проверки
