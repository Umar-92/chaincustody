const BLOCKED_MUTATION_OPS = [
  'updateOne',
  'findOneAndUpdate',
  'deleteOne',
  'findOneAndDelete',
  'deleteMany',
];

function createImmutableError(modelName, operation) {
  const err = new Error(
    `403 Forbidden: ${modelName} records are write-once and immutable (${operation} is prohibited).`
  );
  err.status = 403;
  err.statusCode = 403;
  err.code = 'IMMUTABLE_RECORD';
  return err;
}

/**
 * Enforces write-once immutability on append-only forensic/audit schemas
 * by rejecting update and delete operations with an HTTP 403 error.
 */
export function applyImmutableHooks(schema, modelName) {
  for (const op of BLOCKED_MUTATION_OPS) {
    schema.pre(op, async function blockImmutableMutation() {
      throw createImmutableError(modelName, op);
    });
  }

  // Also block document-level instance.deleteOne() calls.
  schema.pre('deleteOne', { document: true, query: false }, async function blockDocDelete() {
    throw createImmutableError(modelName, 'deleteOne');
  });
}
