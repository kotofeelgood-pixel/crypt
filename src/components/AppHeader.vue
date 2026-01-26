<template>
  <header class="app-header">
    <div class="header-content">
      <h1 class="app-title">CRYPT PRO</h1>
      <div v-if="isPluginAvailable" class="header-operations">
        <button 
          class="btn-operation" 
          @click="$emit('sign')" 
          :disabled="!canSign || isLoading"
        >
          Подписать XML
        </button>
        <button 
          class="btn-operation" 
          @click="handleSignXAdESClick" 
          :disabled="!canSign || isLoading"
        >
          Подписать (XAdES)
        </button>
        <button 
          class="btn-operation" 
          @click="$emit('verify')" 
          :disabled="!canVerify || isLoading"
        >
          Проверить подпись
        </button>
        <button 
          class="btn-operation" 
          @click="$emit('encrypt')" 
          :disabled="!canEncrypt || isLoading"
        >
          Зашифровать
        </button>
        <button 
          class="btn-operation" 
          @click="$emit('decrypt')" 
          :disabled="!canDecrypt || isLoading"
        >
          Расшифровать
        </button>
        <button 
          class="btn-operation btn-primary-action" 
          @click="$emit('signAndEncrypt')" 
          :disabled="!canSignAndEncrypt || isLoading"
        >
          Подписать и зашифровать
        </button>
      </div>
    </div>
  </header>
</template>

<script setup>
defineProps({
  isPluginAvailable: {
    type: Boolean,
    default: false
  },
  isLoading: {
    type: Boolean,
    default: false
  },
  canSign: {
    type: Boolean,
    default: false
  },
  canVerify: {
    type: Boolean,
    default: false
  },
  canEncrypt: {
    type: Boolean,
    default: false
  },
  canDecrypt: {
    type: Boolean,
    default: false
  },
  canSignAndEncrypt: {
    type: Boolean,
    default: false
  }
})

const emit = defineEmits(['sign', 'sign-x-a-d-e-s', 'verify', 'encrypt', 'decrypt', 'sign-and-encrypt', 'refresh'])

const handleSignXAdESClick = () => {
  console.log('Кнопка XAdES нажата!')
  emit('sign-x-a-d-e-s')
}
</script>

<style scoped>
.app-header {
  /* background: #2a2a2a;
  border-bottom: 1px solid #3a3a3a; */
  position: sticky;
  top: 0;
  z-index: 100;
}

.header-content {
  background: #2a2a2a;
  border: 1px solid #3a3a3a;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  max-width: 1400px;
  margin: 0 auto;
  padding: 1.5rem;
  border-radius: 5px;
}

.app-title {
  font-size: 1.75rem;
  font-weight: 600;
  color: #ffffff;
  margin: 0;
  white-space: nowrap;
}

.header-operations {
  display: flex;
  gap: 0.75rem;
  flex-wrap: wrap;
  flex: 1;
  justify-content: flex-end;
}

.header-actions {
  display: flex;
  gap: 1rem;
  flex-shrink: 0;
}

.btn-refresh {
  background: #3a3a3a;
  border: 1px solid #4a4a4a;
  color: #ffffff;
  padding: 0.5rem 1rem;
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.2s;
  font-size: 1rem;
}

.btn-refresh:hover:not(:disabled) {
  background: #4a4a4a;
  border-color: #5a5a5a;
}

.btn-refresh:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.btn-operation {
  background: #3a3a3a;
  border: 1px solid #4a4a4a;
  color: #cccccc;
  padding: 0.625rem 1.25rem;
  border-radius: 6px;
  font-size: 0.875rem;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s;
  white-space: nowrap;
}

.btn-operation:hover:not(:disabled) {
  background: #4a4a4a;
  border-color: #5a5a5a;
  color: #ffffff;
}

.btn-operation.active {
  background: #4a9eff;
  border-color: #4a9eff;
  color: #ffffff;
}

.btn-operation:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.btn-primary-action {
  background: #4a9eff;
  border-color: #4a9eff;
  color: #ffffff;
}

.btn-primary-action:hover:not(:disabled) {
  background: #5aaeff;
  border-color: #5aaeff;
}

@media (max-width: 1024px) {
  .header-content {
    flex-wrap: wrap;
  }

  .header-operations {
    order: 3;
    width: 100%;
    justify-content: flex-start;
    margin-top: 1rem;
  }
}

@media (max-width: 768px) {
  .app-header {
    padding: 1rem 0.5rem;
  }

  .header-content {
    padding: 0 0.25rem;
  }

  .app-title {
    font-size: 1.5rem;
  }

  .header-operations {
    flex-direction: column;
  }

  .btn-operation {
    width: 100%;
  }
}
</style>
