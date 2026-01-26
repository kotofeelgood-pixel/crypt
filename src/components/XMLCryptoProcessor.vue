<template>
  <div class="xml-crypto-processor">
    <!-- Заголовок -->
    <AppHeader
      :is-plugin-available="isPluginAvailable"
      :is-loading="isLoading"
      :can-sign="canSign"
      :can-verify="true"
      :can-encrypt="canEncrypt"
      :can-decrypt="!!xmlInput"
      :can-sign-and-encrypt="canSignAndEncrypt"
      @sign="handleSign"
      @sign-x-a-d-e-s="handleSignXAdES"
      @verify="handleVerify"
      @encrypt="handleEncrypt"
      @decrypt="handleDecrypt"
      @sign-and-encrypt="handleSignAndEncrypt"
      @refresh="loadCertificates"
    />

    <!-- Сообщение об ошибке плагина -->
    <div v-if="!isPluginAvailable" class="error-message">
      <div class="error-content">
        <h3>CryptoPro плагин не найден</h3>
        <p v-if="error">{{ error }}</p>
        <p v-else>Убедитесь, что расширение CryptoPro установлено и включено в браузере</p>
        <div class="error-instructions">
          <p><strong>Инструкция:</strong></p>
          <ol>
            <li>Откройте <code>chrome://extensions/</code> (или <code>opera://extensions/</code> для Opera)</li>
            <li>Найдите "CryptoPro Extension for CAdES Browser Plug-in"</li>
            <li>Убедитесь, что расширение <strong>включено</strong></li>
            <li>Если расширения нет - установите его из Chrome Web Store</li>
            <li>Перезагрузите страницу после установки/включения</li>
          </ol>
        </div>
        <button class="btn-primary" @click="init">
          Повторить проверку
        </button>
      </div>
    </div>

    <!-- Основной интерфейс -->
    <div v-else class="crypto-panel">
      <div class="main-layout">
        <!-- Левый сайдбар с сертификатом -->
        <aside class="sidebar">
          <div class="card certificate-selector">
            <div class="card-header">
              <h2>🔐 Сертификат</h2>
            </div>
            <div class="card-body">
              <div v-if="isLoading" class="loading-state">
                <div class="spinner"></div>
                <span>Загрузка сертификатов...</span>
              </div>
              <div v-else-if="certificates.length === 0" class="empty-state">
                <span>📋</span>
                <p>Сертификаты не найдены</p>
                <p class="empty-hint">Убедитесь, что сертификат установлен в хранилище "Личное" (My), а не в "Доверенные корневые центры сертификации"</p>
              </div>
              <div v-else class="cert-select-wrapper">
                <select v-model="selectedCertIndex" @change="onCertificateChange" class="cert-select">
                  <option v-for="(cert, index) in certificates" :key="index" :value="index">
                    {{ cert.subjectName }} (до {{ formatDate(cert.validTo) }})
                  </option>
                </select>
                <button class="btn-secondary" @click="loadCertificates" :disabled="isLoading">
                  <span>🔄</span>
                  Обновить
                </button>
              </div>
              
              <!-- Информация о выбранном сертификате -->
              <div v-if="selectedCertificate && !isLoading && certificates.length > 0" class="cert-info">
                <div class="cert-info-header">
                  <h3>Информация о сертификате</h3>
                </div>
                <div class="cert-info-body">
                  <div class="cert-info-item">
                    <span class="cert-info-label">Владелец:</span>
                    <span class="cert-info-value">{{ selectedCertificate.subjectName }}</span>
                  </div>
                  <div class="cert-info-item">
                    <span class="cert-info-label">Издатель:</span>
                    <span class="cert-info-value">{{ selectedCertificate.issuerName }}</span>
                  </div>
                  <div class="cert-info-item">
                    <span class="cert-info-label">Действителен с:</span>
                    <span class="cert-info-value">{{ formatDate(selectedCertificate.validFrom) }}</span>
                  </div>
                  <div class="cert-info-item">
                    <span class="cert-info-label">Действителен до:</span>
                    <span class="cert-info-value">{{ formatDate(selectedCertificate.validTo) }}</span>
                  </div>
                  <div class="cert-info-item" v-if="selectedCertificate.thumbprint">
                    <span class="cert-info-label">Отпечаток:</span>
                    <span class="cert-info-value cert-thumbprint">{{ selectedCertificate.thumbprint }}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </aside>

        <!-- Основной контент справа -->
        <main class="main-content">
          <!-- Ввод XML -->
      <div class="card xml-input">
        <div class="card-header">
          <h2>📄 XML документ</h2>
        </div>
        <div class="card-body">
          <textarea
            v-model="xmlInput"
            placeholder="Вставьте XML документ для подписания или шифрования..."
            class="xml-textarea"
            rows="12"
          ></textarea>
          <div class="char-count" v-if="xmlInput">
            {{ xmlInput.length }} символов
          </div>
        </div>
      </div>


      <!-- Результат -->
      <div v-if="result && xmlInput" class="card result">
        <div class="card-header">
          <h2>Результат</h2>
          <div class="result-actions">
            <button class="btn-secondary" @click="copyResult">
              Копировать
            </button>
            <button class="btn-secondary" @click="downloadResult">
              Скачать XML
            </button>
          </div>
        </div>
        <div class="card-body">
          <textarea v-model="result" class="xml-textarea" rows="12" readonly></textarea>
        </div>
      </div>

          <!-- Ошибки -->
          <div v-if="error" class="error-message">
            <div class="error-content">
              <p>{{ error }}</p>
            </div>
          </div>
        </main>
      </div>
    </div>

    <!-- Футер -->
    <AppFooter />

    <!-- Модальное окно для проверки подписи -->
    <div v-if="showVerifyModal" class="modal-overlay" @click.self="closeVerifyModal">
      <div class="modal-content">
        <div class="modal-header">
          <h2>Проверка подписи XML</h2>
          <button class="modal-close" @click="closeVerifyModal">×</button>
        </div>
        <div class="modal-body">
          <div class="modal-section">
            <label class="modal-label">XML документ для проверки:</label>
            <textarea
              v-model="verifyXmlInput"
              placeholder="Вставьте подписанный XML документ..."
              class="modal-textarea"
              rows="8"
            ></textarea>
            <div class="char-count" v-if="verifyXmlInput">
              {{ verifyXmlInput.length }} символов
            </div>
          </div>

          <div v-if="verifyResult" class="modal-section">
            <label class="modal-label">Результат проверки:</label>
            <div class="verify-result">
              <div v-if="verifyResult.error" class="verify-error">
                <strong>Ошибка:</strong> {{ verifyResult.error }}
              </div>
              <div v-else>
                <div class="verify-summary">
                  <div class="verify-summary-item">
                    <span class="verify-label">Найдено подписей:</span>
                    <span class="verify-value">{{ verifyResult.totalSignatures || 0 }}</span>
                  </div>
                  <div class="verify-summary-item">
                    <span class="verify-label">Общий результат:</span>
                    <span :class="verifyResult.isValid ? 'verify-success' : 'verify-error'">
                      {{ verifyResult.isValid ? '✓ Все подписи действительны' : '✗ Обнаружены недействительные подписи' }}
                    </span>
                  </div>
                </div>

                <div v-if="verifyResult.signatures && verifyResult.signatures.length > 0" class="verify-signatures">
                  <div 
                    v-for="(sig, index) in verifyResult.signatures" 
                    :key="index" 
                    class="verify-signature-item"
                  >
                    <h3>Подпись {{ sig.index }}</h3>
                    <div class="signature-details">
                      <div class="signature-detail">
                        <span class="detail-label">Статус:</span>
                        <span :class="sig.isValid ? 'verify-success' : 'verify-error'">
                          {{ sig.isValid ? '✓ Действительна' : '✗ Недействительна' }}
                        </span>
                      </div>
                      <div class="signature-detail">
                        <span class="detail-label">Владелец:</span>
                        <span class="detail-value">{{ sig.subjectName }}</span>
                      </div>
                      <div v-if="sig.issuerName && sig.issuerName !== 'Неизвестно'" class="signature-detail">
                        <span class="detail-label">Издатель:</span>
                        <span class="detail-value">{{ sig.issuerName }}</span>
                      </div>
                      <div v-if="sig.thumbprint" class="signature-detail">
                        <span class="detail-label">Отпечаток:</span>
                        <span class="detail-value signature-thumbprint">{{ sig.thumbprint }}</span>
                      </div>
                      <div v-if="sig.error" class="signature-detail">
                        <span class="detail-label">Ошибка:</span>
                        <span class="verify-error">{{ sig.error }}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
        <div class="modal-footer">
          <button class="btn-secondary" @click="closeVerifyModal">Закрыть</button>
          <button 
            class="btn-primary" 
            @click="handleVerifyInModal"
            :disabled="!verifyXmlInput || verifyXmlInput.trim() === '' || isLoading"
          >
            Проверить подпись
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, watch } from 'vue'
import { useCryptoPro } from '@/composables/useCryptoPro'
import AppHeader from './AppHeader.vue'
import AppFooter from './AppFooter.vue'

const {
  isPluginAvailable,
  isLoading,
  error,
  certificates,
  selectedCertificate,
  hasCertificates,
  hasSelectedCertificate,
  init,
  loadCertificates,
  selectCertificate,
  signXMLDocument,
  signXMLWithXAdESFormat,
  verifyXMLSignature,
  encryptXMLDocument,
  decryptXMLDocument,
  signAndEncryptXMLDocument
} = useCryptoPro()

const xmlInput = ref('')
const result = ref('')
const selectedCertIndex = ref(0)
const recipientCertificates = ref([])

// Состояние модального окна проверки подписи
const showVerifyModal = ref(false)
const verifyXmlInput = ref('')
const verifyResult = ref(null)

const canSign = computed(() => {
  return hasSelectedCertificate.value && xmlInput.value.trim().length > 0
})

const canEncrypt = computed(() => {
  // Шифрование доступно, если есть XML и выбран сертификат (будет использован как получатель)
  return xmlInput.value.trim().length > 0 && hasSelectedCertificate.value
})

const canSignAndEncrypt = computed(() => {
  return canSign.value && recipientCertificates.value.length > 0
})

onMounted(async () => {
  // Даем время на загрузку скрипта плагина перед инициализацией (как на демо-странице)
  await new Promise(resolve => setTimeout(resolve, 1500))
  await init()
})

watch(certificates, (newCerts) => {
  if (newCerts.length > 0 && selectedCertIndex.value < newCerts.length) {
    selectCertificate(newCerts[selectedCertIndex.value])
  }
}, { immediate: true })

watch(xmlInput, (newValue) => {
  // Очищаем результат при очистке поля XML
  if (!newValue || newValue.trim() === '') {
    result.value = ''
  }
})

const onCertificateChange = () => {
  if (certificates.value[selectedCertIndex.value]) {
    selectCertificate(certificates.value[selectedCertIndex.value])
  }
}

const handleSign = async () => {
  try {
    result.value = await signXMLDocument(xmlInput.value)
  } catch (err) {
    console.error('Ошибка подписания:', err)
    result.value = `Ошибка подписания: ${err.message}`
  }
}

const handleSignXAdES = async () => {
  console.log('handleSignXAdES вызван!')
  try {
    if (!xmlInput.value || xmlInput.value.trim() === '') {
      result.value = 'Ошибка: Поле XML документ пустое'
      return
    }
    
    if (!hasSelectedCertificate.value) {
      result.value = 'Ошибка: Не выбран сертификат для подписания'
      return
    }
    
    console.log('Начало подписания XAdES...')
    result.value = await signXMLWithXAdESFormat(xmlInput.value)
    console.log('Подписание XAdES завершено успешно')
  } catch (err) {
    console.error('Ошибка подписания XAdES:', err)
    result.value = `Ошибка подписания XAdES: ${err.message || err}`
  }
}

const handleVerify = () => {
  // Открываем модальное окно для проверки подписи
  // Поле в модальном окне независимо от основного поля
  verifyXmlInput.value = ''
  verifyResult.value = null
  showVerifyModal.value = true
}

const closeVerifyModal = () => {
  showVerifyModal.value = false
  verifyXmlInput.value = ''
  verifyResult.value = null
}

const handleVerifyInModal = async () => {
  try {
    if (!verifyXmlInput.value || verifyXmlInput.value.trim() === '') {
      verifyResult.value = { error: 'Поле XML документ пустое' }
      return
    }
    
    console.log('Начало проверки подписи в модальном окне...')
    const verificationResult = await verifyXMLSignature(verifyXmlInput.value)
    console.log('Результат проверки:', verificationResult)
    
    verifyResult.value = verificationResult
  } catch (err) {
    console.error('Ошибка проверки:', err)
    verifyResult.value = { 
      error: `Ошибка проверки подписи: ${err.message || err}` 
    }
  }
}

const handleEncrypt = async () => {
  try {
    if (!xmlInput.value || xmlInput.value.trim() === '') {
      result.value = 'Ошибка: Поле XML документ пустое'
      return
    }

    // Если получатели не выбраны, используем текущий сертификат
    let recipients = recipientCertificates.value
    if (!recipients || recipients.length === 0) {
      if (selectedCertificate.value) {
        recipients = [selectedCertificate.value]
      } else {
        result.value = 'Ошибка: Необходимо выбрать сертификат получателя. Выберите сертификат в сайдбаре.'
        return
      }
    }

    console.log('Начало шифрования XML, получателей:', recipients.length)
    result.value = await encryptXMLDocument(xmlInput.value, recipients)
    console.log('Шифрование завершено успешно')
  } catch (err) {
    console.error('Ошибка шифрования:', err)
    result.value = `Ошибка шифрования: ${err.message || err}`
  }
}

const handleDecrypt = async () => {
  try {
    result.value = await decryptXMLDocument(xmlInput.value)
  } catch (err) {
    console.error('Ошибка расшифровки:', err)
    result.value = `Ошибка расшифровки: ${err.message}`
  }
}

const handleSignAndEncrypt = async () => {
  try {
    if (recipientCertificates.value.length === 0) {
      if (selectedCertificate.value) {
        recipientCertificates.value = [selectedCertificate.value]
      } else {
        throw new Error('Необходимо выбрать сертификаты получателей')
      }
    }
    result.value = await signAndEncryptXMLDocument(xmlInput.value, recipientCertificates.value)
  } catch (err) {
    console.error('Ошибка подписания и шифрования:', err)
    result.value = `Ошибка подписания и шифрования: ${err.message}`
  }
}

const copyResult = async () => {
  if (result.value) {
    try {
      await navigator.clipboard.writeText(result.value)
      // Можно добавить toast-уведомление вместо alert
      const btn = event?.target
      if (btn) {
        const originalText = btn.innerHTML
        btn.innerHTML = '<span>✓</span> Скопировано!'
        setTimeout(() => {
          btn.innerHTML = originalText
        }, 2000)
      }
    } catch (err) {
      console.error('Ошибка копирования:', err)
    }
  }
}

const downloadResult = () => {
  if (result.value) {
    const blob = new Blob([result.value], { type: 'application/xml' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'result.xml'
    a.click()
    URL.revokeObjectURL(url)
  }
}

const formatDate = (dateValue) => {
  if (!dateValue) return 'Не указано'
  
  try {
    // Если это объект с полем ddmmyy (структура из CryptoPro)
    if (typeof dateValue === 'object' && dateValue !== null && !(dateValue instanceof Date)) {
      if (dateValue.ddmmyy) {
        // Формат: '26/1/2026' -> '26.01.2026'
        const dateStr = String(dateValue.ddmmyy).trim()
        const match = dateStr.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/)
        if (match) {
          const [, day, month, year] = match
          return `${day.padStart(2, '0')}.${month.padStart(2, '0')}.${year}`
        }
        // Если формат другой, пробуем распарсить как есть
        return dateStr
      }
    }
    
    // Если это уже объект Date
    if (dateValue instanceof Date) {
      if (isNaN(dateValue.getTime())) return 'Неверная дата'
      return dateValue.toLocaleDateString('ru-RU', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
      })
    }
    
    // Если это строка или число
    const date = new Date(dateValue)
    
    // Проверяем, что дата валидна
    if (isNaN(date.getTime())) {
      // Пробуем парсить как строку в разных форматах
      const dateStr = String(dateValue).trim()
      if (dateStr) {
        // Пробуем разные форматы
        const formats = [
          // DD/MM/YYYY или D/M/YYYY (формат из ddmmyy)
          { regex: /(\d{1,2})\/(\d{1,2})\/(\d{4})/, handler: (match) => {
              const [, day, month, year] = match
              return `${day.padStart(2, '0')}.${month.padStart(2, '0')}.${year}`
            }
          },
          // DD.MM.YYYY
          { regex: /(\d{2})\.(\d{2})\.(\d{4})/, handler: (match) => match[0] },
          // YYYY-MM-DD
          { regex: /(\d{4})-(\d{2})-(\d{2})/, handler: (match) => {
              const [, year, month, day] = match
              return `${day}.${month}.${year}`
            }
          },
          // YYYYMMDD
          { regex: /(\d{4})(\d{2})(\d{2})/, handler: (match) => {
              const [, year, month, day] = match
              return `${day}.${month}.${year}`
            }
          }
        ]
        
        for (const format of formats) {
          const match = dateStr.match(format.regex)
          if (match) {
            return format.handler(match)
          }
        }
      }
      return 'Неверная дата'
    }
    
    return date.toLocaleDateString('ru-RU', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    })
  } catch (err) {
    console.warn('Ошибка форматирования даты:', dateValue, err)
    return String(dateValue) || 'Не указано'
  }
}
</script>

<style scoped>
/* Основной контейнер */
.xml-crypto-processor {
  min-height: 100vh;
  background: #1a1a1a;
  display: flex;
  flex-direction: column;
}


/* Основной контент */
.crypto-panel {
  flex: 1;
  max-width: 1400px;
  margin: 0 auto;
  width: 100%;
  padding: 1rem 0;
}

.main-layout {
  display: flex;
  gap: 1rem;
  align-items: flex-start;
}

/* Левый сайдбар */
.sidebar {
  width: 320px;
  flex-shrink: 0;
  position: sticky;
  top: 1rem;
}

/* Основной контент справа */
.main-content {
  flex: 1;
  min-width: 0;
}

/* Карточки */
.card {
  background: #2a2a2a;
  border: 1px solid #3a3a3a;
  border-radius: 8px;
  margin-bottom: 1.5rem;
  overflow: hidden;
}

.card-header {
  padding: 1.25rem 1.5rem;
  background: #252525;
  border-bottom: 1px solid #3a3a3a;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.card-header h2 {
  margin: 0;
  font-size: 1.1rem;
  font-weight: 600;
  color: #ffffff;
}

.card-body {
  padding: 1.5rem;
}

/* Сообщения об ошибках */
.error-message {
  background: #3a2a2a;
  border: 1px solid #5a3a3a;
  border-radius: 8px;
  padding: 1.5rem;
  margin: 2rem;
  max-width: 1400px;
  margin-left: auto;
  margin-right: auto;
}

.error-content h3 {
  margin: 0 0 0.5rem 0;
  font-size: 1.1rem;
  color: #ff6b6b;
}

.error-content p {
  margin: 0 0 1rem 0;
  color: #cccccc;
}

.error-instructions {
  margin: 1rem 0;
  padding: 1rem;
  background: #2a2a2a;
  border-radius: 6px;
  border: 1px solid #4a4a4a;
}

.error-instructions ol {
  margin: 0.5rem 0;
  padding-left: 1.5rem;
  color: #cccccc;
}

.error-instructions li {
  margin: 0.5rem 0;
  line-height: 1.6;
}

.error-instructions code {
  background: #1a1a1a;
  padding: 0.2rem 0.4rem;
  border-radius: 3px;
  font-family: monospace;
  color: #4a9eff;
}

/* Кнопки */
.btn-primary {
  background: #4a9eff;
  color: white;
  border: none;
  padding: 0.625rem 1.25rem;
  border-radius: 6px;
  font-size: 0.9rem;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s;
}

.btn-primary:hover:not(:disabled) {
  background: #5aaeff;
}

.btn-primary:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.btn-secondary {
  background: #3a3a3a;
  color: #ffffff;
  border: 1px solid #4a4a4a;
  padding: 0.5rem 1rem;
  border-radius: 6px;
  font-size: 0.875rem;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s;
}

.btn-secondary:hover:not(:disabled) {
  background: #4a4a4a;
  border-color: #5a5a5a;
}


/* Формы */
.cert-select-wrapper {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.cert-select {
  width: 100%;
  padding: 0.75rem 1rem;
  border: 1px solid #4a4a4a;
  border-radius: 6px;
  font-size: 0.9rem;
  background: #252525;
  color: #ffffff;
  transition: all 0.2s;
  cursor: pointer;
}

.cert-select:hover {
  border-color: #5a5a5a;
}

.cert-select:focus {
  outline: none;
  border-color: #4a9eff;
  box-shadow: 0 0 0 2px rgba(74, 158, 255, 0.2);
}

.xml-textarea {
  width: 100%;
  padding: 1rem;
  border: 1px solid #4a4a4a;
  border-radius: 6px;
  font-family: 'Monaco', 'Menlo', 'Courier New', monospace;
  font-size: 0.875rem;
  line-height: 1.6;
  resize: vertical;
  transition: all 0.2s;
  background: #252525;
  color: #e0e0e0;
}

.xml-textarea:focus {
  outline: none;
  border-color: #4a9eff;
  box-shadow: 0 0 0 2px rgba(74, 158, 255, 0.2);
}

.xml-textarea[readonly] {
  background: #1f1f1f;
  cursor: default;
}

.char-count {
  margin-top: 0.5rem;
  font-size: 0.8rem;
  color: #888888;
  text-align: right;
}

/* Состояния загрузки */
.loading-state {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 1rem;
  padding: 2rem;
  color: #888888;
}

.spinner {
  width: 20px;
  height: 20px;
  border: 2px solid #4a4a4a;
  border-top-color: #4a9eff;
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

.empty-state {
  text-align: center;
  padding: 2rem;
  color: #888888;
}

.empty-state span {
  font-size: 2rem;
  display: block;
  margin-bottom: 0.5rem;
}

.empty-state p {
  margin: 0.5rem 0 0 0;
  font-size: 0.9rem;
}

.empty-hint {
  margin-top: 0.75rem !important;
  font-size: 0.8rem !important;
  color: #888888 !important;
  font-style: italic;
}

/* Информация о сертификате */
.cert-info {
  margin-top: 1.5rem;
  border-top: 1px solid #3a3a3a;
  padding-top: 1.5rem;
}

.cert-info-header {
  margin-bottom: 1rem;
}

.cert-info-header h3 {
  margin: 0;
  font-size: 0.95rem;
  font-weight: 600;
  color: #ffffff;
}

.cert-info-body {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.cert-info-item {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.cert-info-label {
  font-size: 0.8rem;
  color: #888888;
  font-weight: 500;
}

.cert-info-value {
  font-size: 0.875rem;
  color: #e0e0e0;
  word-break: break-word;
}

.cert-thumbprint {
  font-family: 'Monaco', 'Menlo', 'Courier New', monospace;
  font-size: 0.75rem;
  background: #1f1f1f;
  padding: 0.5rem;
  border-radius: 4px;
  border: 1px solid #3a3a3a;
}

/* Результат */
.result-actions {
  display: flex;
  gap: 0.75rem;
}


/* Адаптивность */
@media (max-width: 1024px) {
  .main-layout {
    flex-direction: column;
  }

  .sidebar {
    width: 100%;
    position: static;
  }
}

@media (max-width: 768px) {
  .crypto-panel {
    padding: 1rem 0.5rem;
  }

  .card-body {
    padding: 1rem;
  }

  .cert-select-wrapper {
    flex-direction: column;
  }

  .result-actions {
    flex-direction: column;
  }
}

/* Модальное окно */
.modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.75);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
  padding: 1rem;
  overflow-y: auto;
}

.modal-content {
  background: #2a2a2a;
  border: 1px solid #3a3a3a;
  border-radius: 8px;
  width: 100%;
  max-width: 900px;
  max-height: 90vh;
  display: flex;
  flex-direction: column;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.5);
}

.modal-header {
  padding: 1.5rem;
  background: #252525;
  border-bottom: 1px solid #3a3a3a;
  display: flex;
  justify-content: space-between;
  align-items: center;
  border-radius: 8px 8px 0 0;
}

.modal-header h2 {
  margin: 0;
  font-size: 1.25rem;
  font-weight: 600;
  color: #ffffff;
}

.modal-close {
  background: transparent;
  border: none;
  color: #cccccc;
  font-size: 2rem;
  line-height: 1;
  cursor: pointer;
  padding: 0;
  width: 32px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 4px;
  transition: all 0.2s;
}

.modal-close:hover {
  background: #3a3a3a;
  color: #ffffff;
}

.modal-body {
  padding: 1.5rem;
  overflow-y: auto;
  flex: 1;
}

.modal-section {
  margin-bottom: 1.5rem;
}

.modal-section:last-child {
  margin-bottom: 0;
}

.modal-label {
  display: block;
  margin-bottom: 0.75rem;
  font-size: 0.9rem;
  font-weight: 500;
  color: #cccccc;
}

.modal-textarea {
  width: 100%;
  padding: 1rem;
  border: 1px solid #4a4a4a;
  border-radius: 6px;
  font-family: 'Monaco', 'Menlo', 'Courier New', monospace;
  font-size: 0.875rem;
  line-height: 1.6;
  resize: vertical;
  background: #252525;
  color: #e0e0e0;
  min-height: 200px;
}

.modal-textarea:focus {
  outline: none;
  border-color: #4a9eff;
  box-shadow: 0 0 0 2px rgba(74, 158, 255, 0.2);
}

.modal-footer {
  padding: 1.5rem;
  background: #252525;
  border-top: 1px solid #3a3a3a;
  display: flex;
  justify-content: flex-end;
  gap: 0.75rem;
  border-radius: 0 0 8px 8px;
}

/* Результат проверки */
.verify-result {
  background: #1f1f1f;
  border: 1px solid #3a3a3a;
  border-radius: 6px;
  padding: 1rem;
}

.verify-error {
  color: #ff6b6b;
}

.verify-success {
  color: #51cf66;
}

.verify-summary {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  margin-bottom: 1.5rem;
  padding-bottom: 1.5rem;
  border-bottom: 1px solid #3a3a3a;
}

.verify-summary-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.verify-label {
  font-weight: 500;
  color: #cccccc;
}

.verify-value {
  color: #e0e0e0;
  font-weight: 600;
}

.verify-signatures {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.verify-signature-item {
  background: #252525;
  border: 1px solid #3a3a3a;
  border-radius: 6px;
  padding: 1rem;
}

.verify-signature-item h3 {
  margin: 0 0 0.75rem 0;
  font-size: 1rem;
  font-weight: 600;
  color: #ffffff;
}

.signature-details {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.signature-detail {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.detail-label {
  font-size: 0.85rem;
  color: #888888;
  font-weight: 500;
}

.detail-value {
  font-size: 0.9rem;
  color: #e0e0e0;
  word-break: break-word;
}

.signature-thumbprint {
  font-family: 'Monaco', 'Menlo', 'Courier New', monospace;
  font-size: 0.8rem;
  background: #1f1f1f;
  padding: 0.5rem;
  border-radius: 4px;
  border: 1px solid #3a3a3a;
}

@media (max-width: 768px) {
  .modal-content {
    max-width: 100%;
    max-height: 100vh;
    border-radius: 0;
  }

  .modal-header,
  .modal-body,
  .modal-footer {
    padding: 1rem;
  }

  .modal-footer {
    flex-direction: column;
  }

  .modal-footer button {
    width: 100%;
  }
}
</style>
