fetch("api/data.php")
  .then(async (res) => {
    if (res.status === 401) return location.replace("./login.html");
    const body = await res.json();
    if (!res.ok) throw new Error(body.message);
    startDemo(body);
  })
  .catch(() => {
    document.body.textContent = "Bazaga ulanib bo‘lmadi. Apache va MySQL ishlayotganini tekshiring.";
  });

function startDemo() {
  const page = document.querySelector("#page");
  const notice = document.querySelector("#notice");
  const formatter = new Intl.NumberFormat("uz-UZ");
  let data = JSON.parse(
    localStorage.getItem(DATA_KEY) || '{"products":[],"moves":[]}'
  );
  let period = 7;
  let nextNotice = "";

  document.querySelector("#app").hidden = false;

  function today(offset = 0) {
    const date = new Date();
    date.setDate(date.getDate() + offset);
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${date.getFullYear()}-${month}-${day}`;
  }

  function text(value) {
    const node = document.createElement("span");
    node.textContent = String(value ?? "");
    return node.innerHTML.replaceAll('"', "&quot;").replaceAll("'", "&#39;");
  }

  function units(value) {
    return `${formatter.format(value)} dona`;
  }

  function money(value) {
    return `${formatter.format(value)} so‘m`;
  }

  function save(next) {
    localStorage.setItem(DATA_KEY, JSON.stringify(next));
    data = next;
  }

  function go(route, message) {
    nextNotice = message;
    if (location.hash === `#${route}`) render();
    else location.hash = route;
  }

  function productFor(id) {
    return data.products.find((product) => product.id === id);
  }

  function productLink(product) {
    return product
      ? `<a href="#tovar/${text(product.id)}">${text(product.name)}</a>`
      : "—";
  }

  function link(label, route, primary = false) {
    return `<a class="btn ${primary ? "primary" : ""}" href="#${text(route)}">${text(label)}</a>`;
  }

  function heading(title, subtitle = "", actions = "") {
    return `<header class="heading">
      <div><h1>${text(title)}</h1><p>${text(subtitle)}</p></div>
      <div class="actions">${actions}</div>
    </header>`;
  }

  function panel(title, content) {
    return `<section class="panel"><h2>${text(title)}</h2>${content}</section>`;
  }

  function table(headers, rows) {
    if (!rows.length) return '<p class="muted">Hozircha yozuvlar yo‘q.</p>';

    return `<div class="table-wrap"><table>
      <thead><tr>${headers.map((title) => `<th scope="col">${text(title)}</th>`).join("")}</tr></thead>
      <tbody>${rows.map((row) =>
        `<tr>${row.map((cell) => `<td>${cell}</td>`).join("")}</tr>`
      ).join("")}</tbody>
    </table></div>`;
  }

  function metrics(items) {
    return `<div class="metrics">${items.map(([label, value, color = ""]) =>
      `<div class="panel metric">
        <small>${text(label)}</small>
        <strong class="${color}">${text(value)}</strong>
      </div>`
    ).join("")}</div>`;
  }

  function status(product) {
    if (product.quantity === 0) {
      return '<span class="badge red">Mavjud emas</span>';
    }
    if (product.quantity < product.minimum) {
      return '<span class="badge low">Mavjud · kam qoldiq</span>';
    }
    return '<span class="badge green">Mavjud</span>';
  }

  function totals(moves) {
    const result = { incoming: 0, outgoing: 0, revenue: 0, cost: 0 };

    for (const move of moves) {
      if (move.type === "in") result.incoming += move.quantity;
      if (move.type === "out") result.outgoing += move.quantity;
      if (move.reason === "sale") {
        result.revenue += move.quantity * move.unitPrice;
        result.cost += move.costTotal;
      }
    }

    return result;
  }

  function movesFor(product) {
    return data.moves.filter((move) => move.productId === product.id);
  }

  function historyTable(moves, showProductName = true) {
    const headers = [
      "Sana", ...(showProductName ? ["Tovar"] : []),
      "Amal", "Miqdor", "Birlik narxi", "Keyingi qoldiq",
    ];

    const rows = [...moves].reverse().map((move) => {
      const incoming = move.type === "in";
      const action = incoming ? "Kirim" : move.reason === "sale" ? "Sotuv" : "Chiqim";

      return [
        text(move.date),
        ...(showProductName ? [productLink(productFor(move.productId))] : []),
        `<span class="badge ${incoming ? "green" : "red"}">${action}</span>`,
        units(move.quantity),
        move.unitPrice === null ? "—" : money(move.unitPrice),
        units(move.balance),
      ];
    });

    return table(headers, rows);
  }

  function chart(days, series) {
    const max = Math.max(1, ...days.flatMap((day) => series.map(({ key }) => day[key])));

    return `<div class="chart">${days.map((day) => `
      <div class="chart-day">
        <div class="bars">${series.map(({ key, label, color }) => `
          <span class="bar ${color}" style="height:${day[key] / max * 100}%"
            title="${label} · ${formatter.format(day[key])}"></span>
        `).join("")}</div>
        <small>${day.date.slice(8)}.${day.date.slice(5, 7)}</small>
      </div>
    `).join("")}</div>`;
  }

  function dashboard() {
    const days = Array.from({ length: period }, (_, index) => {
      const date = today(index - period + 1);
      return { date, ...totals(data.moves.filter((move) => move.date === date)) };
    });
    const current = days.at(-1);
    const stock = data.products.reduce((sum, product) => sum + product.quantity, 0);
    const lowStock = data.products.filter(
      (product) => product.quantity === 0 || product.quantity < product.minimum
    );

    page.innerHTML =
      heading("Ombor holati", "Bugungi ko‘rsatkichlar va so‘nggi harakatlar",
        link("+ Tovar qo‘shish", "yangi", true) +
        link("Kirim qilish", "kirim") +
        link("Chiqim qilish", "chiqim")
      ) +
      metrics([
        ["Mahsulot turlari", data.products.length],
        ["Jami qoldiq", units(stock)],
        ["Bugungi kirim", units(current.incoming), "green"],
        ["Bugungi chiqim", units(current.outgoing), "red"],
        ["Bugungi sotuv tushumi", money(current.revenue)],
      ]) +
      `<div class="panel">
        <div class="actions">
          <strong>Diagrammalar davri</strong>
          ${[1, 7, 30].map((days) => `<button type="button" class="btn"
            data-period="${days}" aria-pressed="${period === days}">
            ${days === 1 ? "Bugun" : `${days} kun`}
          </button>`).join("")}
        </div>
      </div>
      <div class="dashboard-grid">
        ${panel("Kunlik kirim va chiqim", chart(days, [
          { key: "incoming", label: "Kirim", color: "in" },
          { key: "outgoing", label: "Chiqim", color: "out" },
        ]) + '<small><span class="green">● Kirim</span> · <span class="red">● Chiqim</span></small>')}
        ${panel("Sotuv tushumi", chart(days, [
          { key: "revenue", label: "Tushum", color: "" },
        ]))}
        ${panel("So‘nggi harakatlar", historyTable(data.moves.slice(-5)))}
        ${panel("Kam qolgan yoki tugagan tovarlar", table(
          ["Tovar", "Qoldiq", "Holat"],
          lowStock.map((product) => [
            productLink(product), units(product.quantity), status(product),
          ])
        ))}
      </div>`;

    page.querySelectorAll("[data-period]").forEach((button) => {
      button.onclick = () => {
        period = Number(button.dataset.period);
        dashboard();
        page.querySelector(`[data-period="${period}"]`).focus();
      };
    });
  }

  function products() {
    page.innerHTML =
      heading("Mahsulotlar", "Kelgan miqdor, qoldiq va mavjudlik",
        link("+ Tovar qo‘shish", "yangi", true)
      ) +
      `<section class="panel">
        <div class="filters">
          <label>Tovar qidirish
            <input id="search" type="search" placeholder="Tovar nomi yoki kodi" />
          </label>
        </div>
        <div id="product-list"></div>
      </section>`;

    const search = page.querySelector("#search");
    const list = page.querySelector("#product-list");

    function update() {
      const query = search.value.trim().toLowerCase();
      const rows = data.products.filter((product) =>
        `${product.name} ${product.code}`.toLowerCase().includes(query)
      ).map((product) => [
        productLink(product),
        text(product.code),
        text(product.category),
        units(totals(movesFor(product)).incoming),
        units(product.quantity),
        money(product.price),
        status(product),
      ]);

      list.innerHTML = table(
        ["Tovar", "Kod", "Kategoriya", "Jami kelgan", "Qoldiq", "Sotuv narxi", "Holat"],
        rows
      );
    }

    search.oninput = update;
    update();
  }

  function showProduct(product) {
    const moves = movesFor(product);

    page.innerHTML =
      heading(product.name, `Tovar kodi ${product.code}`,
        link("Kirim qilish", `kirim/${product.id}`, true) +
        link("Chiqim qilish", `chiqim/${product.id}`)
      ) +
      metrics([
        ["Kategoriya", product.category],
        ["Jami kelgan", units(totals(moves).incoming)],
        ["Joriy qoldiq", units(product.quantity)],
        ["Sotuv narxi", money(product.price)],
      ]) +
      panel("Tovar holati",
        status(product) + (product.note ? `<p class="muted">${text(product.note)}</p>` : "")
      ) +
      panel("Harakatlar tarixi", historyTable(moves, false));
  }

  function formError(form, field, message) {
    form.querySelectorAll("[aria-invalid]").forEach((input) => {
      input.removeAttribute("aria-invalid");
    });
    form.querySelector(".error").textContent = message;
    form.elements[field].setAttribute("aria-invalid", "true");
    form.elements[field].focus();
  }

  function formActions(cancelRoute) {
    return `<p class="error" role="alert"></p>
      <div class="actions">
        <button class="btn primary" type="submit">Saqlash</button>
        ${link("Bekor qilish", cancelRoute)}
      </div>`;
  }

  function newProduct() {
    page.innerHTML =
      heading("Yangi tovar", "Tovar ma’lumotlari va birinchi kirimni kiriting") +
      `<form class="panel form">
        <label>Tovar nomi
          <input name="name" maxlength="80" required />
        </label>

        <div class="fields">
          <label>Tovar kodi
            <input name="code" maxlength="32" required />
          </label>
          <label>Kategoriya
            <input name="category" maxlength="60" required />
          </label>
          <label>Kelgan jami soni (dona)
            <input name="quantity" type="number" min="0" step="1" required />
          </label>
          <label>Bir dona tannarxi (so‘m)
            <input name="cost" type="number" min="0" step="1" />
          </label>
        </div>

        <label>Sotuv narxi (so‘m)
          <input name="price" type="number" min="1" step="1" required />
        </label>
        <label>Izoh (ixtiyoriy)
          <input name="note" maxlength="160" />
        </label>

        ${formActions("mahsulotlar")}
      </form>`;

    const form = page.querySelector("form");
    const quantityInput = form.elements.quantity;
    quantityInput.oninput = () => {
      form.elements.cost.required = Number(quantityInput.value) > 0;
    };

    form.onsubmit = (event) => {
      event.preventDefault();

      const fields = new FormData(form);
      const name = fields.get("name").trim();
      const code = fields.get("code").trim().toUpperCase();
      const category = fields.get("category").trim();
      const quantity = Number(fields.get("quantity"));
      const price = Number(fields.get("price"));
      const rawCost = fields.get("cost");
      const unitCost = Number(rawCost);
      const note = fields.get("note").trim();

      if (!name) return formError(form, "name", "Tovar nomini kiriting.");
      if (!code) return formError(form, "code", "Tovar kodini kiriting.");
      if (!category) return formError(form, "category", "Kategoriyani kiriting.");

      if (data.products.some((product) => product.code === code)) {
        return formError(form, "code", "Bu tovar kodi mavjud.");
      }
      if (!Number.isSafeInteger(quantity) || quantity < 0) {
        return formError(form, "quantity", "Miqdorni butun son bilan kiriting.");
      }
      if (!Number.isSafeInteger(price) || price < 1) {
        return formError(form, "price", "Sotuv narxini to‘g‘ri kiriting.");
      }
      if (quantity > 0 && rawCost === "") {
        return formError(form, "cost", "Bir dona tovar tannarxini kiriting.");
      }
      if (!Number.isSafeInteger(unitCost) || unitCost < 0 ||
          !Number.isSafeInteger(quantity * unitCost)) {
        return formError(form, "cost", "Tannarx qiymatini tekshiring.");
      }

      const product = {
        id: crypto.randomUUID(),
        name, code, category, price, quantity, note,
        minimum: 0,
        lots: quantity > 0 ? [{ remaining: quantity, unitCost }] : [],
      };

      const moves = [...data.moves];

      if (quantity > 0) {
        moves.push({
          id: crypto.randomUUID(),
          productId: product.id,
          type: "in",
          reason: "purchase",
          quantity,
          date: today(),
          unitPrice: unitCost,
          costTotal: quantity * unitCost,
          balance: quantity,
          supplier: "",
          note,
        });
      }

      save({ products: [...data.products, product], moves });

      const availability = quantity > 0
        ? `Omborda ${units(quantity)} mavjud.`
        : "Hozircha omborda mavjud emas.";

      go("mahsulotlar", `${name} qo‘shildi. ${availability}`);
    };
  }

  function movement(type, selectedId) {
    const incoming = type === "in";
    const title = incoming ? "Kirim qilish" : "Chiqim qilish";

    if (!data.products.length) {
      page.innerHTML = heading(title) + panel(
        "Mahsulotlar ro‘yxati bo‘sh",
        link("+ Tovar qo‘shish", "yangi", true)
      );
      return;
    }

    const cancelRoute = productFor(selectedId) ? `tovar/${selectedId}` : "dashboard";

    page.innerHTML =
      heading(title, incoming ? "Kelgan partiyani qayd eting" : "Ombordan chiqqan miqdorni qayd eting") +
      `<form class="panel form">
        <label>Tovar
          <select name="product" required>
            ${data.products.map((product) =>
              `<option value="${text(product.id)}" ${product.id === selectedId ? "selected" : ""}>
                ${text(product.name)} (${text(product.code)})
              </option>`
            ).join("")}
          </select>
        </label>

        <div class="fields">
          <label>Miqdor (dona)
            <input name="quantity" type="number" min="1" step="1" required />
          </label>

          ${incoming
            ? `<label>Bir dona tannarxi (so‘m)
                <input name="cost" type="number" min="0" step="1" required />
               </label>`
            : `<label>Sabab
                <select name="reason">
                  <option value="sale">Sotuv</option>
                  <option value="other">Hisobdan chiqarish</option>
                </select>
               </label>`}

          <label>Sana
            <input name="date" type="date" value="${today()}" max="${today()}" required />
          </label>
          ${incoming
            ? '<label>Yetkazib beruvchi <input name="supplier" maxlength="100" /></label>'
            : ""}
        </div>

        <label>Izoh (ixtiyoriy)
          <input name="note" maxlength="160" />
        </label>
        <p class="hint" id="balance-preview"></p>
        ${formActions(cancelRoute)}
      </form>`;

    const form = page.querySelector("form");
    const preview = form.querySelector("#balance-preview");

    function updatePreview() {
      const product = productFor(form.elements.product.value);
      const quantity = Number(form.elements.quantity.value);
      const balance = product.quantity + (incoming ? quantity : -quantity);

      preview.textContent = `Joriy qoldiq ${units(product.quantity)}`;

      if (Number.isSafeInteger(quantity) && quantity > 0) {
        preview.textContent += balance < 0
          ? " · Omborda yetarli tovar yo‘q"
          : ` → Amaldan keyin ${units(balance)}`;
      }

      if (!incoming && form.elements.reason.value === "sale" && quantity > 0 && balance >= 0) {
        preview.textContent += ` · Sotuv tushumi ${money(quantity * product.price)}`;
      }
    }

    form.oninput = updatePreview;
    updatePreview();

    form.onsubmit = (event) => {
      event.preventDefault();

      const fields = new FormData(form);
      const product = productFor(fields.get("product"));
      const quantity = Number(fields.get("quantity"));
      const reason = incoming ? "purchase" : fields.get("reason");
      const balance = product.quantity + (incoming ? quantity : -quantity);

      if (!Number.isSafeInteger(quantity) || quantity < 1 || !Number.isSafeInteger(balance)) {
        return formError(form, "quantity", "Miqdorni to‘g‘ri kiriting.");
      }
      if (balance < 0) {
        return formError(form, "quantity", `Omborda faqat ${units(product.quantity)} mavjud.`);
      }

      const lots = product.lots.map((lot) => ({ ...lot }));
      const unitPrice = incoming
        ? Number(fields.get("cost"))
        : reason === "sale" ? product.price : null;
      let costTotal = 0;

      if (incoming) {
        costTotal = quantity * unitPrice;
        if (!Number.isSafeInteger(unitPrice) || unitPrice < 0 || !Number.isSafeInteger(costTotal)) {
          return formError(form, "cost", "Tannarx qiymatini tekshiring.");
        }
        lots.push({ remaining: quantity, unitCost: unitPrice });
      } else {
        let remaining = quantity;

        for (const lot of lots) {
          const used = Math.min(lot.remaining, remaining);
          lot.remaining -= used;
          remaining -= used;
          costTotal += used * lot.unitCost;
          if (remaining === 0) break;
        }
      }

      const move = {
        id: crypto.randomUUID(),
        productId: product.id,
        type, reason, quantity, unitPrice, costTotal, balance,
        date: fields.get("date"),
        supplier: fields.get("supplier")?.trim() || "",
        note: fields.get("note").trim(),
      };

      save({
        products: data.products.map((item) => item.id === product.id
          ? { ...item, quantity: balance, lots: lots.filter((lot) => lot.remaining > 0) }
          : item
        ),
        moves: [...data.moves, move],
      });

      const availability = balance > 0
        ? `Omborda ${units(balance)} mavjud.`
        : "Tovar omborda qolmadi.";

      go(`tovar/${product.id}`, `${incoming ? "Kirim" : "Chiqim"} saqlandi. ${availability}`);
    };
  }

  function dateFilters(start) {
    return `<div class="filters">
      <label>Boshlanish sanasi <input id="from" type="date" value="${start}" /></label>
      <label>Tugash sanasi <input id="to" type="date" value="${today()}" /></label>
    </div>`;
  }

  function watchDates(updateContent) {
    const from = page.querySelector("#from");
    const to = page.querySelector("#to");

    function update() {
      updateContent(data.moves.filter((move) =>
        (!from.value || move.date >= from.value) &&
        (!to.value || move.date <= to.value)
      ));
    }

    from.onchange = update;
    to.onchange = update;
    update();
  }

  function history() {
    page.innerHTML =
      heading("Harakatlar tarixi", "Kirim, sotuv va boshqa chiqimlar") +
      `<section class="panel">${dateFilters("")}<div id="history-table"></div></section>`;

    watchDates((moves) => {
      page.querySelector("#history-table").innerHTML = historyTable(moves);
    });
  }

  function reports() {
    page.innerHTML =
      heading("Hisobotlar", "Tanlangan davr bo‘yicha ombor ko‘rsatkichlari",
        link("Demo natijasini ko‘rish", "natija", true)
      ) +
      `<section class="panel">${dateFilters(today(-6))}<div id="report-content"></div></section>`;

    watchDates((moves) => {
      const summary = totals(moves);
      const sales = new Map();

      for (const move of moves) {
        if (move.reason !== "sale") continue;
        const row = sales.get(move.productId) || { quantity: 0, revenue: 0 };
        row.quantity += move.quantity;
        row.revenue += move.quantity * move.unitPrice;
        sales.set(move.productId, row);
      }

      const rows = [...sales]
        .sort(([, a], [, b]) => b.quantity - a.quantity)
        .map(([id, row]) => [
          productLink(productFor(id)), units(row.quantity), money(row.revenue),
        ]);

      page.querySelector("#report-content").innerHTML =
        metrics([
          ["Jami kirim", units(summary.incoming), "green"],
          ["Jami chiqim", units(summary.outgoing), "red"],
          ["Sotuv tushumi", money(summary.revenue)],
        ]) +
        panel("Eng ko‘p sotilgan tovarlar", table(
          ["Tovar", "Sotilgan", "Sotuv tushumi"], rows
        ));
    });
  }

  function result() {
    const summary = totals(data.moves);
    const profit = summary.revenue - summary.cost;

    page.innerHTML =
      heading("Demo natijasi", "Barcha saqlangan sotuvlar bo‘yicha",
        link("Dashboardga qaytish", "dashboard")
      ) +
      metrics([
        ["Sotuv tushumi", money(summary.revenue)],
        ["Sotilgan tovar tannarxi", money(summary.cost)],
        ["Yalpi foyda", money(profit), profit < 0 ? "red" : "green"],
      ]) +
      panel("Harakatlar tarixi", historyTable(data.moves));
  }

  function render() {
    notice.replaceChildren();
    if (nextNotice) {
      const message = document.createElement("p");
      message.className = "message";
      message.textContent = nextNotice;
      notice.append(message);
      nextNotice = "";
    }

    const [route, id] = (location.hash.slice(1) || "dashboard").split("/");
    const activeRoute = ["yangi", "tovar"].includes(route)
      ? "mahsulotlar"
      : route === "natija" ? "hisobotlar" : route;

    document.querySelectorAll("#navigation a").forEach((anchor) => {
      if (anchor.hash === `#${activeRoute}`) {
        anchor.setAttribute("aria-current", "page");
      } else {
        anchor.removeAttribute("aria-current");
      }
    });

    switch (route) {
      case "yangi": newProduct(); break;
      case "mahsulotlar": products(); break;
      case "tovar": {
        const product = productFor(id);
        if (product) showProduct(product);
        else page.innerHTML = heading("Tovar topilmadi", "", link("Mahsulotlarga qaytish", "mahsulotlar"));
        break;
      }
      case "kirim": movement("in", id); break;
      case "chiqim": movement("out", id); break;
      case "tarix": history(); break;
      case "hisobotlar": reports(); break;
      case "natija": result(); break;
      default: dashboard();
    }
  }

  window.addEventListener("hashchange", render);
  render();
}

(function () {
  var sidebar = document.getElementById("sidebar");
  var overlay = document.getElementById("overlay");
  var btn = document.getElementById("menuBtn");

  function setMenu(open) {
    sidebar.classList.toggle("open", open);
    overlay.classList.toggle("show", open);
    document.body.classList.toggle("menu-open", open);
    btn.setAttribute("aria-expanded", open);
    btn.setAttribute("aria-label", open ? "Menyuni yopish" : "Menyuni ochish");
  }

  btn.addEventListener("click", function () {
    setMenu(!sidebar.classList.contains("open"));
  });
  overlay.addEventListener("click", function () { setMenu(false); });
  sidebar.addEventListener("click", function (e) {
    if (e.target.closest("a")) setMenu(false);
  });
  window.addEventListener("hashchange", function () { setMenu(false); });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") setMenu(false);
  });
  window.addEventListener("resize", function () {
    if (window.innerWidth > 760) setMenu(false);
  });
})();
const OmborAPI = {
  async getProducts(search = "") {
    const url = new URL("/api/products.php", window.location.origin);
    if (search.trim()) url.searchParams.set("q", search.trim());

    const res = await fetch(url.toString(), { credentials: "same-origin" });
    if (res.status === 401) {
      window.location.href = "/login.php";
      return [];
    }
    const data = await res.json();
    if (!res.ok || !data.ok) throw new Error(data.message || "Mahsulotlarni yuklab bo‘lmadi");
    return data.products;
  },

  async createMovement({ product_id, movement_type, quantity, note = "" }) {
    const res = await fetch("/api/movements.php", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify({ product_id, movement_type, quantity, note }),
    });
    const data = await res.json();
    if (!res.ok || !data.ok) throw new Error(data.message || "Harakatni saqlab bo‘lmadi");
    return data;
  },
};

// Mavjud renderProducts(items) funksiyangizni API natijasiga bog'lash misoli:
async function initDemoWithBackend(searchQuery = "") {
  try {
    const products = await OmborAPI.getProducts(searchQuery);
    if (typeof renderProducts === "function") {
      renderProducts(products);
    }
  } catch (err) {
    console.error("API xatosi:", err.message);
  }
}

// Kirim/chiqim formasi yuborilganda:
async function handleMovementSubmit(formEl) {
  const fd = new FormData(formEl);
  const payload = {
    product_id: Number(fd.get("product_id")),
    movement_type: String(fd.get("movement_type")), // 'in' yoki 'out'
    quantity: Number(fd.get("quantity")),
    note: String(fd.get("note") || "").trim(),
  };

  const result = await OmborAPI.createMovement(payload);
  await initDemoWithBackend();
  return result;
}