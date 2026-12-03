/**
 * Configure Expo transforms and import.meta compatibility for client bundles.
 *
 * @param {object} api - Babel configuration API used to cache this configuration.
 * @returns {object} Babel configuration with the Expo preset and transform options.
 */
module.exports = function (api) {
  api.cache(true);
  return {
    plugins: [require.resolve('./scripts/babel-curve-decoder.cjs')],
    presets: [
      [
        require.resolve('babel-preset-expo', {
          paths: [require.resolve('expo/package.json')],
        }),
        {
          unstable_transformImportMeta: true,
        },
      ],
    ],
  };
};
