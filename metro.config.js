const path = require("path");
const { getDefaultConfig } = require("expo/metro-config");

const projectRoot = __dirname;
const config = getDefaultConfig(projectRoot);

// Standalone app: only watch this project, not the user home/old monorepo.
config.watchFolders = [projectRoot];
config.resolver.nodeModulesPaths = [path.resolve(projectRoot, "node_modules")];
config.serializer.polyfillModuleNames = [
  path.resolve(projectRoot, "src/polyfills/domException.js"),
  ...(config.serializer.polyfillModuleNames || [])
];

const tanstackLegacyEntries = {
  "@tanstack/react-query": path.resolve(
    projectRoot,
    "node_modules/@tanstack/react-query/build/legacy/index.js"
  ),
  "@tanstack/query-core": path.resolve(
    projectRoot,
    "node_modules/@tanstack/query-core/build/legacy/index.js"
  )
};

const defaultResolveRequest = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (tanstackLegacyEntries[moduleName]) {
    return {
      type: "sourceFile",
      filePath: tanstackLegacyEntries[moduleName]
    };
  }

  if (defaultResolveRequest) {
    return defaultResolveRequest(context, moduleName, platform);
  }

  return context.resolveRequest(context, moduleName, platform);
};

module.exports = config;
