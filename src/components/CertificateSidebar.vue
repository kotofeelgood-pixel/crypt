<template>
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
          <p class="empty-hint">
            Убедитесь, что сертификат установлен в хранилище "Личное" (My), а не в
            "Доверенные корневые центры сертификации"
          </p>
        </div>
        <div v-else class="cert-select-wrapper">
          <select v-model="model" @change="onCertificateChange" class="cert-select">
            <option v-for="(cert, index) in certificates" :key="index" :value="index">
              {{ cert.subjectName }} (до {{ formatDate(cert.validTo) }})
            </option>
          </select>
          <button class="btn-secondary" @click="handleRefresh" :disabled="isLoading">
            <span>🔄</span>
            Обновить
          </button>
        </div>

        <div
          v-if="selectedCertificate && !isLoading && certificates.length > 0"
          class="cert-info"
        >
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
              <span class="cert-info-value cert-thumbprint">
                {{ selectedCertificate.thumbprint }}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  </aside>
</template>

<script setup>
import { formatDate } from '@/tools'

const props = defineProps({
  isLoading: {
    type: Boolean,
    default: false
  },
  certificates: {
    type: Array,
    default: () => []
  },
  selectedCertificate: {
    type: Object,
    default: null
  }
})

const emit = defineEmits(['refresh', 'certificateChange'])

const model = defineModel({
  type: Number,
  default: 0
})

const onCertificateChange = (event) => {
  const value = Number(event?.target?.value ?? model.value)
  emit('certificateChange', value)
}

const handleRefresh = () => {
  emit('refresh')
}
</script>

