<template>
  <footer class="app-footer">
    <div class="footer-content">
      <p>&copy; {{ currentYear }} Подписание и шифрование XML. Все права защищены.</p>
    </div>
  </footer>
</template>

<script setup>
const currentYear = new Date().getFullYear()
</script>

<style scoped>
.app-footer {
  background: #252525;
  border-top: 1px solid #3a3a3a;
  margin: 0;
  padding: 0;
  width: 100%;
}

.footer-content {
  max-width: 1400px;
  margin: 0 auto;
  padding: 1rem 0.75rem;
  text-align: center;
}

.footer-content p {
  margin: 0;
  color: #888888;
  font-size: 0.875rem;
}
</style>
