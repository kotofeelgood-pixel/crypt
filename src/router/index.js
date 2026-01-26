import { createRouter, createWebHistory } from 'vue-router'
import XMLCryptoView from '../views/XMLCryptoView.vue'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/',
      name: 'xml-crypto',
      component: XMLCryptoView,
    },
  ],
})

export default router
