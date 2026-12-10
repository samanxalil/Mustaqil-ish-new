const LOGIN_KEY = "ombor-demo-login";
const DATA_KEY = "ombor-uz-demo-v2";

if (
  sessionStorage.getItem(LOGIN_KEY) === "1" ||
  localStorage.getItem(LOGIN_KEY) === "1"
) {
  startDemo();
} else {
  location.replace("./login.html");
}

function startDemo() {
  const page = document.querySelector("#page");
  const notice = document.querySelector("#notice");
  const formatter = new Intl.NumberFormat("uz-UZ");
  let data = JSON.parse(
    localStorage.getItem(DATA_KEY) || '{"products":[],"moves":[]}',
  );
  let period = 7;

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

  function money(value) {
    return `${formatter.format(value)} so‘m`;
  }

  function save(next) {
    localStorage.setItem(DATA_KEY, JSON.stringify(next));
    data = next;
  }

  function go(route, message = "") {
    notice.innerHTML = message ? `<p class="message">${text(message)}</p>` : "";
    location.hash = route;
  }

  function productFor(id) {
    return data.products.find((product) => product.id === id);
  }

  function link(label, route, primary = false) {
    return `<a class="btn ${primary ? "primary" : ""}" href="#${route}">${label}</a>`;
  }

  function heading(title, subtitle = "", actions = "") {
    return `<header class="heading">
      <div><h1>${title}</h1>${subtitle ? `<p>${subtitle}</p>` : ""}</div>
      <div class="actions">${actions}</div>
    </header>`;
  }

  function table(headers, rows) {
    if (!rows.length) return '<p class="muted">Hozircha yozuvlar yo‘q.</p>';
    return `<div class="table-wrap"><table>
      <thead><tr>${headers.map((label) => `<th scope="col">${label}</th>`).join("")}</tr></thead>
      <tbody>${rows.map((row) => `<tr>${row.map((cell) => `<td>${cell}</td>`).join("")}</tr>`).join("")}</tbody>
    </table></div>`;
  }

  function status(product) {
    if (product.quantity === 0) return '<span class="badge red">Tugagan</span>';
    if (product.quantity < product.minimum)
      return '<span class="badge low">Kam qoldiq</span>';
    return '<span class="badge green">Mavjud</span>';
  }

  function productLink(product) {
    return `<a href="#tovar/${product.id}">${text(product.name)}</a>`;
  }

  function calculations(moves) {
    return moves.reduce(
      (result, move) => {
        if (move.type === "in") result.incoming += move.quantity;
        if (move.type === "out") result.outgoing += move.quantity;
        if (move.reason === "sale") {
          result.revenue += move.quantity * move.unitPrice;
          result.cost += move.costTotal;
        }
        return result;
      },
      { incoming: 0, outgoing: 0, revenue: 0, cost: 0 },
    );
  }

  function metrics(items) {
    return `<div class="metrics">${items
      .map(
        ([label, value, color = ""]) =>
          `<div class="panel metric"><small>${label}</small><strong class="${color}">${value}</strong></div>`,
      )
      .join("")}</div>`;
  }

  function historyTable(moves, includeProduct = true) {
    const headers = [
      "Sana",
      ...(includeProduct ? ["Tovar"] : []),
      "Amal",
      "Miqdor",
      "Birlik narxi",
      "Amaldan keyingi qoldiq",
    ];
    const rows = [...moves].reverse().map((move) => {
      const product = productFor(move.productId);
      const action =
        move.type === "in"
          ? "Kirim"
          : move.reason === "sale"
            ? "Sotuv"
            : "Chiqim";
      return [
        text(move.date),
        ...(includeProduct ? [product ? productLink(product) : "—"] : []),
        `<span class="badge ${move.type === "in" ? "green" : "red"}">${action}</span>`,
        `${move.quantity} dona`,
        move.unitPrice === null ? "—" : money(move.unitPrice),
        `${move.balance} dona`,
      ];
    });
    return table(headers, rows);
  }

  function chart(days, keys) {
    const max = Math.max(
      1,
      ...days.flatMap((day) => keys.map(([key]) => day[key])),
    );
    return `<div class="chart">${days
      .map(
        (day) => `<div class="chart-day">
      <div class="bars">${keys
        .map(
          ([key, label, color]) => `<span
        class="bar ${color}" style="height:${(day[key] / max) * 100}%"
        title="${label}: ${formatter.format(day[key])}"></span>`,
        )
        .join("")}</div>
      <small>${day.date.slice(8)}.${day.date.slice(5, 7)}</small>
    </div>`,
      )
      .join("")}</div>`;
  }

  function dashboard() {
    const totals = calculations(
      data.moves.filter((move) => move.date === today()),
    );
    const quantity = data.products.reduce(
      (sum, product) => sum + product.quantity,
      0,
    );
    const days = Array.from({ length: period }, (_, index) => {
      const date = today(index - period + 1);
      return {
        date,
        ...calculations(data.moves.filter((move) => move.date === date)),
      };
    });

    page.innerHTML =
      heading(
        "Ombor holati",
        "Bugungi ko‘rsatkichlar va so‘nggi harakatlar",
        link("+ Tovar qo‘shish", "yangi", true) +
          link("Kirim qilish", "kirim") +
          link("Chiqim qilish", "chiqim"),
      ) +
      metrics([
        ["Mahsulot turlari", data.products.length],
        ["Jami qoldiq", `${quantity} dona`],
        ["Bugungi kirim", `${totals.incoming} dona`, "green"],
        ["Bugungi chiqim", `${totals.outgoing} dona`, "red"],
        ["Bugungi sotuv tushumi", money(totals.revenue)],
      ]) +
      `<div class="panel filters"><strong>Diagrammalar davri</strong>
        ${[1, 7, 30]
          .map(
            (days) => `<button class="btn" data-period="${days}"
          aria-pressed="${period === days}">${days === 1 ? "Bugun" : `${days} kun`}</button>`,
          )
          .join("")}
      </div>
      <div class="dashboard-grid">
        <section class="panel"><h2>Kunlik kirim va chiqim</h2>
          ${chart(days, [
            ["incoming", "Kirim", "in"],
            ["outgoing", "Chiqim", "out"],
          ])}
          <small><span class="green">● Kirim</span> · <span class="red">● Chiqim</span></small>
        </section>
        <section class="panel"><h2>Sotuv tushumi</h2>${chart(days, [["revenue", "Tushum", ""]])}</section>
        <section class="panel"><h2>So‘nggi harakatlar</h2>${historyTable(data.moves.slice(-5))}</section>
        <section class="panel"><h2>Kam qolgan tovarlar</h2>
          ${table(
            ["Tovar", "Qoldiq", "Minimal", "Holat"],
            data.products
              .filter(
                (product) =>
                  product.quantity === 0 || product.quantity < product.minimum,
              )
              .map((product) => [
                productLink(product),
                product.quantity,
                product.minimum,
                status(product),
              ]),
          )}
        </section>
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
      heading(
        "Mahsulotlar",
        "Ombordagi barcha tovarlar",
        link("+ Tovar qo‘shish", "yangi", true),
      ) +
      `<section class="panel">
        <input id="search" type="search" placeholder="Tovar nomi yoki kodi bo‘yicha qidiring"
          aria-label="Tovar qidirish" />
        <div id="product-list"></div>
      </section>`;

    const search = page.querySelector("#search");
    const list = page.querySelector("#product-list");

    function update() {
      const query = search.value.trim().toLowerCase();
      const rows = data.products
        .filter((product) =>
          `${product.name} ${product.code}`.toLowerCase().includes(query),
        )
        .map((product) => [
          productLink(product),
          text(product.code),
          text(product.category),
          `${product.quantity} dona`,
          money(product.price),
          status(product),
        ]);
      list.innerHTML = table(
        ["Tovar", "Kod", "Kategoriya", "Qoldiq", "Sotuv narxi", "Holat"],
        rows,
      );
    }

    search.oninput = update;
    update();
  }

  function showProduct(product) {
    page.innerHTML =
      heading(
        text(product.name),
        `Tovar kodi ${text(product.code)}`,
        link("Kirim qilish", `kirim/${product.id}`, true) +
          link("Chiqim qilish", `chiqim/${product.id}`),
      ) +
      `<section class="panel"><h2>Tovar tafsilotlari</h2>${status(product)}
        <p class="muted">${text(product.note)}</p>
        ${metrics([
          ["Kategoriya", text(product.category)],
          ["Qoldiq", `${product.quantity} dona`],
          ["Sotuv narxi", money(product.price)],
          ["Minimal qoldiq", `${product.minimum} dona`],
        ])}
      </section>
      <section class="panel"><h2>Harakatlar tarixi</h2>
        ${historyTable(
          data.moves.filter((move) => move.productId === product.id),
          false,
        )}
      </section>`;
  }

  function formError(form, field, message) {
    form
      .querySelectorAll("[aria-invalid]")
      .forEach((input) => input.removeAttribute("aria-invalid"));
    form.querySelector(".error").textContent = message;
    form.elements[field].setAttribute("aria-invalid", "true");
    form.elements[field].focus();
  }

  function newProduct() {
    page.innerHTML =
      heading("Yangi tovar", "Ombor katalogiga tovar qo‘shing") +
      `<form class="panel form">
      <label>
        Tovar nomi
        <input name="name" required maxlength="80" />
      </label>

      <div class="fields">
        <label>
          Tovar kodi
          <input name="code" required maxlength="32" />
        </label>

        <label>
          Kategoriya
          <input name="category" required maxlength="60" />
        </label>

        <label>
          Kelgan jami soni (dona)
          <input name="quantity" type="number" min="0" step="1" required />
        </label>

        <label>
          Bir dona tannarxi (so‘m)
          <input name="cost" type="number" min="0" step="1" />
        </label>
      </div>

      <label>
        Sotuv narxi (so‘m)
        <input name="price" type="number" min="1" step="1" required />
      </label>

      <label>
        Izoh (ixtiyoriy)
        <input name="note" maxlength="160" />
      </label>

      <p class="error" role="alert"></p>

      <div class="actions">
        <button class="btn primary" type="submit">Saqlash</button>
        ${link("Bekor qilish", "mahsulotlar")}
      </div>
    </form>`;

    const form = page.querySelector("form");

    form.onsubmit = (event) => {
      event.preventDefault();

      const fields = new FormData(form);
      const name = fields.get("name").trim();
      const code = fields.get("code").trim().toUpperCase();
      const category = fields.get("category").trim();
      const quantity = Number(fields.get("quantity"));
      const price = Number(fields.get("price"));
      const costInput = fields.get("cost");
      const unitCost = Number(costInput);
      const note = fields.get("note").trim();

      if (!name) return formError(form, "name", "Tovar nomini kiriting.");
      if (!code) return formError(form, "code", "Tovar kodini kiriting.");
      if (!category)
        return formError(form, "category", "Kategoriyani kiriting.");

      if (data.products.some((product) => product.code === code)) {
        return formError(form, "code", "Bu tovar kodi mavjud.");
      }

      if (!Number.isSafeInteger(quantity) || quantity < 0) {
        return formError(
          form,
          "quantity",
          "Miqdorni butun son bilan kiriting.",
        );
      }

      if (quantity > 0 && costInput === "") {
        return formError(form, "cost", "Bir dona tovar tannarxini kiriting.");
      }

      if (
        !Number.isSafeInteger(unitCost) ||
        unitCost < 0 ||
        !Number.isSafeInteger(quantity * unitCost)
      ) {
        return formError(form, "cost", "Tannarx qiymatini tekshiring.");
      }

      const product = {
        id: crypto.randomUUID(),
        name,
        code,
        category,
        quantity,
        price,
        minimum: 0,
        note,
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

      save({ ...data, products: [...data.products, product], moves });
      go("mahsulotlar", `Tovar qo‘shildi. Joriy qoldiq ${quantity} dona.`);
      const availability =
        quantity > 0
          ? `Omborda ${formatter.format(quantity)} dona mavjud.`
          : "Hozircha omborda mavjud emas.";

      go("mahsulotlar", `${name} qo‘shildi. ${availability}`);
    };
  }

  function movement(type, selectedId) {
    const incoming = type === "in";
    const title = incoming ? "Kirim qilish" : "Chiqim qilish";
    if (!data.products.length) {
      page.innerHTML =
        heading(title) +
        `<div class="panel">
        <p class="hint">Avval tovarni katalogga qo‘shing.</p>${link("+ Tovar qo‘shish", "yangi", true)}
      </div>`;
      return;
    }

    page.innerHTML =
      heading(
        title,
        incoming
          ? "Omborga kelgan tovarni qayd eting"
          : "Ombordan chiqqan tovarni qayd eting",
      ) +
      `<form class="panel form">
        <label>Tovar <select name="product" required>${data.products
          .map(
            (product) =>
              `<option value="${product.id}" ${product.id === selectedId ? "selected" : ""}>
            ${text(product.name)} (${text(product.code)})
          </option>`,
          )
          .join("")}</select></label>
        <div class="fields">
          <label>Miqdor (dona) <input type="number" name="quantity" min="1" step="1" required /></label>
          ${
            incoming
              ? '<label>Bitta tovar tannarxi (so‘m) <input type="number" name="cost" min="0" step="1" required /></label>'
              : '<label>Sabab <select name="reason"><option value="sale">Sotuv</option><option value="other">Hisobdan chiqarish</option></select></label>'
          }
          <label>Sana <input type="date" name="date" value="${today()}" max="${today()}" required /></label>
          ${incoming ? '<label>Yetkazib beruvchi <input name="supplier" maxlength="100" /></label>' : ""}
        </div>
        <label>Izoh (ixtiyoriy) <input name="note" maxlength="160" /></label>
        <p class="hint" id="balance-preview"></p>
        <p class="error" role="alert"></p>
        <div class="actions"><button class="btn primary">Saqlash</button>
          ${link("Bekor qilish", productFor(selectedId) ? `tovar/${selectedId}` : "dashboard")}
        </div>
      </form>`;

    const form = page.querySelector("form");
    const preview = form.querySelector("#balance-preview");

    function updatePreview() {
      const product = productFor(form.elements.product.value);
      const quantity = Number(form.elements.quantity.value);
      const balance = product.quantity + (incoming ? quantity : -quantity);
      let message = `Joriy qoldiq ${product.quantity} dona`;
      if (quantity > 0) {
        message +=
          balance < 0
            ? " · Omborda yetarli tovar yo‘q"
            : ` → Amaldan keyin ${balance} dona`;
      }
      if (
        !incoming &&
        form.elements.reason.value === "sale" &&
        quantity > 0 &&
        balance >= 0
      ) {
        message += ` · Sotuv tushumi ${money(quantity * product.price)}`;
      }
      preview.textContent = message;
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

      if (balance < 0) {
        return formError(
          form,
          "quantity",
          `Omborda ${product.quantity} dona bor. ${quantity} dona chiqarib bo‘lmaydi.`,
        );
      }

      const lots = product.lots.map((lot) => ({ ...lot }));
      const unitPrice = incoming
        ? Number(fields.get("cost"))
        : reason === "sale"
          ? product.price
          : null;
      let costTotal = 0;

      if (incoming) {
        lots.push({ remaining: quantity, unitCost: unitPrice });
        costTotal = quantity * unitPrice;
      } else {
        // Avval omborga kelgan partiya birinchi bo‘lib sarflanadi.
        let remaining = quantity;
        for (const lot of lots) {
          const units = Math.min(lot.remaining, remaining);
          lot.remaining -= units;
          remaining -= units;
          costTotal += units * lot.unitCost;
          if (remaining === 0) break;
        }
      }

      const move = {
        id: crypto.randomUUID(),
        productId: product.id,
        type,
        reason,
        quantity,
        date: fields.get("date"),
        unitPrice,
        costTotal,
        balance,
        supplier: fields.get("supplier")?.trim() || "",
        note: fields.get("note").trim(),
      };

      save({
        products: data.products.map((item) =>
          item.id === product.id
            ? {
                ...item,
                quantity: balance,
                lots: lots.filter((lot) => lot.remaining > 0),
              }
            : item,
        ),
        moves: [...data.moves, move],
      });

      go(
        `tovar/${product.id}`,
        `${incoming ? "Kirim" : "Chiqim"} saqlandi. Qoldiq ${balance} dona.`,
      );
    };
  }

  function dateFilters(from, to) {
    return `<div class="filters">
      <label>Boshlanish sanasi <input id="from" type="date" value="${from}" /></label>
      <label>Tugash sanasi <input id="to" type="date" value="${to}" /></label>
    </div>`;
  }

  function dateRange(callback) {
    const from = page.querySelector("#from");
    const to = page.querySelector("#to");
    function update() {
      callback(
        data.moves.filter(
          (move) =>
            (!from.value || move.date >= from.value) &&
            (!to.value || move.date <= to.value),
        ),
      );
    }
    from.onchange = update;
    to.onchange = update;
    update();
  }

  function history() {
    page.innerHTML =
      heading("Harakatlar tarixi", "Barcha kirim va chiqimlar") +
      `<section class="panel">${dateFilters("", today())}<div id="history-table"></div></section>`;

    dateRange((moves) => {
      page.querySelector("#history-table").innerHTML = historyTable(moves);
    });
  }

  function reports() {
    page.innerHTML =
      heading(
        "Hisobotlar",
        "Tanlangan davr bo‘yicha ombor ko‘rsatkichlari",
        link("Demo natijasini ko‘rish", "natija", true),
      ) +
      `<section class="panel">${dateFilters(today(-6), today())}</section>
      <div id="report-content"></div>`;

    dateRange((moves) => {
      const totals = calculations(moves);
      const sold = new Map();
      moves
        .filter((move) => move.reason === "sale")
        .forEach((move) => {
          const row = sold.get(move.productId) || { quantity: 0, revenue: 0 };
          row.quantity += move.quantity;
          row.revenue += move.quantity * move.unitPrice;
          sold.set(move.productId, row);
        });
      const rows = [...sold]
        .sort((a, b) => b[1].quantity - a[1].quantity)
        .map(([id, row]) => [
          productLink(productFor(id)),
          `${row.quantity} dona`,
          money(row.revenue),
        ]);
      page.querySelector("#report-content").innerHTML =
        metrics([
          ["Jami kirim", `${totals.incoming} dona`, "green"],
          ["Jami chiqim", `${totals.outgoing} dona`, "red"],
          ["Sotuv tushumi", money(totals.revenue)],
        ]) +
        `<section class="panel"><h2>Eng ko‘p sotilgan tovarlar</h2>
        ${table(["Tovar", "Sotilgan", "Sotuv tushumi"], rows)}
      </section>`;
    });
  }

  function result() {
    const totals = calculations(data.moves);
    const sold = data.moves.filter((move) => move.reason === "sale").at(-1);
    const product = sold ? productFor(sold.productId) : null;
    const profit = totals.revenue - totals.cost;

    page.innerHTML =
      heading(
        "Har bir amal — aniq natija",
        "Demo davomida qayd etilgan amallar",
        link("Dashboardga qaytish", "dashboard"),
      ) +
      (product
        ? `<p class="message">${text(product.name)} · Oxirgi sotuv ${sold.quantity} dona · Joriy qoldiq ${product.quantity} dona</p>`
        : "") +
      metrics([
        ["Sotuv tushumi", money(totals.revenue)],
        ["Sotilgan tovar tannarxi", money(totals.cost)],
        ["Yalpi foyda", money(profit), profit < 0 ? "red" : "green"],
      ]) +
      `<section class="panel"><h2>Demo harakatlari</h2>${historyTable(data.moves)}</section>`;
  }

  function render() {
    const [route, id] = (location.hash.slice(1) || "dashboard").split("/");
    const activeRoute = ["yangi", "tovar"].includes(route)
      ? "mahsulotlar"
      : route === "natija"
        ? "hisobotlar"
        : route;

    document.querySelectorAll("#navigation a").forEach((anchor) => {
      if (anchor.hash === `#${activeRoute}`)
        anchor.setAttribute("aria-current", "page");
      else anchor.removeAttribute("aria-current");
    });

    switch (route) {
      case "yangi":
        newProduct();
        break;
      case "mahsulotlar":
        products();
        break;
      case "tovar": {
        const product = productFor(id);
        if (product) showProduct(product);
        else
          page.innerHTML = heading(
            "Tovar topilmadi",
            "",
            link("Mahsulotlarga qaytish", "mahsulotlar"),
          );
        break;
      }
      case "kirim":
        movement("in", id);
        break;
      case "chiqim":
        movement("out", id);
        break;
      case "tarix":
        history();
        break;
      case "hisobotlar":
        reports();
        break;
      case "natija":
        result();
        break;
      default:
        dashboard();
    }
  }

  window.addEventListener("hashchange", render);
  render();
}
