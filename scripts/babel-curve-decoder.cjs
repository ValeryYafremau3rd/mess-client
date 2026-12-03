/** Let the bundled Curve25519 runtime use its existing UTF-16 fallback on Hermes. */
module.exports = function ({ types: t }) {
  return {
    visitor: {
      VariableDeclarator(path, state) {
        const filename = (state.filename || '').replace(/\\/g, '/');
        if (
          !filename.endsWith('/@privacyresearch/curve25519-typescript/lib/built/curveasm.js') ||
          !t.isIdentifier(path.node.id, { name: 'UTF16Decoder' }) ||
          !t.isConditionalExpression(path.node.init)
        ) return;

        // React Native exposes TextDecoder but accepts only UTF-8. Emscripten
        // already decodes UTF-16 manually when this optional decoder is absent.
        const initializer = path.node.init;
        path.node.init = t.callExpression(
          t.functionExpression(null, [], t.blockStatement([
            t.tryStatement(
              t.blockStatement([t.returnStatement(initializer)]),
              t.catchClause(t.identifier('error'), t.blockStatement([
                t.returnStatement(t.unaryExpression('void', t.numericLiteral(0))),
              ])),
            ),
          ])),
          [],
        );
      },
    },
  };
};
