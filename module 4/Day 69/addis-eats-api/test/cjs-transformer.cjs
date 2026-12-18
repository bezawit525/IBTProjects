const ts = require('typescript');

module.exports = {
  process(sourceText, sourcePath) {
    const normalized = sourceText
      .replace(/^\s*(?:const|let|var)\s+require\s*=\s*createRequire\([^)]*\);\s*$/gm, '')
      .replace(
        /\bimport\.meta\.url\b/g,
        "require('node:url').pathToFileURL(__filename).href",
      );
    const result = ts.transpileModule(normalized, {
      fileName: sourcePath,
      compilerOptions: {
        allowJs: true,
        target: ts.ScriptTarget.ES2023,
        module: ts.ModuleKind.CommonJS,
        moduleResolution: ts.ModuleResolutionKind.Node10,
        esModuleInterop: true,
        allowSyntheticDefaultImports: true,
        emitDecoratorMetadata: true,
        experimentalDecorators: true,
        resolvePackageJsonExports: false,
        ignoreDeprecations: '6.0',
      },
    });
    return { code: result.outputText };
  },
};
