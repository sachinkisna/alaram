import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    optimizeDeps: {
      include: ['react', 'react-dom', 'react-dom/client', 'lucide-react'],
    },
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@': path.resolve(__dirname, '.'),
        'react-native': path.resolve(__dirname, 'src/runtime/react-native.tsx'),
        'react-native-safe-area-context': path.resolve(__dirname, 'src/runtime/safe-area-context.tsx'),
        'expo-router': path.resolve(__dirname, 'src/runtime/expo-router.tsx'),
        'expo-status-bar': path.resolve(__dirname, 'src/runtime/expo-status-bar.tsx'),
        '@react-native-async-storage/async-storage': path.resolve(__dirname, 'src/runtime/async-storage.ts'),
        'expo-notifications': path.resolve(__dirname, 'src/runtime/expo-notifications.ts'),
        'expo-av': path.resolve(__dirname, 'src/runtime/expo-av.ts'),
        'expo-haptics': path.resolve(__dirname, 'src/runtime/expo-haptics.ts'),
        'expo-sensors': path.resolve(__dirname, 'src/runtime/expo-sensors.ts'),
        'lucide-react-native': path.resolve(__dirname, 'src/runtime/lucide-react-native.ts'),
      },
    },
    server: {
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
