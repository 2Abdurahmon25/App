const CLEARABLE_TYPES = new Set(["text", "search", "email", "password", "url", "tel", "number"]);

function setNativeValue(input, value) {
  const descriptor = Object.getOwnPropertyDescriptor(
    window.HTMLInputElement.prototype,
    "value",
  );
  if (descriptor && descriptor.set) {
    descriptor.set.call(input, value);
  } else {
    input.value = value;
  }
  input.dispatchEvent(new Event("input", { bubbles: true }));
  input.dispatchEvent(new Event("change", { bubbles: true }));
}

function enhanceInput(input) {
  if (!(input instanceof HTMLInputElement)) return;
  if (input.dataset.clearEnhanced === "true") return;
  const type = (input.getAttribute("type") || "text").toLowerCase();
  if (!CLEARABLE_TYPES.has(type)) return;
  if (input.disabled || input.readOnly) return;
  if (input.closest(".ac-input-wrap")) return;

  input.dataset.clearEnhanced = "true";

  const wrapper = document.createElement("span");
  wrapper.className = "ac-input-wrap";
  if (input.value) wrapper.classList.add("has-value");

  const clearBtn = document.createElement("button");
  clearBtn.type = "button";
  clearBtn.className = "ac-input-clear";
  clearBtn.setAttribute("aria-label", "Clear input");
  clearBtn.textContent = "×";

  input.parentNode.insertBefore(wrapper, input);
  wrapper.appendChild(input);
  wrapper.appendChild(clearBtn);

  const syncValue = () => {
    wrapper.classList.toggle("has-value", Boolean(input.value));
  };

  input.addEventListener("input", syncValue);
  input.addEventListener("change", syncValue);

  clearBtn.addEventListener("click", (event) => {
    event.preventDefault();
    if (!input.value) return;
    input.classList.add("is-dissolving");
    setTimeout(() => {
      setNativeValue(input, "");
      input.classList.remove("is-dissolving");
      syncValue();
      input.focus();
    }, 180);
  });
}

function scanInputs(root = document) {
  if (!root.querySelectorAll) return;
  if (root instanceof HTMLInputElement) {
    enhanceInput(root);
    return;
  }
  if (root instanceof Element && root.matches("input")) {
    enhanceInput(root);
  }
  root.querySelectorAll("input").forEach(enhanceInput);
}

export function initInputEnhancers() {
  if (typeof window === "undefined" || window.__academiaInputEnhancerInit) return;
  window.__academiaInputEnhancerInit = true;

  const appRoot = document.getElementById("root") || document.body;
  scanInputs(appRoot);

  // Batch React's DOM insertions into one scan per frame instead of repeatedly
  // walking every inserted subtree during a burst of mutations.
  const pendingRoots = new Set();
  let scanFrame = 0;

  const flushPendingScans = () => {
    scanFrame = 0;
    for (const node of pendingRoots) {
      if (node.isConnected) scanInputs(node);
    }
    pendingRoots.clear();
  };

  const observer = new MutationObserver((mutations) => {
    for (const mutation of mutations) {
      for (const node of mutation.addedNodes) {
        if (node instanceof Element) pendingRoots.add(node);
      }
    }
    if (pendingRoots.size && !scanFrame) {
      scanFrame = window.requestAnimationFrame(flushPendingScans);
    }
  });

  observer.observe(appRoot, { childList: true, subtree: true });

  // Preserve native Enter-to-submit behavior for supported form inputs.
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" || event.defaultPrevented) return;
    const target = event.target;
    if (!(target instanceof HTMLInputElement)) return;
    const form = target.form;
    if (!form) return;
    const type = (target.getAttribute("type") || "text").toLowerCase();
    if (type === "button" || type === "submit" || type === "reset") return;
    if (typeof form.requestSubmit === "function") {
      event.preventDefault();
      form.requestSubmit();
    }
  });
}
