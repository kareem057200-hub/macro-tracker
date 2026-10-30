---
name: Code generation runtime
description: Node runtime requirement for the workspace API code generator.
---
Run API code generation with Node 22 or newer even if the interactive shell defaults to Node 20.

**Why:** The installed code generator uses `Map.groupBy`, which is absent in Node 20; generation can partially update the React client before failing on Zod.

**How to apply:** Check the runtime for codegen, use an available newer Node runtime, and rerun the complete generation command after a partial failure. Do not patch generated files to work around the toolchain.

## Publishing log interpretation

The Linux React Native DevTools `libglib-2.0.so.0` warning is not, by itself, evidence of a bundle failure.

**Why:** Complete iOS and Android production bundles have succeeded in this environment despite that warning. An abruptly truncated Android build log did not include an exit reason, so memory pressure remained a hypothesis rather than a confirmed out-of-memory kill.

**How to apply:** Identify the last completed publishing phase, inspect any actual exit reason, and distinguish debugger installation warnings from Metro compilation failures. Compare build resource limits before attributing abrupt termination to application code.
