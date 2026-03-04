<template>
  <div v-if="model" class="card result">
    <div class="card-header">
      <h2>Результат</h2>
      <div class="result-actions">
        <button class="btn-secondary" @click="copyResult">
          Копировать
        </button>
        <button class="btn-secondary" @click="downloadResult">
          Скачать результат
        </button>
      </div>
    </div>
    <div class="card-body">
      <textarea v-model="model" class="xml-textarea" rows="12" readonly></textarea>
    </div>
  </div>
</template>

<script setup>
const model = defineModel({
  type: String,
  default: ''
})

const copyResult = async (event) => {
  if (!model.value) return

  try {
    await navigator.clipboard.writeText(model.value)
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

const downloadResult = () => {
  if (!model.value) return

  const blob = new Blob([model.value], { type: 'application/xml' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = 'result.xml'
  a.click()
  URL.revokeObjectURL(url)
}
</script>

