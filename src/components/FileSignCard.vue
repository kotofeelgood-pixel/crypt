<template>
  <div class="card file-sign">
    <div class="card-header">
      <h2>📁 Подпись файла (File API)</h2>
    </div>
    <div class="card-body">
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
            Перетащите файл сюда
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
          class="file-input-hidden"
          @change="onFileChange"
        />
      </div>
      <button
        class="btn-primary "
        @click="handleSignClick"
        :disabled="!selectedFileName || !hasSelectedCertificate || isLoading"
      >
        Подписать файл
      </button>
    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue'

const props = defineProps({
  isLoading: {
    type: Boolean,
    default: false
  },
  hasSelectedCertificate: {
    type: Boolean,
    default: false
  }
})

const emit = defineEmits(['sign-file'])

const selectedFile = ref(null)
const selectedFileName = ref('')
const fileInputRef = ref(null)
const isFileDragOver = ref(false)

const setSelectedFile = (file) => {
  if (file) {
    selectedFile.value = file
    selectedFileName.value = `${file.name} (${file.size} байт)`
  } else {
    selectedFile.value = null
    selectedFileName.value = ''
  }
}

const onFileChange = (event) => {
  const files = event?.target?.files
  if (files && files[0]) {
    setSelectedFile(files[0])
  } else {
    setSelectedFile(null)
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
    setSelectedFile(files[0])
  } else {
    setSelectedFile(null)
  }
  isFileDragOver.value = false
}

const handleSignClick = () => {
  if (selectedFile.value) {
    emit('sign-file', selectedFile.value)
  }
}
</script>

<style scoped>
.file-dropzone {
  margin-bottom: 2rem;
}
</style>

