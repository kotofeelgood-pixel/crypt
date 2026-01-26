<template>
  <div class="xml-crypto-processor">
    <!-- Заголовок -->
    <AppHeader
      :is-plugin-available="isPluginAvailable"
      :is-loading="isLoading"
      :can-sign="canSign"
      :can-verify="!!xmlInput"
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
      <div v-if="result" class="card result">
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

const canSign = computed(() => {
  return hasSelectedCertificate.value && xmlInput.value.trim().length > 0
})

const canEncrypt = computed(() => {
  return xmlInput.value.trim().length > 0 && recipientCertificates.value.length > 0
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
  try {
    result.value = await signXMLWithXAdESFormat(xmlInput.value)
  } catch (err) {
    console.error('Ошибка подписания XAdES:', err)
    result.value = `Ошибка подписания XAdES: ${err.message}`
  }
}

const handleVerify = async () => {
  try {
    const verificationResult = await verifyXMLSignature(xmlInput.value)
    if (verificationResult.isValid) {
      result.value = `Подпись действительна.\nПодписанты:\n${verificationResult.signatures.map(s => `- ${s.subjectName}`).join('\n')}`
    } else {
      result.value = 'Подпись недействительна'
    }
  } catch (err) {
    console.error('Ошибка проверки:', err)
    result.value = `Ошибка проверки подписи: ${err.message}`
  }
}

const handleEncrypt = async () => {
  try {
    if (recipientCertificates.value.length === 0) {
      // Если получатели не выбраны, используем текущий сертификат
      if (selectedCertificate.value) {
        recipientCertificates.value = [selectedCertificate.value]
      } else {
        throw new Error('Необходимо выбрать сертификаты получателей')
      }
    }
    result.value = await encryptXMLDocument(xmlInput.value, recipientCertificates.value)
  } catch (err) {
    console.error('Ошибка шифрования:', err)
    result.value = `Ошибка шифрования: ${err.message}`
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

const formatDate = (dateString) => {
  if (!dateString) return ''
  const date = new Date(dateString)
  return date.toLocaleDateString('ru-RU')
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
</style>
