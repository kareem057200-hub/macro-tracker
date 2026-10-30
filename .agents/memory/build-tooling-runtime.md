---
name: Code generation runtime
description: Node runtime requirement for the workspace API code generator.
---
Run API code generation with Node 22 or newer even if the interactive shell defaults to Node 20.

**Why:** The installed code generator uses `Map.groupBy`, which is absent in Node 20; generation can partially update the React client before failing on Zod.

**How to apply:** Check the runtime for codegen, use an available newer Node runtime, and rerun the complete generation command after a partial failure. Do not patch generated files to work around the toolchain.
