<template>
  <div v-if="visible" class="modal-overlay" @click.self="handleClose">
    <div class="modal-content">
      <div class="modal-header">
        <h2>Проверка подписи XML</h2>
        <button class="modal-close" @click="handleClose">×</button>
      </div>
      <div class="modal-body">
        <div class="modal-section">
          <label class="modal-label">XML документ для проверки:</label>
          <textarea
            v-model="xml"
            placeholder="Вставьте подписанный XML документ..."
            class="modal-textarea"
            rows="8"
          ></textarea>
          <div class="char-count" v-if="xml">
            {{ xml.length }} символов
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
        <button class="btn-secondary" @click="handleClose">Закрыть</button>
        <button
          class="btn-primary"
          @click="handleVerify"
          :disabled="!xml || xml.trim() === '' || isLoading"
        >
          Проверить подпись
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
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

const handleClose = () => {
  emit('close')
}

const handleVerify = () => {
  emit('verify')
}
</script>

