const { getDefaultConfig, mergeConfig } = require('@react-native/metro-config');

/**
 * Standalone integration app: the SDK is resolved from node_modules (JFrog artifact),
 * not from the library workspace.
 *
 * @type {import('metro-config').MetroConfig}
 */
module.exports = mergeConfig(getDefaultConfig(__dirname), {});
