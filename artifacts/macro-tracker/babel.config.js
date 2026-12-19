module.exports = function configureBabel(api) {
  api.cache(true);
  const path = require('node:path');
  const expoPackage = require.resolve('expo/package.json');
  return {
    presets: [
      require.resolve('babel-preset-expo', { paths: [path.dirname(expoPackage)] }),
    ],
    plugins: [require('./babel-plugin-app-typography.cjs')],
  };
};
