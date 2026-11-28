const config = {
  appId: 'com.intervallog.app',
  appName: 'Interval Log',
  webDir: 'dist',
  bundledWebRuntime: false,
  server: {
    androidScheme: 'https',
  },
  plugins: {
    LocalNotifications: {
      smallIcon: 'ic_stat_interval',
      iconColor: '#4A7C59',
    },
  },
};

export default config;
