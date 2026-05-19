(function () {
  var ATTRS = ["bis_skin_checked", "bis_use", "bis_register"];

  function strip(root) {
    if (!root || root.nodeType !== 1) return;
    if (root.removeAttribute) {
      for (var i = 0; i < ATTRS.length; i++) {
        if (root.hasAttribute(ATTRS[i])) root.removeAttribute(ATTRS[i]);
      }
      if (root.hasAttribute("data-bis-config")) root.removeAttribute("data-bis-config");
      if (root.hasAttribute("data-dynamic-id")) root.removeAttribute("data-dynamic-id");
    }
    if (root.querySelectorAll) {
      for (var j = 0; j < ATTRS.length; j++) {
        root.querySelectorAll("[" + ATTRS[j] + "]").forEach(function (el) {
          el.removeAttribute(ATTRS[j]);
        });
      }
    }
  }

  function blockAttr(name) {
    return ATTRS.indexOf(String(name).toLowerCase()) !== -1;
  }

  strip(document.documentElement);

  var originalSetAttribute = Element.prototype.setAttribute;
  Element.prototype.setAttribute = function (name, value) {
    if (blockAttr(name)) {
      this.removeAttribute(name);
      return;
    }
    return originalSetAttribute.call(this, name, value);
  };

  var originalSetAttributeNS = Element.prototype.setAttributeNS;
  Element.prototype.setAttributeNS = function (ns, name, value) {
    if (blockAttr(name)) {
      this.removeAttribute(name);
      return;
    }
    return originalSetAttributeNS.call(this, ns, name, value);
  };

  var mo = new MutationObserver(function (ms) {
    ms.forEach(function (m) {
      if (m.type === "attributes") {
        strip(m.target);
      } else {
        m.addedNodes.forEach(function (n) {
          strip(n);
        });
      }
    });
  });
  mo.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["bis_skin_checked", "bis_use", "bis_register", "data-bis-config"],
    childList: true,
    subtree: true,
  });

  if (document.readyState === "loading") {
    document.addEventListener(
      "DOMContentLoaded",
      function () {
        strip(document.documentElement);
      },
      { once: true },
    );
  }
})();
