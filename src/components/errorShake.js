const SHAKE_CLASS = "is-error-shake";
const ERROR_SELECTOR = '[role="alert"], .error, .form-error, .auth-error, .is-wrong';

let lastSubmitBtn = null;
let lastSubmitTime = 0;

export function triggerErrorShake(element) {
  if (!(element instanceof HTMLElement)) return;
  element.classList.remove(SHAKE_CLASS);
  // Force reflow so rapid repeated errors re-trigger the animation.
  void element.offsetWidth;
  element.classList.add(SHAKE_CLASS);
  element.addEventListener(
    "animationend",
    () => element.classList.remove(SHAKE_CLASS),
    { once: true },
  );
}

function getFormSubmitButton(form) {
  if (!form) return null;
  return form.querySelector('button[type="submit"], input[type="submit"]');
}

export function initGlobalErrorShake() {
  if (typeof window === "undefined" || window.__academiaErrorShakeInit) return;
  window.__academiaErrorShakeInit = true;

  // Remember the most recently clicked button for async API error responses.
  document.addEventListener(
    "click",
    (event) => {
      const btn = event.target?.closest?.('button[type="submit"], input[type="submit"], button');
      if (btn) {
        lastSubmitBtn = btn;
        lastSubmitTime = Date.now();
      }
    },
    true,
  );

  // HTML5 validation errors (runs in capture phase because 'invalid' does not bubble).
  document.addEventListener(
    "invalid",
    (event) => {
      const form = event.target?.form;
      const submitBtn = getFormSubmitButton(form);
      if (submitBtn) {
        triggerErrorShake(submitBtn);
      }
    },
    true,
  );

  // Restrict observation to the React application root. The observer still
  // detects dynamically rendered error alerts without watching unrelated DOM.
  const appRoot = document.getElementById("root") || document.body;
  const observer = new MutationObserver((mutations) => {
    if (!lastSubmitBtn || Date.now() - lastSubmitTime > 4000) return;

    for (const mutation of mutations) {
      for (const node of mutation.addedNodes) {
        if (!(node instanceof HTMLElement)) continue;
        if (node.matches(ERROR_SELECTOR) || node.querySelector(ERROR_SELECTOR)) {
          triggerErrorShake(lastSubmitBtn);
          lastSubmitTime = 0;
          return;
        }
      }
      if (
        mutation.type === "attributes" &&
        mutation.target instanceof HTMLElement &&
        mutation.target.matches(ERROR_SELECTOR)
      ) {
        triggerErrorShake(lastSubmitBtn);
        lastSubmitTime = 0;
        return;
      }
    }
  });

  observer.observe(appRoot, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["class", "role"],
  });
}
