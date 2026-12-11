const { withGradleProperties, withAppBuildGradle } = require('expo/config-plugins');

/**
 * Expo config plugin that ensures arm64-v8a target ABI and allows unsigned/debug-signed
 * local & CI APK builds when release keystore environment variables are not provided.
 */
function withAndroidApkConfig(config) {
  config = withGradleProperties(config, (cfg) => {
    const props = cfg.modResults;
    const setProp = (key, value) => {
      const existing = props.find((p) => p.type === 'property' && p.key === key);
      if (existing) {
        existing.value = value;
      } else {
        props.push({ type: 'property', key, value });
      }
    };
    setProp('reactNativeArchitectures', 'arm64-v8a');
    return cfg;
  });

  config = withAppBuildGradle(config, (cfg) => {
    if (cfg.modResults.language === 'groovy') {
      let contents = cfg.modResults.contents;
      const hasCustomKeystore =
        process.env.ANDROID_KEYSTORE_PATH &&
        process.env.ANDROID_KEYSTORE_PASSWORD &&
        process.env.ANDROID_KEY_ALIAS &&
        process.env.ANDROID_KEY_PASSWORD;

      if (!hasCustomKeystore) {
        // Ensure release builds can be installed directly onto personal Android devices
        contents = contents.replace(
          /release\s*\{[\s\S]*?signingConfig\s+signingConfigs\.release/m,
          (match) => match.replace('signingConfigs.release', 'signingConfigs.debug')
        );
      }
      cfg.modResults.contents = contents;
    }
    return cfg;
  });

  return config;
}

module.exports = withAndroidApkConfig;
