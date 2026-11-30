#!/bin/sh
# Keep SDK credentials local to this project; never add them to Git or uploads.
set -eu
TASK_ROOT=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
export CLOUDSDK_CONFIG="$TASK_ROOT/.gcloud"
export CLOUDSDK_CORE_DISABLE_USAGE_REPORTING=true
if [ -z "${CLOUDSDK_PYTHON:-}" ]; then
  CLOUDSDK_PYTHON=$(command -v python3)
  export CLOUDSDK_PYTHON
fi
exec "$TASK_ROOT/.tools/google-cloud-sdk/bin/gcloud" "$@"
