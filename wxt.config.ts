import { defineConfig } from 'wxt';

export default defineConfig({
  modules: ['@wxt-dev/module-svelte'],
  manifest: {
    name: 'page-can',
    key: 'MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAsSv3xWW1qs1/xrgc/RMFV1YnT8np+btLLfEMC4ax6d3TI38mN6Y9YLGk3xxWWt0WshR+AkO1HH4eU0scv8A1d6lnZ0O7UDp8b5QhePzpulOGJNoi6bF3uA+h5hWzzW9/XV2+rDD7WPCfdfJEErW/HbnDiMuAGO+8SaPYIOTrsnb+2d2lH0KfdTU+cNcNQseUD4vWEjg893qzCj243Ro2dOUCE0KBHA4sl49nnQMgiTY1X0acMuHVd3vQ96/qfj+FZUy3mO0eUfm24EXGbHI+o+tPimR/iS4+AnMDYB8NbICcSyW0Oy3v4pxFnmWbXfjIL9/NlqrBEGxFghw1WXQHpQIDAQAB',
    description: 'Favoriler, yer imleri, odak takibi ve yapılacaklar için sade yeni sekme deneyimi.',
    version: '0.1.0',
    permissions: [
      'storage',
      'bookmarks',
      'alarms',
      'notifications',
      'idle',
      'favicon',
      'scripting',
      'unlimitedStorage',
    ],
    host_permissions: [
      'https://www.youtube.com/*',
      'https://music.youtube.com/*',
    ],
    icons: {
      16: 'icons/icon-16.png',
      32: 'icons/icon-32.png',
      48: 'icons/icon-48.png',
      128: 'icons/icon-128.png',
    },
  },
});
