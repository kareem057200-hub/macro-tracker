const SOURCES = new Map([
  ['Text', 'AppText'],
  ['TextInput', 'AppTextInput'],
]);

module.exports = function appTypographyPlugin({ types }) {
  return {
    name: 'macro-tracker-app-typography',
    visitor: {
      Program: {
        exit(programPath, state) {
          const filename = String(state.filename ?? '').replace(/\\/g, '/');
          if (!filename.includes('/artifacts/macro-tracker/')) return;
          if (filename.endsWith('/components/AppTypography.tsx')) return;

          const additions = [];
          for (const declaration of programPath.get('body')) {
            if (!declaration.isImportDeclaration()) continue;
            if (!['react-native', 'react-native-web'].includes(declaration.node.source.value)) continue;
            if (declaration.node.importKind === 'type') continue;

            const remaining = [];
            let changed = false;
            for (const specifier of declaration.node.specifiers) {
              const importedName = types.isImportSpecifier(specifier)
                ? (types.isIdentifier(specifier.imported) ? specifier.imported.name : specifier.imported.value)
                : null;
              const appComponent = importedName ? SOURCES.get(importedName) : undefined;
              if (!appComponent || specifier.importKind === 'type') {
                remaining.push(specifier);
                continue;
              }

              additions.push(types.importDeclaration(
                [types.importSpecifier(types.cloneNode(specifier.local), types.identifier(appComponent))],
                types.stringLiteral('@/components/AppTypography'),
              ));
              changed = true;
            }

            if (changed) {
              if (remaining.length) declaration.node.specifiers = remaining;
              else declaration.remove();
            }
          }

          if (additions.length) programPath.unshiftContainer('body', additions);
        },
      },
    },
  };
};
