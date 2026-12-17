import { defineConfig } from 'vite';

// Відносні шляхи — збірку можна заливати на портали як є
export default defineConfig({ base: './', server: { host: true } });
