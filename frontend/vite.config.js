import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  base: "/Task-Management/",
  plugins: [react()],
  server: {
    port: 3000
  }
})
