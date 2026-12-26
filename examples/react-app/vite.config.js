import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

/* The oldest browsers that Lozema supports. */
export default defineConfig({ plugins: [react()], base: './', build: { target: ['chrome120', 'firefox128', 'safari17'] } });
