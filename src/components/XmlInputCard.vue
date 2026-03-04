<template>
  <div class="card xml-input">
    <div class="card-header">
      <h2>📄 XML документ</h2>
    </div>
    <div class="card-body">
      <textarea
        v-model="model"
        placeholder="Вставьте XML документ для подписания или шифрования..."
        class="xml-textarea"
        rows="12"
      ></textarea>
      <div class="char-count" v-if="model">
        {{ model.length }} символов
      </div>
    </div>
  </div>
</template>

<script setup>
const model = defineModel({
  type: String,
  default: ''
})
</script>

