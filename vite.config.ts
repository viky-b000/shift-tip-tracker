import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // Served from https://viky-b000.github.io/shift-tip-tracker/
  base: '/shift-tip-tracker/',
})
