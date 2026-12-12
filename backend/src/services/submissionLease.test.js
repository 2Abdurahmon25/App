import assert from "node:assert/strict";
import { test } from "node:test";
import { createSubmissionLeaseHeartbeat } from "./submissionLease.js";

test("submission lease heartbeat renews while work remains active and stops cleanly", async () => {
  let renewalCount = 0;
  let reportedError;
  const stop = createSubmissionLeaseHeartbeat(
    async () => {
      renewalCount += 1;
    },
    {
      intervalMs: 5,
      onError(error) {
        reportedError = error;
      },
    },
  );

  await new Promise((resolve) => setTimeout(resolve, 150));
  await stop();
  const stoppedCount = renewalCount;
  await new Promise((resolve) => setTimeout(resolve, 15));

  assert.ok(stoppedCount >= 2);
  assert.equal(renewalCount, stoppedCount);
  assert.equal(reportedError, undefined);
});

test("submission lease heartbeat reports renewal errors without rejecting cleanup", async () => {
  let reportedError;
  const stop = createSubmissionLeaseHeartbeat(
    async () => {
      throw new Error("lease renewal failed");
    },
    {
      intervalMs: 5,
      onError(error) {
        reportedError = error;
      },
    },
  );

  await new Promise((resolve) => setTimeout(resolve, 10));
  await assert.doesNotReject(stop);
  assert.match(reportedError.message, /lease renewal failed/);
});
