(() => {
  "use strict";

  const STORAGE_KEY = "nainsCart";
  const MAX_QTY = 99;
  const $ = (selector) => document.querySelector(selector);
  const $$ = (selector) => document.querySelectorAll(selector);
  const money = (value) => "Rs. " + value.toLocaleString("en-US");

  const catalog = new Map();
  $$(".add-to-cart").forEach((button) => {
    const { id, name, price } = button.dataset;
    const image = button.closest(".product-card").querySelector("img");
    catalog.set(id, { name, price: Number(price), image: image.src, alt: image.alt });
  });

  const loadCart = () => {
    const cart = new Map();
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
      saved.forEach(([id, qty]) => {
        if (catalog.has(id) && Number.isInteger(qty) && qty > 0) {
          cart.set(id, Math.min(qty, MAX_QTY));
        }
      });
    } catch (error) {
      cart.clear();
    }
    return cart;
  };

  const cart = loadCart();

  const saveCart = () => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify([...cart]));
    } catch (error) {
      return false;
    }
    return true;
  };

  const getLines = () => [...cart].map(([id, qty]) => ({ id, qty, ...catalog.get(id) }));
  const getTotal = (lines) => lines.reduce((sum, line) => sum + line.price * line.qty, 0);

  const makeButton = (action, id, label, content, className) => {
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.action = action;
    button.dataset.id = id;
    button.setAttribute("aria-label", label);
    button.innerHTML = content;
    if (className) button.className = className;
    return button;
  };

  const makeElement = (tag, text, className) => {
    const element = document.createElement(tag);
    if (text !== undefined) element.textContent = text;
    if (className) element.className = className;
    return element;
  };

  const renderCart = () => {
    const lines = getLines();
    const count = lines.reduce((sum, line) => sum + line.qty, 0);
    const total = getTotal(lines);
    const list = $("#cartItems");
    list.replaceChildren();

    lines.forEach((line) => {
      const item = makeElement("li", undefined, "cart-item");
      const image = new Image(64, 70);
      image.src = line.image;
      image.alt = line.alt;

      const info = makeElement("div");
      const quantity = makeElement("div", undefined, "qty");
      quantity.append(
        makeButton("decrease", line.id, "Decrease quantity of " + line.name, "&minus;"),
        makeElement("span", line.qty),
        makeButton("increase", line.id, "Increase quantity of " + line.name, "+")
      );
      info.append(makeElement("strong", line.name), makeElement("small", money(line.price) + " each"), quantity);

      const side = makeElement("div", undefined, "cart-side");
      side.append(
        makeElement("span", money(line.price * line.qty)),
        makeButton("remove", line.id, "Remove " + line.name, '<i class="bi bi-trash3" aria-hidden="true"></i>', "remove-item")
      );

      item.append(image, info, side);
      list.append(item);
    });

    $("#cartCount").textContent = count;
    $("#summaryItems").textContent = count;
    $("#summarySubtotal").textContent = money(total);
    $("#summaryTotal").textContent = money(total);
    $("#cartEmpty").hidden = count > 0;
    $("#cartFooter").hidden = count === 0;
  };

  const updateCart = (id, qty) => {
    if (qty <= 0) {
      cart.delete(id);
    } else {
      cart.set(id, Math.min(qty, MAX_QTY));
    }
    saveCart();
    renderCart();
  };

  const showToast = (text) => {
    $("#toastText").textContent = text;
    if (window.bootstrap) {
      bootstrap.Toast.getOrCreateInstance($("#cartToast"), { delay: 2000 }).show();
    }
  };

  $$(".add-to-cart").forEach((button) => {
    button.addEventListener("click", () => {
      const { id, name } = button.dataset;
      $("#orderMessage").textContent = "";
      updateCart(id, (cart.get(id) || 0) + 1);
      showToast(name + " added to your bag.");
    });
  });

  $("#cartItems").addEventListener("click", (event) => {
    const button = event.target.closest("button[data-action]");
    if (!button) return;
    const { action, id } = button.dataset;
    const qty = cart.get(id) || 0;
    updateCart(id, action === "increase" ? qty + 1 : action === "decrease" ? qty - 1 : 0);
    const next = $('#cartItems button[data-action="' + action + '"][data-id="' + id + '"]');
    (next || $("#cartPanel .btn-close")).focus();
  });

  const createInvoice = (customer, lines) => {
    const doc = new window.jspdf.jsPDF({ unit: "mm", format: "a4" });
    const now = new Date();
    const stamp = now.getFullYear() + String(now.getMonth() + 1).padStart(2, "0") + String(now.getDate()).padStart(2, "0");
    const number = "NP-" + stamp + "-" + String(now.getTime()).slice(-6);
    const date = now.toLocaleDateString("en-GB", { day: "2-digit", month: "long", year: "numeric" });
    const ink = [14, 35, 31];
    const gold = [197, 162, 99];
    let y = 0;

    const style = (size, color, weight = "normal") => {
      doc.setFont("helvetica", weight);
      doc.setFontSize(size);
      doc.setTextColor(...color);
    };

    const tableHead = () => {
      doc.setFillColor(...ink);
      doc.rect(15, y, 180, 10, "F");
      style(9, [255, 255, 255], "bold");
      doc.text("PERFUME", 19, y + 6.5);
      doc.text("QTY", 120, y + 6.5, { align: "center" });
      doc.text("UNIT PRICE", 158, y + 6.5, { align: "right" });
      doc.text("AMOUNT", 191, y + 6.5, { align: "right" });
      y += 10;
    };

    doc.setFillColor(...ink);
    doc.rect(0, 0, 210, 42, "F");
    doc.setFillColor(...gold);
    doc.rect(0, 42, 210, 1.5, "F");
    style(22, [228, 204, 151], "bold");
    doc.text("NAINS PERFUME", 15, 21);
    style(9, [213, 221, 218]);
    doc.text("THE ART OF LUXURY FRAGRANCE", 15, 29);
    style(20, [255, 255, 255]);
    doc.text("INVOICE", 195, 24, { align: "right" });

    style(10, ink, "bold");
    doc.text("BILLED TO", 15, 57);
    doc.text("INVOICE DETAILS", 130, 57);
    style(10, [60, 60, 60]);
    y = 64;
    [customer.name, customer.email, customer.phone, customer.address, customer.city].forEach((value) => {
      const wrapped = doc.splitTextToSize(value, 100);
      doc.text(wrapped, 15, y);
      y += wrapped.length * 5.5;
    });
    doc.text("Invoice No: " + number, 130, 64);
    doc.text("Order Date: " + date, 130, 69.5);

    y = Math.max(y + 8, 100);
    tableHead();

    lines.forEach((line, index) => {
      if (y > 260) {
        doc.addPage();
        y = 20;
        tableHead();
      }
      if (index % 2 === 0) {
        doc.setFillColor(248, 245, 238);
        doc.rect(15, y, 180, 10, "F");
      }
      style(10, [40, 40, 40]);
      doc.text(line.name, 19, y + 6.5);
      doc.text(String(line.qty), 120, y + 6.5, { align: "center" });
      doc.text(money(line.price), 158, y + 6.5, { align: "right" });
      doc.text(money(line.price * line.qty), 191, y + 6.5, { align: "right" });
      y += 10;
    });

    if (y > 245) {
      doc.addPage();
      y = 20;
    }

    doc.setDrawColor(...gold);
    doc.line(15, y + 3, 195, y + 3);
    style(10, [60, 60, 60]);
    doc.text("Subtotal", 130, y + 12);
    doc.text(money(getTotal(lines)), 191, y + 12, { align: "right" });
    doc.text("Delivery", 130, y + 19);
    doc.text("Complimentary", 191, y + 19, { align: "right" });
    doc.setFillColor(...ink);
    doc.rect(125, y + 24, 70, 12, "F");
    style(12, [228, 204, 151], "bold");
    doc.text("TOTAL", 130, y + 32);
    doc.text(money(getTotal(lines)), 191, y + 32, { align: "right" });

    style(10, ink);
    doc.text("Thank you for choosing NAINS PERFUME.", 105, 282, { align: "center" });

    doc.save("NAINS-Invoice-" + number + ".pdf");
    return number;
  };

  $("#checkoutForm").addEventListener("submit", (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const message = $("#orderMessage");
    const fields = {
      name: $("#customerName"),
      email: $("#customerEmail"),
      phone: $("#customerPhone"),
      address: $("#customerAddress"),
      city: $("#customerCity")
    };

    Object.values(fields).forEach((field) => {
      field.value = field.value.trim();
      const unsupported = /[^\x20-\x7E -ÿ]/.test(field.value);
      field.setCustomValidity(unsupported ? "Please use English letters so the invoice prints correctly." : "");
    });

    if (!form.reportValidity() || cart.size === 0) return;

    if (!window.jspdf) {
      message.textContent = "The invoice tool could not load. Check your internet connection and refresh the page.";
      message.scrollIntoView({ block: "nearest" });
      return;
    }

    const customer = Object.fromEntries(Object.entries(fields).map(([key, field]) => [key, field.value]));
    const number = createInvoice(customer, getLines());
    cart.clear();
    saveCart();
    renderCart();
    form.reset();
    message.textContent = "Thank you. Invoice " + number + " has been generated.";
  });

  $("#checkoutForm").addEventListener("input", (event) => event.target.setCustomValidity(""));

  const applyFilter = (target, filter) => {
    $$("#" + target + " .product-item").forEach((item) => {
      item.hidden = filter !== "all" && item.dataset.category !== filter;
    });
    $$('.filter-btn[data-target="' + target + '"]').forEach((button) => {
      const active = button.dataset.filter === filter;
      button.classList.toggle("active", active);
      button.setAttribute("aria-pressed", String(active));
    });
  };

  $$(".filter-btn, .category-link").forEach((control) => {
    control.addEventListener("click", () => applyFilter(control.dataset.target, control.dataset.filter));
  });

  $$("#mainNav a:not(.dropdown-toggle)").forEach((link) => {
    link.addEventListener("click", () => {
      const menu = $("#mainNav");
      if (window.bootstrap && menu.classList.contains("show")) {
        bootstrap.Collapse.getOrCreateInstance(menu).hide();
      }
    });
  });

  const bindDemoForm = (formId, messageId, text) => {
    $(formId).addEventListener("submit", (event) => {
      event.preventDefault();
      $(messageId).textContent = text;
      event.currentTarget.reset();
    });
  };

  bindDemoForm("#newsletterForm", "#newsletterMessage", "Thank you. This is a demo, so your email has not been stored.");
  bindDemoForm("#contactForm", "#contactMessage", "Thank you. This is a demo, so your message has not been sent.");

  const video = $("#heroVideo");
  const toggle = $("#videoToggle");

  const syncToggle = () => {
    toggle.innerHTML = '<i class="bi bi-' + (video.paused ? "play" : "pause") + '-fill" aria-hidden="true"></i>';
    toggle.setAttribute("aria-label", (video.paused ? "Play" : "Pause") + " background video");
  };

  video.addEventListener("play", syncToggle);
  video.addEventListener("pause", syncToggle);
  toggle.addEventListener("click", () => {
    if (video.paused) {
      video.play().catch(syncToggle);
    } else {
      video.pause();
    }
  });

  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    video.removeAttribute("autoplay");
    video.pause();
  }

  syncToggle();
  $("#year").textContent = new Date().getFullYear();
  renderCart();
})();