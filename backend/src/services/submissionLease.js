export function createSubmissionLeaseHeartbeat(
  renewLease,
  { intervalMs = 30_000, onError = console.error } = {},
) {
  let stopped = false;
  let pendingRenewal = Promise.resolve();
  const timer = setInterval(() => {
    pendingRenewal = pendingRenewal.then(async () => {
      if (!stopped) await renewLease();
    }).catch(onError);
  }, intervalMs);
  timer.unref?.();

  return async function stopHeartbeat() {
    if (!stopped) {
      stopped = true;
      clearInterval(timer);
    }
    await pendingRenewal;
  };
}
