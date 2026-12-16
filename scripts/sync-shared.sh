#!/usr/bin/env bash
# Copies the shared contracts this app consumes from the backend, verbatim.
# Run after any backend change to src/shared: `yarn sync:shared`.
# Keep the list minimal — only what /v1/admin/** endpoints actually use.
set -euo pipefail
SRC="$(cd "$(dirname "$0")/../../ecc-backend/src/shared" && pwd)"
DST="$(cd "$(dirname "$0")/../src/shared" && pwd)"
FILES=(
  enums/index.ts
  errors/codes.ts
  constants/trust.ts
  constants/account-lifecycle.ts
  taxonomy/egypt.ts
  # Held until round 4 set 3 part B: taxonomy/skills.ts and
  # taxonomy/skill-taxonomy.ts stay at the PR #24 copy. PR #19's level scales
  # (BACKGROUND, LICENCE, required levelScales) need the skills editor's
  # scale picker first. Add them back here with that work.
  taxonomy/categories.ts
  taxonomy/block-reasons.ts
  taxonomy/attributes.ts
  taxonomy/producer-account-groups.ts
  taxonomy/producer-account-types.ts
  dto/common.ts
  dto/name.ts
  dto/auth.ts
  dto/phone.ts
  dto/admin-auth.ts
  dto/admin-moderation.ts
  dto/admin-booking-attention.ts
  dto/admin-project.ts
  dto/admin-user.ts
  dto/report.ts
  dto/verification.ts
  dto/category.ts
  dto/media.ts
  dto/project.ts
  dto/admin-metrics.ts
  dto/admin-talent-block.ts
  dto/producer.ts
  dto/talent.ts
)
for f in "${FILES[@]}"; do
  mkdir -p "$DST/$(dirname "$f")"
  cp "$SRC/$f" "$DST/$f"
done
echo "[sync:shared] copied ${#FILES[@]} files from ecc-backend/src/shared"
