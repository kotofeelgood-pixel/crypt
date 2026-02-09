<template>
  <div v-if="visible" class="modal-overlay" @click.self="handleClose">
    <div class="modal-content">
      <div class="modal-header">
        <h2>Проверка подписи XML</h2>
        <button class="modal-close" @click="handleClose">×</button>
      </div>
      <div class="modal-body">
        <div class="modal-section">
          <label class="modal-label">XML файл для проверки:</label>
          <div
            class="file-dropzone"
            :class="{ 'is-drag-over': isFileDragOver }"
            @click="triggerFileSelect"
            @dragover.prevent="onFileDragOver"
            @dragleave.prevent="onFileDragLeave"
            @drop.prevent="onFileDrop"
          >
            <div class="file-dropzone-icon">📂</div>
            <div class="file-dropzone-text">
              <div class="file-dropzone-title">
                Перетащите XML файл сюда
              </div>
              <div class="file-dropzone-subtitle">
                или нажмите, чтобы выбрать файл
              </div>
              <div class="file-info" v-if="selectedFileName">
                <span class="file-name">{{ selectedFileName }}</span>
              </div>
            </div>
            <input
              ref="fileInputRef"
              type="file"
              accept=".xml,text/xml"
              class="file-input-hidden"
              @change="onFileChange"
            />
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

              <div
                v-if="verifyResult.signatures && verifyResult.signatures.length > 0"
                class="verify-signatures"
              >
                <div
                  v-for="(sig, index) in verifyResult.signatures"
                  :key="index"
                  class="verify-signature-item"
                >
                  <h3>Подпись {{ index + 1 }}</h3>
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
                    <div
                      v-if="sig.issuerName && sig.issuerName !== 'Неизвестно'"
                      class="signature-detail"
                    >
                      <span class="detail-label">Издатель:</span>
                      <span class="detail-value">{{ sig.issuerName }}</span>
                    </div>
                    <div v-if="sig.thumbprint" class="signature-detail">
                      <span class="detail-label">Отпечаток:</span>
                      <span class="detail-value signature-thumbprint">
                        {{ sig.thumbprint }}
                      </span>
                    </div>
                    <div v-if="sig.dssData?.signerCertificate" class="signature-detail">
                      <span class="detail-label">Сертификат:</span>
                      <button
                        type="button"
                        class="btn-download-cert"
                        @click="handleDownloadCertificate(sig.dssData.signerCertificate, sig.thumbprint || sig.serialNumber)"
                      >
                        <span class="btn-download-icon">↓</span>
                        <span>СКАЧАТЬ</span>
                      </button>
                    </div>
                    <div v-if="sig.message && sig.message !== sig.error" class="signature-detail">
                      <span class="detail-label">Сообщение:</span>
                      <span class="detail-value">{{ sig.message }}</span>
                    </div>
                    <div v-if="sig.error" class="signature-detail">
                      <span class="detail-label">Ошибка:</span>
                      <span class="verify-error">{{ sig.error }}</span>
                    </div>
                    <div v-if="sig.signatureType" class="signature-detail">
                      <span class="detail-label">Тип подписи:</span>
                      <span class="detail-value">{{ sig.signatureType }}</span>
                    </div>
                    <div v-if="sig.verificationTime" class="signature-detail">
                      <span class="detail-label">Время проверки:</span>
                      <span class="detail-value">{{ new Date(sig.verificationTime).toLocaleString('ru-RU') }}</span>
                    </div>
                    <div v-if="sig.notBefore && sig.notAfter" class="signature-detail">
                      <span class="detail-label">Срок действия сертификата:</span>
                      <span class="detail-value">
                        {{ sig.notBefore }} — {{ sig.notAfter }}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
      <div class="modal-footer">
        <button class="btn-secondary" @click="handleClose">Закрыть</button>
        <button
          v-if="verifyResult && !verifyResult.error"
          type="button"
          class="btn-report"
          :disabled="isReportLoading"
          @click="handleDownloadReport"
        >
          <span class="btn-report-icon">↓</span>
          <span>ФАЙЛ ОТЧЕТА</span>
        </button>
        <button
          class="btn-primary"
          @click="handleVerify"
          :disabled="!selectedFileName || isLoading"
        >
          Проверить подпись
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { getReportFile, downloadCertificate } from '@/services/dss-api'

const props = defineProps({
  verifyResult: {
    type: Object,
    default: null
  },
  isLoading: {
    type: Boolean,
    default: false
  }
})

const emit = defineEmits(['close', 'verify'])

const visible = defineModel({
  type: Boolean,
  default: false
})

const xml = defineModel('xml', {
  type: String,
  default: ''
})

const fileInputRef = ref(null)
const isFileDragOver = ref(false)
const selectedFileName = ref('')
const isReportLoading = ref(false)

const handleClose = () => {
  emit('close')
  // Очищаем выбранный файл и XML при закрытии
  selectedFileName.value = ''
  xml.value = ''
  if (fileInputRef.value) {
    fileInputRef.value.value = ''
  }
}

const handleVerify = () => {
  emit('verify', { method: 'dss-api' })
}

const handleDownloadReport = async () => {
  if (isReportLoading.value) return
  isReportLoading.value = true
  try {
    const { blob, filename } = await getReportFile()
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    a.style.display = 'none'
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  } catch (err) {
    console.error('Ошибка загрузки отчёта:', err)
    alert(`Не удалось загрузить отчёт: ${err.message}`)
  } finally {
    isReportLoading.value = false
  }
}

const handleDownloadCertificate = (base64Certificate, identifier) => {
  try {
    // Формируем имя файла на основе отпечатка или серийного номера
    const filename = identifier 
      ? `certificate_${identifier.substring(0, 16)}.cer`
      : 'certificate.cer'
    
    downloadCertificate(base64Certificate, filename)
  } catch (err) {
    console.error('Ошибка скачивания сертификата:', err)
    alert(`Не удалось скачать сертификат: ${err.message}`)
  }
}

const triggerFileSelect = () => {
  if (fileInputRef.value) {
    fileInputRef.value.click()
  }
}

const onFileDragOver = () => {
  isFileDragOver.value = true
}

const onFileDragLeave = () => {
  isFileDragOver.value = false
}

const onFileDrop = (event) => {
  const files = event?.dataTransfer?.files
  if (files && files[0]) {
    loadFile(files[0])
  }
  isFileDragOver.value = false
}

const onFileChange = (event) => {
  const files = event?.target?.files
  if (files && files[0]) {
    loadFile(files[0])
  }
}

const loadFile = (file) => {
  if (!file) {
    return
  }

  // Проверяем тип файла
  const isValidType = file.type === 'text/xml' || 
                      file.type === 'application/xml' ||
                      file.name.toLowerCase().endsWith('.xml') ||
                      file.type === ''

  if (!isValidType) {
    alert('Пожалуйста, выберите XML файл')
    return
  }

  selectedFileName.value = `${file.name} (${(file.size / 1024).toFixed(2)} KB)`

  // Читаем файл как текст
  const reader = new FileReader()
  reader.onload = (e) => {
    const content = e.target?.result
    if (typeof content === 'string') {
      xml.value = content
    }
  }
  reader.onerror = () => {
    alert('Ошибка при чтении файла')
    selectedFileName.value = ''
  }
  reader.readAsText(file, 'UTF-8')
  }
</script>

<style scoped>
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
  margin-bottom: 1rem;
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
  flex: 1;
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
  margin-top: 0.5rem;
}

.file-name {
  font-weight: 500;
}

.file-input-hidden {
  display: none;
}

.btn-report {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  padding: 0.5rem 1rem;
  font-size: 0.875rem;
  font-weight: 500;
  color: #888;
  background: #3a3a3a;
  border: 1px solid #4a4a4a;
  border-radius: 6px;
  cursor: pointer;
  transition: background 0.2s, color 0.2s;
}

.btn-report:hover:not(:disabled) {
  background: #454545;
  color: #ccc;
}

.btn-report:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.btn-report-icon {
  font-size: 1rem;
  line-height: 1;
}

.btn-download-cert {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  padding: 0.4rem 0.8rem;
  font-size: 0.875rem;
  font-weight: 500;
  color: #4a9eff;
  background: transparent;
  border: 1px solid #4a9eff;
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.2s;
}

.btn-download-cert:hover {
  background: rgba(74, 158, 255, 0.1);
  color: #5aaeff;
  border-color: #5aaeff;
}

.btn-download-icon {
  font-size: 1rem;
  line-height: 1;
}
</style>

