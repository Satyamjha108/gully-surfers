import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.gullysurfers.india',
  appName: 'GULLY SURFERS',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
  android: {
    backgroundColor: '#0e1424',
    allowMixedContent: false,
  },
};

export default config;
