"use strict";

const accessKey = "ombor-demo-login";
const storageKey = "ombor-uz-demo-v1";
const app = document.querySelector("#app");
const page = document.querySelector("#page");
const notice = document.querySelector("#notice");
const numbers = new Intl.NumberFormat("uz-UZ");
const dates = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Tashkent"
});

const categories = [
    { id: "electronics", name: "Elektronika" },
    { id: "accessories", name: "Aksessuarlar" },
    { id: "other", name: "Boshqa" }
];

const today = () => dates.format(new Date());
const money = value => `${numbers.format(value)} so‘m`;
const units = value => `${numbers.format(value)} dona`;

function escapeHTML(value) {
    const entities = {
        "&": "&amp;", "<": "&lt;", ">": "&gt;",
        '"': "&quot;", "'": "&#39;"
    };

    return String(value ?? "").replace(/[&<>"']/g, char => entities[char]);
}

function readData() {
    return JSON.parse(localStorage.getItem(storageKey)) ?? {
        categories, products: [], movements: []
    };
}

function saveData(data) {
    localStorage.setItem(storageKey, JSON.stringify(data));
}

function hasAccess() {
    try {
        return sessionStorage.getItem(accessKey) === "1" ||
            localStorage.getItem(accessKey) === "1";
    } catch {
        return false;
    }
}

function showNotice(message) {
    notice.textContent = message;
    notice.hidden = !message;
}

function go(route, message) {
    location.hash = route;
    showNotice(message);
}

function routeLink(route, label, secondary = false) {
    return `<a class="button${secondary ? " secondary" : ""}"
        href="#${route}">${label}</a>`;
}

function heading(title, description = "", actions = "") {
    return `<header class="page-heading">
        <div><h1>${title}</h1><p>${description}</p></div>
        <div class="actions">${actions}</div>
    </header>`;
}

function card(content) {
    return `<section class="card">${content}</section>`;
}

function metrics(items) {
    return `<div class="metrics">${items.map(([label, value, color = ""]) =>
        card(`<span class="muted">${label}</span>
              <strong class="metric-value ${color}">${value}</strong>`)
    ).join("")}</div>`;
}

function table(columns, rows, empty = "Ma’lumot topilmadi.") {
    if (!rows.length) return `<p class="muted">${empty}</p>`;

    return `<div class="table-wrap"><table>
        <thead><tr>${columns.map(column =>
            `<th scope="col">${column}</th>`).join("")}</tr></thead>
        <tbody>${rows.map(row => `<tr>${row.map(value =>
            `<td>${value}</td>`).join("")}</tr>`).join("")}</tbody>
    </table></div>`;
}

function productLink(product) {
    return `<a href="#tovar/${encodeURIComponent(product.id)}">
        ${escapeHTML(product.name)}</a>`;
}

function categoryList(data) {
    // Avval saqlangan kategoriyalarni ham ro‘yxatda qoldiradi.
    return Array.from(new Map(
        [...categories, ...(data.categories ?? [])].map(item => [item.id, item])
    ).values());
}

function options(items, selected) {
    return items.map(item =>
        `<option value="${escapeHTML(item.id)}"${item.id === selected ? " selected" : ""}>
            ${escapeHTML(item.name)}
        </option>`
    ).join("");
}

function stock(data, productId) {
    return data.movements.reduce((sum, movement) => {
        if (movement.productId !== productId) return sum;
        return sum + (movement.type === "in" ? movement.quantity : -movement.quantity);
    }, 0);
}

function stockBadge(quantity, minimum) {
    if (quantity <= 0) return '<span class="badge out">Tugagan</span>';
    if (quantity <= minimum) return '<span class="badge low">Kam qoldiq</span>';
    return '<span class="badge">Mavjud</span>';
}

function isSale(movement) {
    return movement.type === "out" && movement.reason === "sale";
}

function totals(movements) {
    return movements.reduce((result, movement) => {
        result[movement.type] += movement.quantity;
        if (isSale(movement)) {
            result.revenue += movement.quantity * movement.unitPrice;
        }
        return result;
    }, { in: 0, out: 0, revenue: 0 });
}

// Sanasi teng amallar saqlangan tartibda hisoblanadi.
// Chiqimda eng oldin kirim qilingan donalar tannarxi olinadi (FIFO).
function ledger(data) {
    const states = new Map();

    return [...data.movements].sort((a, b) => a.day.localeCompare(b.day))
        .map(movement => {
            if (!states.has(movement.productId)) {
                states.set(movement.productId, { balance: 0, batches: [] });
            }

            const state = states.get(movement.productId);
            let cost = 0;
            let missingCost = false;

            if (movement.type === "in") {
                state.balance += movement.quantity;
                state.batches.push({
                    quantity: movement.quantity,
                    price: movement.unitPrice
                });
            } else {
                state.balance -= movement.quantity;
                let remaining = movement.quantity;

                while (remaining > 0 && state.batches.length) {
                    const batch = state.batches[0];
                    const taken = Math.min(remaining, batch.quantity);

                    if (batch.price == null) missingCost = true;
                    cost += taken * (batch.price ?? 0);
                    batch.quantity -= taken;
                    remaining -= taken;

                    if (batch.quantity === 0) state.batches.shift();
                }

                if (remaining > 0) missingCost = true;
            }

            return {
                ...movement,
                balance: state.balance,
                cost: missingCost ? null : cost
            };
        });
}

function historyTable(data, movements) {
    const labels = {
        purchase: "Kirim", sale: "Sotuv", writeoff: "Hisobdan chiqarish"
    };

    return table(
        ["Sana", "Tovar", "Amal", "Sabab", "Miqdor", "Birlik narxi", "Qoldiq"],
        [...movements].reverse().map(movement => {
            const product = data.products.find(item => item.id === movement.productId);
            const incoming = movement.type === "in";

            return [
                escapeHTML(movement.day),
                product ? productLink(product) : "—",
                `<span class="badge ${incoming ? "" : "out"}">${incoming ? "Kirim" : "Chiqim"}</span>`,
                labels[movement.reason] ?? "—",
                units(movement.quantity),
                movement.unitPrice == null ? "—" : money(movement.unitPrice),
                units(movement.balance)
            ];
        }),
        "Harakatlar tarixi hozircha bo‘sh."
    );
}

function dateRange(days) {
    const end = today();
    const start = new Date(`${end}T00:00:00Z`);
    start.setUTCDate(start.getUTCDate() - days + 1);
    return [start.toISOString().slice(0, 10), end];
}

function periodFields() {
    return `<label>Davr<select name="period">
        <option value="1">Bugun</option>
        <option value="7" selected>7 kun</option>
        <option value="30">30 kun</option>
        <option value="custom">Sana oralig‘i</option>
    </select></label>
    <label data-date hidden>Boshlanish sanasi
        <input type="date" name="from" value="${dateRange(7)[0]}">
    </label>
    <label data-date hidden>Tugash sanasi
        <input type="date" name="to" value="${today()}">
    </label>`;
}

function getPeriod(form) {
    const custom = form.elements.period.value === "custom";
    form.querySelectorAll("[data-date]").forEach(label => label.hidden = !custom);

    return custom
        ? [form.elements.from.value, form.elements.to.value]
        : dateRange(Number(form.elements.period.value));
}

function inPeriod(movements, from, to) {
    return movements.filter(item => item.day >= from && item.day <= to);
}

function chart(movements, from, to, revenue = false) {
    const cursor = new Date(`${from}T00:00:00Z`);
    const rows = [];

    while (cursor.toISOString().slice(0, 10) <= to && rows.length < 31) {
        const day = cursor.toISOString().slice(0, 10);
        rows.push([day, totals(movements.filter(item => item.day === day))]);
        cursor.setUTCDate(cursor.getUTCDate() + 1);
    }

    const max = Math.max(1, ...rows.flatMap(([, row]) =>
        revenue ? [row.revenue] : [row.in, row.out]
    ));

    function bar(value, color, label) {
        return `<span class="bar ${color}" style="height:${value / max * 100}%"
            title="${label}" aria-label="${label}"></span>`;
    }

    return `<div class="chart">${rows.map(([day, row]) =>
        `<div class="chart-day">
            <div class="bars" role="img" aria-label="${day}: ${
                revenue ? money(row.revenue) :
                `kirim ${units(row.in)}, chiqim ${units(row.out)}`
            }">
                ${revenue ? bar(row.revenue, "", money(row.revenue)) :
                    bar(row.in, "in", `Kirim: ${units(row.in)}`) +
                    bar(row.out, "out", `Chiqim: ${units(row.out)}`)}
            </div>
            <span>${day.slice(5)}</span>
        </div>`
    ).join("")}</div>`;
}

function showDashboard(data) {
    const movements = ledger(data);
    const daily = totals(inPeriod(movements, today(), today()));
    const total = totals(movements);
    const low = data.products.flatMap(product => {
        const quantity = stock(data, product.id);
        return quantity <= product.minStock
            ? [[productLink(product), units(quantity), units(product.minStock),
                stockBadge(quantity, product.minStock)]]
            : [];
    });

    page.innerHTML = heading("Ombor holati", "Bugungi ko‘rsatkichlar",
        routeLink("yangi", "+ Tovar qo‘shish") +
        routeLink("kirim", "Kirim qilish", true) +
        routeLink("chiqim", "Chiqim qilish", true)) +
        metrics([
            ["Mahsulot turlari", data.products.length],
            ["Jami qoldiq", units(total.in - total.out)],
            ["Bugungi kirim", units(daily.in), "green"],
            ["Bugungi chiqim", units(daily.out), "red"],
            ["Bugungi sotuv tushumi", money(daily.revenue)]
        ]) +
        card(`<form id="dashboard-period" class="filters">${periodFields()}</form>`) +
        '<div id="charts" class="columns"></div>' +
        `<div class="columns">
            ${card("<h2>So‘nggi harakatlar</h2>" + historyTable(data, movements.slice(-5)))}
            ${card("<h2>Kam qolgan tovarlar</h2>" +
                table(["Tovar", "Qoldiq", "Minimal", "Holat"], low,
                    "Kam qolgan tovar yo‘q."))}
        </div>`;

    const form = page.querySelector("#dashboard-period");
    const container = page.querySelector("#charts");

    function updateCharts() {
        const [from, to] = getPeriod(form);
        const days = (Date.parse(to) - Date.parse(from)) / 86400000 + 1;

        if (!Number.isFinite(days) || days < 1 || days > 31) {
            container.innerHTML = card("<p>Diagramma uchun 1–31 kunlik davrni tanlang.</p>");
            return;
        }

        const filtered = inPeriod(movements, from, to);
        container.innerHTML =
            card('<h2>Kunlik kirim va chiqim</h2><p><span class="green">Kirim</span> · <span class="red">Chiqim</span></p>' +
                chart(filtered, from, to)) +
            card("<h2>Sotuv tushumi</h2>" + chart(filtered, from, to, true));
    }

    form.addEventListener("input", updateCharts);
    updateCharts();
}

function showProducts(data) {
    const allCategories = categoryList(data);

    page.innerHTML = heading("Mahsulotlar", "Ombordagi tovarlar",
        routeLink("yangi", "+ Tovar qo‘shish")) +
        card(`<div class="filters">
            <label>Qidirish<input id="search" type="search" placeholder="Nomi yoki mahsulot kodi"></label>
            <label>Kategoriya<select id="category-filter">
                <option value="">Barchasi</option>${options(allCategories)}
            </select></label>
            <label>Holat<select id="stock-filter">
                <option value="">Barchasi</option>
                <option value="available">Mavjud</option>
                <option value="low">Kam qoldiq</option>
                <option value="out">Tugagan</option>
            </select></label>
        </div><div id="results"></div>`);

    function filterProducts() {
        const query = page.querySelector("#search").value.trim().toLowerCase();
        const category = page.querySelector("#category-filter").value;
        const status = page.querySelector("#stock-filter").value;

        const rows = data.products.flatMap(product => {
            const quantity = stock(data, product.id);
            const state = quantity <= 0 ? "out" :
                quantity <= product.minStock ? "low" : "available";

            if (!(product.name + " " + product.sku).toLowerCase().includes(query) ||
                (category && category !== product.categoryId) ||
                (status && status !== state)) return [];

            return [[
                productLink(product), escapeHTML(product.sku),
                escapeHTML(allCategories.find(item => item.id === product.categoryId)?.name),
                units(quantity), money(product.salePrice), stockBadge(quantity, product.minStock)
            ]];
        });

        page.querySelector("#results").innerHTML = table(
            ["Tovar", "Mahsulot kodi", "Kategoriya", "Qoldiq", "Sotuv narxi", "Holat"],
            rows, "Mahsulot topilmadi."
        );
    }

    page.querySelector(".filters").addEventListener("input", filterProducts);
    filterProducts();
}

function formPage(title, fields, back) {
    page.innerHTML = heading(title) + `<section class="card form-card">
        <form id="editor">
            <div class="form-grid">${fields}</div>
            <p class="error" role="alert"></p>
            <div class="actions">
                <button class="button" type="submit">Saqlash</button>
                ${routeLink(back, "Bekor qilish", true)}
            </div>
        </form>
    </section>`;

    const form = page.querySelector("#editor");

    form.addEventListener("input", event => {
        const field = event.target;
        field.removeAttribute("aria-invalid");
        const feedback = field.closest("label")?.querySelector("[data-field-error]");
        if (feedback) feedback.textContent = "";
        form.querySelector('[role="alert"]').textContent = "";
    });

    return form;
}

function feedback(form, message, field) {
    const fieldError = field?.closest("label")?.querySelector("[data-field-error]");
    if (fieldError) {
        field.setAttribute("aria-invalid", "true");
        fieldError.textContent = message;
        field.focus();
    } else {
        form.querySelector('[role="alert"]').textContent = message;
    }
}

function readImage(file) {
    return new Promise((resolve, reject) => {
        if (!["image/png", "image/jpeg", "image/webp"].includes(file.type) ||
            file.size > 512 * 1024) {
            reject(new Error("512 KB gacha bo‘lgan PNG, JPG yoki WebP rasm tanlang."));
            return;
        }

        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(new Error("Rasmni o‘qib bo‘lmadi."));
        reader.readAsDataURL(file);
    });
}

function showProductForm(data, product) {
    const back = product ? `tovar/${encodeURIComponent(product.id)}` : "mahsulotlar";
    const form = formPage(product ? "Tovarni tahrirlash" : "Yangi tovar", `
        <label class="full">Tovar nomi
            <input name="name" required maxlength="100" value="${escapeHTML(product?.name)}">
            <small class="error" data-field-error></small>
        </label>
        <label>Mahsulot kodi
            <input name="sku" required maxlength="40" value="${escapeHTML(product?.sku)}">
            <small class="error" data-field-error></small>
        </label>
        <label>Kategoriya
            <select name="category" required><option value="">Tanlang</option>
                ${options(categoryList(data), product?.categoryId)}
            </select>
        </label>
        <label>Sotuv narxi (so‘m)
            <input name="price" type="number" min="0" max="9999999999"
                step="1" required value="${escapeHTML(product?.salePrice)}">
        </label>
        <label>Minimal qoldiq (dona)
            <input name="minimum" type="number" min="0" max="999999"
                step="1" required value="${product?.minStock ?? 0}">
        </label>
        <label class="full">Rasm (ixtiyoriy)
            <input name="image" type="file" accept="image/png,image/jpeg,image/webp">
            <small class="muted">PNG, JPG yoki WebP, 512 KB gacha</small>
            <small class="error" data-field-error></small>
        </label>
        <label class="full">Izoh (ixtiyoriy)
            <textarea name="description" rows="2">${escapeHTML(product?.description)}</textarea>
        </label>`, back);

    form.addEventListener("submit", async event => {
        event.preventDefault();
        const button = form.querySelector("button");
        if (button.disabled) return;

        const values = new FormData(form);
        const name = values.get("name").trim();
        const sku = values.get("sku").trim().toUpperCase();
        const file = values.get("image");
        let image = product?.image ?? "";

        if (!name) return feedback(form, "Tovar nomini kiriting.", form.elements.name);
        if (!sku) return feedback(form, "Mahsulot kodini kiriting.", form.elements.sku);

        button.disabled = true;

        try {
            if (file.size) image = await readImage(file);

            const fresh = readData();
            if (fresh.products.some(item => item.sku.toUpperCase() === sku &&
                item.id !== product?.id)) {
                feedback(form, "Bu mahsulot kodi ishlatilgan.", form.elements.sku);
                return;
            }

            const item = {
                ...product,
                id: product?.id ?? crypto.randomUUID(),
                name, sku, image,
                categoryId: values.get("category"),
                salePrice: Number(values.get("price")),
                minStock: Number(values.get("minimum")),
                description: values.get("description").trim()
            };

            fresh.categories = categoryList(fresh);
            fresh.products = product
                ? fresh.products.map(old => old.id === item.id ? item : old)
                : [...fresh.products, item];

            saveData(fresh);
            go(`tovar/${encodeURIComponent(item.id)}`,
                product ? "Tovar yangilandi." : "Tovar 0 dona qoldiq bilan qo‘shildi.");
        } catch (error) {
            feedback(form, error.name === "QuotaExceededError"
                ? "Brauzer xotirasi to‘ldi. Kichikroq rasm tanlang."
                : error.message || "Tovarni saqlab bo‘lmadi.");
        } finally {
            button.disabled = false;
        }
    });
}

function showProduct(data, product) {
    const id = encodeURIComponent(product.id);
    const quantity = stock(data, product.id);
    const category = categoryList(data).find(item => item.id === product.categoryId);
    const image = /^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(product.image ?? "")
        ? `<img class="product-image" src="${escapeHTML(product.image)}" alt="${escapeHTML(product.name)}">`
        : "";

    page.innerHTML = heading(escapeHTML(product.name), `Kod: ${escapeHTML(product.sku)}`,
        routeLink(`tahrir/${id}`, "Tahrirlash", true) +
        routeLink(`kirim/${id}`, "Kirim qilish") +
        routeLink(`chiqim/${id}`, "Chiqim qilish", true)) +
        card(`${image}
            <p>${stockBadge(quantity, product.minStock)}</p>
            <p>${escapeHTML(product.description)}</p>
            ${metrics([
                ["Kategoriya", escapeHTML(category?.name)],
                ["Qoldiq", units(quantity)],
                ["Sotuv narxi", money(product.salePrice)],
                ["Minimal qoldiq", units(product.minStock)]
            ])}`) +
        card("<h2>Harakatlar tarixi</h2>" +
            historyTable(data, ledger(data).filter(item => item.productId === product.id)));
}

function showMovement(data, type, id) {
    const incoming = type === "in";

    if (!data.products.length) {
        page.innerHTML = heading(incoming ? "Kirim qilish" : "Chiqim qilish") +
            card("<p>Avval mahsulot qo‘shing.</p>" + routeLink("yangi", "+ Tovar qo‘shish"));
        return;
    }

    const form = formPage(incoming ? "Kirim qilish" : "Chiqim qilish", `
        <label class="full">Tovar
            <select name="product">${options(data.products.map(product => ({
                id: product.id, name: `${product.name} (${product.sku})`
            })), id)}</select>
        </label>
        <label>Miqdor (dona)
            <input name="quantity" type="number" min="1" max="999999" step="1" required>
            <small class="error" data-field-error></small>
        </label>
        ${incoming ? "" : `<label>Sabab
            <select name="reason">
                <option value="sale">Sotuv</option>
                <option value="writeoff">Hisobdan chiqarish</option>
            </select>
        </label>`}
        <label data-price>${incoming ? "Birlik xarid narxi" : "Birlik sotuv narxi"} (so‘m)
            <input name="price" type="number" min="0" max="9999999999" step="1" required>
        </label>
        <label>Sana
            <input name="day" type="date" value="${today()}" max="${today()}" required>
        </label>
        ${incoming ? '<label>Yetkazib beruvchi (ixtiyoriy)<input name="supplier"></label>' : ""}
        <label class="full">Izoh (ixtiyoriy)<textarea name="note" rows="2"></textarea></label>
        <p class="preview full" id="preview"></p>`,
        id ? `tovar/${encodeURIComponent(id)}` : "dashboard");

    const fields = form.elements;
    const button = form.querySelector("button");

    function candidate() {
        return {
            id: crypto.randomUUID(),
            productId: fields.product.value,
            type,
            reason: incoming ? "purchase" : fields.reason.value,
            quantity: Number(fields.quantity.value),
            unitPrice: fields.price.disabled ? null : Number(fields.price.value),
            day: fields.day.value,
            supplier: fields.supplier?.value.trim() ?? "",
            note: fields.note.value.trim()
        };
    }

    function preview() {
        const fresh = readData();
        const current = stock(fresh, fields.product.value);
        const quantity = Number(fields.quantity.value);
        const sale = !incoming && fields.reason.value === "sale";
        fields.price.disabled = !incoming && !sale;
        form.querySelector("[data-price]").hidden = fields.price.disabled;

        const result = current + (incoming ? quantity : -quantity);
        const insufficient = !incoming && quantity > 0 && (
            result < 0 || (fields.day.value && ledger({
                ...fresh, movements: [...fresh.movements, candidate()]
            }).some(item => item.productId === fields.product.value && item.balance < 0))
        );

        button.disabled = insufficient;
        const quantityError = fields.quantity.closest("label").querySelector("[data-field-error]");
        quantityError.textContent = insufficient ? "Omborda tanlangan sana uchun yetarli tovar yo‘q." : "";
        if (insufficient) fields.quantity.setAttribute("aria-invalid", "true");
        else fields.quantity.removeAttribute("aria-invalid");

        form.querySelector("#preview").textContent = insufficient
            ? `Joriy qoldiq: ${units(current)} · Omborda yetarli tovar yo‘q.`
            : `Joriy qoldiq: ${units(current)} · Amaldan keyin: ${units(result)}` +
                (sale ? ` · Sotuv tushumi: ${money(quantity * Number(fields.price.value))}` : "");
    }

    if (!incoming) {
        const setPrice = () => {
            const product = data.products.find(item => item.id === fields.product.value);
            fields.price.value = product?.salePrice ?? "";
        };

        fields.product.addEventListener("change", () => { setPrice(); preview(); });
        setPrice();
    }

    form.addEventListener("input", preview);
    preview();

    form.addEventListener("submit", event => {
        event.preventDefault();
        if (button.disabled) return;

        try {
            const fresh = readData();
            const movement = candidate();

            if (!fresh.products.some(item => item.id === movement.productId)) {
                feedback(form, "Tovar topilmadi. Sahifani yangilang.");
                return;
            }

            fresh.movements.push(movement);

            if (ledger(fresh).some(item =>
                item.productId === movement.productId && item.balance < 0
            )) {
                feedback(form, "Omborda yetarli tovar yo‘q.", fields.quantity);
                return;
            }

            saveData(fresh);
            go(`tovar/${encodeURIComponent(movement.productId)}`,
                incoming ? "Kirim saqlandi." : "Chiqim saqlandi.");
        } catch {
            feedback(form, "Amalni brauzer xotirasiga saqlab bo‘lmadi.");
        }
    });
}

function showHistory(data) {
    const movements = ledger(data);

    page.innerHTML = heading("Harakatlar tarixi", "Kirim va chiqim yozuvlari") +
        card(`<form id="history-filters" class="filters">
            <label>Boshlanish sanasi<input type="date" name="from"></label>
            <label>Tugash sanasi<input type="date" name="to"></label>
            <label>Tovar<select name="product">
                <option value="">Barchasi</option>${options(data.products)}
            </select></label>
            <label>Amal<select name="type">
                <option value="">Barchasi</option>
                <option value="in">Kirim</option><option value="out">Chiqim</option>
            </select></label>
            <label>Sabab<select name="reason">
                <option value="">Barchasi</option>
                <option value="purchase">Kirim</option>
                <option value="sale">Sotuv</option>
                <option value="writeoff">Hisobdan chiqarish</option>
            </select></label>
        </form><div id="results"></div>`);

    const form = page.querySelector("#history-filters");

    function filter() {
        const { from, to, product, type, reason } = form.elements;
        const results = page.querySelector("#results");

        if (from.value && to.value && from.value > to.value) {
            results.textContent = "Boshlanish sanasi tugash sanasidan keyin bo‘lishi mumkin emas.";
            return;
        }

        results.innerHTML = historyTable(data, movements.filter(item =>
            (!from.value || item.day >= from.value) &&
            (!to.value || item.day <= to.value) &&
            (!product.value || item.productId === product.value) &&
            (!type.value || item.type === type.value) &&
            (!reason.value || item.reason === reason.value)
        ));
    }

    form.addEventListener("input", filter);
    filter();
}

function showReports(data) {
    const movements = ledger(data);
    page.innerHTML = heading("Hisobotlar", "Tanlangan davr bo‘yicha ko‘rsatkichlar") +
        card(`<form id="report-period" class="filters">${periodFields()}</form>`) +
        '<div id="results"></div>';

    const form = page.querySelector("#report-period");

    function update() {
        const [from, to] = getPeriod(form);
        const results = page.querySelector("#results");

        if (!from || !to || from > to) {
            results.textContent = "To‘g‘ri sana oralig‘ini tanlang.";
            return;
        }

        const selected = inPeriod(movements, from, to);
        const total = totals(selected);
        const sales = new Map();

        selected.filter(isSale).forEach(item => {
            const row = sales.get(item.productId) ?? { quantity: 0, revenue: 0 };
            row.quantity += item.quantity;
            row.revenue += item.quantity * item.unitPrice;
            sales.set(item.productId, row);
        });

        const rows = [...sales].sort((a, b) => b[1].quantity - a[1].quantity)
            .map(([id, row], index) => {
                const product = data.products.find(item => item.id === id);
                return [index + 1, product ? productLink(product) : "—",
                    units(row.quantity), money(row.revenue)];
            });

        results.innerHTML = metrics([
            ["Jami kirim", units(total.in), "green"],
            ["Jami chiqim", units(total.out), "red"],
            ["Sotuv tushumi", money(total.revenue)]
        ]) + card("<h2>Eng ko‘p sotilgan tovarlar</h2>" +
            table(["№", "Tovar", "Sotilgan", "Sotuv tushumi"], rows,
                "Tanlangan davrda sotuv bo‘lmagan."));
    }

    form.addEventListener("input", update);
    update();
}

function showResult(data) {
    const rows = ledger(data);
    const latestSale = [...rows].reverse().find(isSale);

    if (!latestSale) {
        page.innerHTML = heading("Demo natijasi") +
            card("<p>Natijani ko‘rish uchun mahsulot qo‘shing, kirim qiling va sotuvni saqlang.</p>" +
                routeLink("yangi", "Tovar qo‘shish"));
        return;
    }

    const product = data.products.find(item => item.id === latestSale.productId);
    const revenue = latestSale.quantity * latestSale.unitPrice;
    const cost = latestSale.cost;
    const quantity = stock(data, latestSale.productId);

    page.innerHTML = heading("Har bir amal — aniq natija", "Oxirgi sotuv natijasi") +
        card(`<p class="green">Sotuv qayd etildi · ${units(latestSale.quantity)} sotildi
            · ${units(latestSale.balance)} qoldi · ${money(revenue)} tushum</p>`) +
        metrics([
            ["Sotuv tushumi", money(revenue)],
            ["Sotilgan tovar tannarxi", cost == null ? "Ma’lumot yetarli emas" : money(cost)],
            ["Yalpi foyda", cost == null ? "Hisoblanmadi" : money(revenue - cost), "green"]
        ]) +
        `<div class="columns">
            ${card(`<h2>${product ? productLink(product) : "Tovar"}</h2>
                <p class="metric-value">${units(quantity)}</p>
                ${product ? stockBadge(quantity, product.minStock) : ""}`)}
            ${card("<h2>Ushbu tovar bo‘yicha harakatlar</h2>" +
                historyTable(data, rows.filter(item => item.productId === latestSale.productId)))}
        </div>`;
}

function render() {
    if (!hasAccess()) {
        app.hidden = true;
        location.replace("./login.html");
        return;
    }

    app.hidden = false;

    try {
        const data = readData();
        const [route, encodedId] = (location.hash.slice(1) || "dashboard").split("/");
        const id = encodedId ? decodeURIComponent(encodedId) : "";
        const product = data.products.find(item => item.id === id);
        const active = ["yangi", "tovar", "tahrir"].includes(route)
            ? "mahsulotlar" : route;

        document.querySelectorAll("#navigation a").forEach(link => {
            if (link.hash === "#" + active) link.setAttribute("aria-current", "page");
            else link.removeAttribute("aria-current");
        });

        switch (route) {
            case "mahsulotlar": showProducts(data); break;
            case "yangi": showProductForm(data); break;
            case "tovar": product ? showProduct(data, product) : showProducts(data); break;
            case "tahrir": product ? showProductForm(data, product) : showProducts(data); break;
            case "kirim": showMovement(data, "in", id); break;
            case "chiqim": showMovement(data, "out", id); break;
            case "tarix": showHistory(data); break;
            case "hisobotlar": showReports(data); break;
            case "natija": showResult(data); break;
            default: showDashboard(data);
        }
    } catch {
        page.textContent = "Demo ma’lumotlarini ochib bo‘lmadi.";
    }
}

document.querySelector("#logout").addEventListener("click", () => {
    sessionStorage.removeItem(accessKey);
    localStorage.removeItem(accessKey);
    location.replace("./login.html");
});

document.querySelector("#navigation").addEventListener("click", () => showNotice(""));
window.addEventListener("hashchange", render);
window.addEventListener("pageshow", render);
window.addEventListener("storage", event => {
    if (event.key === accessKey) render();
});

render();