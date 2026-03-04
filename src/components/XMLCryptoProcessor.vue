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

    <!-- Прелоудер / skeleton пока идёт первичная проверка плагина -->
    <div v-if="!isInitFinished" class="plugin-loader">
      <div class="plugin-loader-card">
        <div class="plugin-loader-header">
          <div class="skeleton skeleton-title"></div>
          <div class="skeleton skeleton-badge"></div>
        </div>
        <div class="plugin-loader-body">
          <div class="skeleton skeleton-line"></div>
          <div class="skeleton skeleton-line"></div>
          <div class="skeleton skeleton-line short"></div>
          <div class="plugin-loader-spinner-wrapper">
            <div class="spinner"></div>
            <span>Проверяем наличие CryptoPro плагина…</span>
          </div>
        </div>
      </div>
    </div>

    <!-- Сообщение об ошибке плагина -->
    <div v-else-if="!isPluginAvailable" class="error-message">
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
        <CertificateSidebar
          v-model="selectedCertIndex"
          :is-loading="isLoading"
          :certificates="certificates"
          :selected-certificate="selectedCertificate"
          @refresh="loadCertificates"
          @certificate-change="onCertificateChange"
        />

        <!-- Основной контент справа -->
        <main class="main-content">
          <!-- Табы для режимов подписи -->
          <div class="tabs-card">
            <div class="tabs-header">
              <button
                class="tab-button"
                :class="{ 'is-active': activeTab === 'xml' }"
                @click="activeTab = 'xml'"
              >
                Подпись XML
              </button>
              <button
                class="tab-button"
                :class="{ 'is-active': activeTab === 'xml-smev' }"
                @click="activeTab = 'xml-smev'"
              >
                Подпись XML (PersonalSignature)
              </button>
              <button
                class="tab-button"
                :class="{ 'is-active': activeTab === 'file' }"
                @click="activeTab = 'file'"
              >
                Подпись File
              </button>
            </div>

            <div class="tabs-body">
              <!-- Ввод XML (обычная enveloped подпись) -->
              <XmlInputCard v-if="activeTab === 'xml'" v-model="xmlInput" />

              <!-- Ввод XML для подписи с PersonalSignature (используется тот же xmlInput) -->
              <div v-else-if="activeTab === 'xml-smev'">
                <XmlInputCard v-model="xmlInput" />
                <div class="personal-sign-actions">
                  <button
                    class="btn-primary"
                    :disabled="!canSign"
                    @click="handleSign"
                  >
                    Подписать с PersonalSignature
                  </button>
                </div>
              </div>

              <!-- Подпись файла по File API -->
              <FileSignCard
                v-else
                :is-loading="isLoading"
                :has-selected-certificate="hasSelectedCertificate"
                @sign-file="handleSignFile"
              />
            </div>
          </div>

          <!-- Результат -->
          <ResultCard v-model="result" />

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
    <VerifyModal
      v-model="showVerifyModal"
      v-model:xml="verifyXmlInput"
      :verify-result="verifyResult"
      :is-loading="isLoading"
      @close="closeVerifyModal"
      @verify="handleVerifyInModal"
    />
  </div>
</template>

<script setup>
import { ref, computed, onMounted, watch } from 'vue'
import { useCryptoPro } from '@/composables/useCryptoPro'
import { downloadFile, signedFileName } from '@/tools'
import AppHeader from './AppHeader.vue'
import AppFooter from './AppFooter.vue'
import CertificateSidebar from './CertificateSidebar.vue'
import XmlInputCard from './XmlInputCard.vue'
import FileSignCard from './FileSignCard.vue'
import ResultCard from './ResultCard.vue'
import VerifyModal from './VerifyModal.vue'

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
  signXMLWithPersonalSignatureBlock,
  verifyXMLSignature,
  encryptXMLDocument,
  decryptXMLDocument,
  signAndEncryptXMLDocument,
  signFileWithSelectedCertificate
} = useCryptoPro()

const xmlInput = ref('')
const activeTab = ref('xml')
const isInitFinished = ref(false)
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
  isInitFinished.value = true
})

watch(certificates, (newCerts) => {
  if (newCerts.length > 0) {
    // Если есть выбранный сертификат, проверяем его индекс
    if (selectedCertificate.value) {
      const currentIndex = newCerts.findIndex(cert => cert.thumbprint === selectedCertificate.value.thumbprint)
      if (currentIndex >= 0) {
        selectedCertIndex.value = currentIndex
        return
      }
    }
    // Если выбранного сертификата нет или он не найден, используем индекс из модели
    if (selectedCertIndex.value < newCerts.length) {
      selectCertificate(newCerts[selectedCertIndex.value])
    }
  }
}, { immediate: true })

watch(xmlInput, (newValue) => {
  // Очищаем результат при очистке поля XML
  if (!newValue || newValue.trim() === '') {
    result.value = ''
  }
})

const onCertificateChange = (index) => {
  selectedCertIndex.value = index
  if (certificates.value[index]) {
    selectCertificate(certificates.value[index])
  }
}

const handleSign = async () => {
  try {
    let signedXml

    // Обычная enveloped подпись XML
    if (activeTab.value === 'xml') {
      signedXml = await signXMLDocument(xmlInput.value)
    }

    // Подпись SOAP XML с добавлением блока PersonalSignature
    if (activeTab.value === 'xml-smev') {
      signedXml = await signXMLWithPersonalSignatureBlock(xmlInput.value)
    }

    if (!signedXml) {
      result.value = 'Ошибка: не удалось сформировать подпись'
      return
    }

    result.value = signedXml
    downloadFile(signedXml, signedFileName('signed-document', 'xml'), 'application/xml')
  } catch (err) {
    console.error('Ошибка подписания:', err)
    result.value = `Ошибка подписания: ${err.message}`
  }
}

const handleSignFile = async (file) => {
  try {
    if (!file) {
      result.value = 'Ошибка: Файл не выбран'
      return
    }

    if (!hasSelectedCertificate.value) {
      result.value = 'Ошибка: Не выбран сертификат для подписания файла'
      return
    }

    // Используем File API-подпись через CryptoPro (см. документацию:
    // https://docs.cryptopro.ru/cades/plugin/plugin-samples/plugin-samples-fileapi)
    const signature = await signFileWithSelectedCertificate(file)
    result.value = signature
    const baseName = file.name.replace(/\.[^.]+$/, '') || 'file'
    downloadFile(signature, signedFileName(`${baseName}-signed`, 'sig'), 'application/octet-stream')
  } catch (err) {
    console.error('Ошибка подписания файла:', err)
    result.value = `Ошибка подписания файла: ${err.message || err}`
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
    const signedXml = await signXMLWithXAdESFormat(xmlInput.value)
    result.value = signedXml
    downloadFile(signedXml, signedFileName('signed-xades', 'xml'), 'application/xml')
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

const handleVerifyInModal = async (options = {}) => {
  try {
    if (!verifyXmlInput.value || verifyXmlInput.value.trim() === '') {
      verifyResult.value = { error: 'Поле XML документ пустое' }
      return
    }
    
    const method = options.method || 'local'
    console.log(`Начало проверки подписи в модальном окне (метод: ${method})...`)
    
    const verificationOptions = {
      method,
      filename: 'signed-document.xml'
    }
    
    const verificationResult = await verifyXMLSignature(verifyXmlInput.value, verificationOptions)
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
</script>

<style>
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

.plugin-loader {
  flex: 1;
  max-width: 1400px;
  margin: 0 auto;
  width: 100%;
  padding: 2rem 0;
  display: flex;
  justify-content: center;
  align-items: flex-start;
}

.plugin-loader-card {
  width: 100%;
  max-width: none;
  background: #2a2a2a;
  border-radius: 8px;
  border: 1px solid #3a3a3a;
  box-shadow: 0 12px 30px rgba(0, 0, 0, 0.4);
}

.plugin-loader-header {
  padding: 1.25rem 1.5rem;
  border-bottom: 1px solid #3a3a3a;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.plugin-loader-body {
  padding: 1.5rem;
}

.plugin-loader-spinner-wrapper {
  margin-top: 1.5rem;
  display: flex;
  align-items: center;
  gap: 0.75rem;
  color: #bbbbbb;
  font-size: 0.9rem;
}

.skeleton {
  position: relative;
  overflow: hidden;
  background: #333333;
  border-radius: 999px;
}

.skeleton::after {
  content: '';
  position: absolute;
  inset: 0;
  transform: translateX(-100%);
  background: linear-gradient(
    90deg,
    rgba(255, 255, 255, 0) 0%,
    rgba(255, 255, 255, 0.08) 50%,
    rgba(255, 255, 255, 0) 100%
  );
  animation: skeleton-shimmer 1.2s infinite;
}

.skeleton-title {
  width: 160px;
  height: 18px;
}

.skeleton-badge {
  width: 90px;
  height: 16px;
}

.skeleton-line {
  width: 100%;
  height: 10px;
  margin-bottom: 0.5rem;
  border-radius: 6px;
}

.skeleton-line.short {
  width: 70%;
}

@keyframes skeleton-shimmer {
  100% {
    transform: translateX(100%);
  }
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

.tabs-card {
  margin-bottom: 1.5rem;
}

.tabs-header {
  display: inline-flex;
  background: #252525;
  border-radius: 999px;
  padding: 0.25rem;
  border: 1px solid #3a3a3a;
  margin-bottom: 1rem;
}

.tab-button {
  border: none;
  background: transparent;
  color: #cccccc;
  padding: 0.35rem 0.9rem;
  border-radius: 999px;
  font-size: 0.85rem;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s;
}

.tab-button.is-active {
  background: #4a9eff;
  color: #ffffff;
}

.tab-button:not(.is-active):hover {
  background: #303030;
}

.tabs-body {
  margin-top: 0.25rem;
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

.file-input-row {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  margin-bottom: 0.75rem;
}

.file-input {
  color: #e0e0e0;
}

.file-input-hidden {
  display: none;
}

.file-dropzone {
  position: relative;
  border: 2px dashed #4a4a4a;
  border-radius: 8px;
  padding: 1.25rem 1rem;
  display: flex;
  align-items: center;
  gap: 0.75rem;
  cursor: pointer;
  background: #252525;
  transition: all 0.2s;
}

.file-dropzone:hover {
  border-color: #5a5a5a;
  background: #2c2c2c;
}

.file-dropzone.is-drag-over {
  border-color: #4a9eff;
  background: #1f2a3a;
  box-shadow: 0 0 0 2px rgba(74, 158, 255, 0.25);
}

.file-dropzone-icon {
  font-size: 1.8rem;
}

.file-dropzone-text {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
}

.file-dropzone-title {
  font-size: 0.95rem;
  font-weight: 500;
  color: #ffffff;
}

.file-dropzone-subtitle {
  font-size: 0.8rem;
  color: #aaaaaa;
}

.file-info {
  font-size: 0.85rem;
  color: #cccccc;
}

.file-name {
  font-weight: 500;
}

.file-hint {
  font-size: 0.8rem;
  color: #888888;
  margin: 0 0 0.75rem 0;
}

.file-hint a {
  color: #4a9eff;
  text-decoration: none;
}

.file-hint a:hover {
  text-decoration: underline;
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

.personal-sign-actions {
  margin-top: 0.75rem;
  display: flex;
  justify-content: flex-end;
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
