/**
 * Тестовый скрипт для проверки API CryptoPro DSS
 * Проверяет доступность API для загрузки документов и проверки подписей
 */

import fs from 'fs';

const DSS_BASE_URL = 'https://dss.cryptopro.ru/verify/rest/api';

async function testDSSAPI() {
  console.log('=== Тестирование API CryptoPro DSS ===\n');

  // Читаем подписанный XML документ
  const signedXmlPath = './test-document copy.xml';
  if (!fs.existsSync(signedXmlPath)) {
    console.error(`❌ Файл ${signedXmlPath} не найден`);
    return;
  }

  const signedXml = fs.readFileSync(signedXmlPath, 'utf-8');
  console.log(`✓ Прочитан подписанный документ (${signedXml.length} символов)\n`);

  // Тест 1: Загрузка документа
  console.log('--- Тест 1: Загрузка документа ---');
  try {
    const formData = new FormData();
    const blob = new Blob([signedXml], { type: 'application/xml' });
    formData.append('document', blob, 'test-document.xml');

    const uploadResponse = await fetch(`${DSS_BASE_URL}/documents/`, {
      method: 'POST',
      body: formData
    });

    console.log(`Статус: ${uploadResponse.status} ${uploadResponse.statusText}`);
    console.log('Заголовки ответа:');
    uploadResponse.headers.forEach((value, key) => {
      console.log(`  ${key}: ${value}`);
    });

    // Сохраняем cookies из ответа
    const setCookieHeader = uploadResponse.headers.get('set-cookie');
    const cookies = setCookieHeader ? setCookieHeader.split(',').map(c => c.split(';')[0].trim()).join('; ') : '';

    if (uploadResponse.ok) {
      const uploadResult = await uploadResponse.json();
      console.log('\n✓ Документ успешно загружен:');
      console.log(JSON.stringify(uploadResult, null, 2));

      const documentId = uploadResult.id;
      if (documentId) {
        console.log(`\n✓ Получен ID документа: ${documentId}`);
        if (cookies) {
          console.log(`✓ Получены cookies: ${cookies.substring(0, 50)}...`);
        }
        
        // Небольшая задержка перед проверкой подписи
        console.log('⏳ Ожидание 1 секунду перед проверкой подписи...');
        await new Promise(resolve => setTimeout(resolve, 1000));

        // Тест 2: Проверка подписи
        console.log('\n--- Тест 2: Проверка подписи ---');
        try {
          const verifyPayload = {
            DocumentIds: [documentId],
            CustomParams: {
              CertVerifiersPluginsIds: []
            }
          };
          
          console.log('Отправляемый payload:', JSON.stringify(verifyPayload, null, 2));

          const verifyHeaders = {
            'Content-Type': 'application/json',
          };
          
          if (cookies) {
            verifyHeaders['Cookie'] = cookies;
          }

          const verifyResponse = await fetch(`${DSS_BASE_URL}/signatures/package/session`, {
            method: 'POST',
            headers: verifyHeaders,
            body: JSON.stringify(verifyPayload)
          });

          console.log(`Статус: ${verifyResponse.status} ${verifyResponse.statusText}`);
          console.log('Заголовки ответа:');
          verifyResponse.headers.forEach((value, key) => {
            console.log(`  ${key}: ${value}`);
          });

          if (verifyResponse.ok) {
            const verifyResult = await verifyResponse.json();
            console.log('\n✓ Результат проверки подписи:');
            console.log(JSON.stringify(verifyResult, null, 2));
          } else {
            const errorText = await verifyResponse.text();
            console.log(`\n❌ Ошибка проверки подписи: ${errorText}`);
          }
        } catch (error) {
          console.error(`\n❌ Ошибка при проверке подписи: ${error.message}`);
        }
      }
    } else {
      const errorText = await uploadResponse.text();
      console.log(`\n❌ Ошибка загрузки документа: ${errorText}`);
    }
  } catch (error) {
    console.error(`\n❌ Ошибка при загрузке документа: ${error.message}`);
    console.error(error.stack);
  }

  console.log('\n=== Тестирование завершено ===');
}

// Запускаем тест
testDSSAPI().catch(console.error);
