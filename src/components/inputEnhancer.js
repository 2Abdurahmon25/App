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
  root.querySelectorAll("input").forEach(enhanceInput);
}

export function initInputEnhancers() {
  if (typeof window === "undefined" || window.__academiaInputEnhancerInit) return;
  window.__academiaInputEnhancerInit = true;

  scanInputs(document);

  const observer = new MutationObserver((mutations) => {
    for (const mutation of mutations) {
      for (const node of mutation.addedNodes) {
        if (!(node instanceof HTMLElement)) continue;
        if (node.tagName === "INPUT") {
          enhanceInput(node);
        } else {
          scanInputs(node);
        }
      }
    }
  });

  observer.observe(document.body, { childList: true, subtree: true });

  // Ensure pressing Enter inside any form input submits the form.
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
