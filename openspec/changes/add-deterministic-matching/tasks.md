# Tasks

## 1. Test-first contract

- [x] 1.1 Validate this change strictly with OpenSpec.
- [x] 1.2 Check in the versioned `suffix-v1` acceptance corpus.
- [x] 1.3 Add red tests traced to FR-12 through FR-18 for normalization, stemming, occurrence, threshold, examples, isolation, privacy, and no-AI behavior.
- [x] 1.4 Add a matching-quality eval case and a reproducible 10,000-subscription benchmark skeleton.

## 2. Pure matching implementation

- [x] 2.1 Implement shared NFKC/case/apostrophe canonicalization and Unicode tokenization.
- [x] 2.2 Implement immutable, ordered `suffix-v1` rule tables and conservative route selection.
- [x] 2.3 Implement canonical configured-item preparation, empty-item rejection, and byte-identical deduplication.
- [x] 2.4 Implement exact term and contiguous ordered phrase occurrence with one count per distinct item.
- [x] 2.5 Implement fixed 60% ceiling decisions and immutable per-channel/per-subscription evaluation.
- [x] 2.6 Ensure matching logs/results omit post bodies and configured term text and use no AI runtime component.

## 3. Green and gates

- [x] 3.1 Make the corpus and unit/integration tests green without changing the specified expectations.
- [x] 3.2 Run the documented benchmark and record reference hardware, dataset, warm-up, iterations, timing boundary, and p95.
- [x] 3.3 Pass strict typecheck, lint, tests, coverage, traceability, build, and the no-AI release audit.
- [ ] 3.4 Complete independent spec, code, and security review and resolve all critical/high findings.
- [ ] 3.5 Mark tasks complete and archive only after every gate passes.
