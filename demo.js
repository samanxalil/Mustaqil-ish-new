"use strict";

const accessKey = "ombor-demo-login";
const storageKey = "ombor-uz-demo-v1";
const app = document.querySelector("#app");
const page = document.querySelector("#page");
const notice = document.querySelector("#notice");
const formatNumber = new Intl.NumberFormat("uz-UZ");
const formatDate = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Tashkent"
});

const today = () => formatDate.format(new Date());
const units = number => `${formatNumber.format(number)} dona`;
const money = number => `${formatNumber.format(number)} so‘m`;
const id = () => crypto.randomUUID();

function escapeHTML(value) {
    const symbols = {
        "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    };

    return String(value ?? "").replace(/[&<>"']/g, char => symbols[char]);
}

function readData() {
    return JSON.parse(localStorage.getItem(storageKey)) ?? {
        products: [],
        movements: []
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

function stock(data, productId) {
    return data.movements.reduce((balance, movement) => {
        if (movement.productId !== productId) return balance;

        const change = movement.type === "in"
            ? movement.quantity : -movement.quantity;

        return balance + change;
    }, 0);
}

function totals(movements) {
    return movements.reduce((result, movement) => {
        result[movement.type] += movement.quantity;

        if (movement.type === "out" && movement.reason === "sale") {
            result.revenue += movement.quantity * movement.unitPrice;
        }

        return result;
    }, { in: 0, out: 0, revenue: 0 });
}

function go(route, message = "") {
    notice.textContent = message;
    notice.hidden = !message;

    if (location.hash === `#${route}`) render();
    else location.hash = route;
}

function link(route, label, secondary = false) {
    return `<a class="button${secondary ? " secondary" : ""}"
        href="#${route}">${label}</a>`;
}

function productLink(product) {
    return `<a href="#tovar/${encodeURIComponent(product.id)}">
        ${escapeHTML(product.name)}
    </a>`;
}

function heading(title, description = "", actions = "") {
    return `<header class="heading">
        <div><h1>${title}</h1><p class="muted">${description}</p></div>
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

function table(columns, rows, empty = "Hozircha yozuv yo‘q.") {
    if (!rows.length) return `<p class="muted">${empty}</p>`;

    return `<div class="table-wrap"><table>
        <thead><tr>${columns.map(column =>
            `<th scope="col">${column}</th>`).join("")}</tr></thead>
        <tbody>${rows.map(row => `<tr>${row.map(value =>
            `<td>${value}</td>`).join("")}</tr>`).join("")}</tbody>
    </table></div>`;
}

function stockStatus(quantity, minimum) {
    if (quantity === 0) return '<span class="badge empty">Tugagan</span>';
    if (quantity <= minimum) return '<span class="badge low">Kam qoldiq</span>';
    return '<span class="badge">Mavjud</span>';
}

function productOptions(products, selected = "") {
    return products.map(product =>
        `<option value="${escapeHTML(product.id)}"
            ${product.id === selected ? "selected" : ""}>
            ${escapeHTML(product.name)} (${escapeHTML(product.sku)})
        </option>`
    ).join("");
}

function movementTable(data, movements) {
    const ordered = movements.slice().reverse().sort(
        (first, second) => second.day.localeCompare(first.day)
    );

    return table(
        ["Sana", "Tovar", "Amal", "Miqdor", "Birlik narxi"],
        ordered.map(movement => {
            const product = data.products.find(item => item.id === movement.productId);
            const incoming = movement.type === "in";
            const action = incoming ? "Kirim" :
                movement.reason === "sale" ? "Sotuv" : "Hisobdan chiqarish";

            return [
                escapeHTML(movement.day),
                product ? productLink(product) : "—",
                `<span class="${incoming ? "green" : "red"}">${action}</span>`,
                `${incoming ? "+" : "−"}${units(movement.quantity)}`,
                movement.unitPrice == null ? "—" : money(movement.unitPrice)
            ];
        })
    );
}

function lastDays(count) {
    const end = new Date(`${today()}T00:00:00Z`);

    return Array.from({ length: count }, (_, index) => {
        const date = new Date(end);
        date.setUTCDate(date.getUTCDate() - count + 1 + index);
        return date.toISOString().slice(0, 10);
    });
}

function charts(data, count) {
    const rows = lastDays(count).map(day => ({
        day,
        ...totals(data.movements.filter(movement => movement.day === day))
    }));

    const quantityMax = Math.max(1, ...rows.flatMap(row => [row.in, row.out]));
    const revenueMax = Math.max(1, ...rows.map(row => row.revenue));

    function bar(value, max, color, label) {
        return `<span class="bar ${color}" style="height:${value / max * 100}%"
            title="${label}"></span>`;
    }

    function chart(revenue) {
        return `<div class="chart">${rows.map(row => {
            const label = revenue ? money(row.revenue) :
                `Kirim ${units(row.in)}, chiqim ${units(row.out)}`;

            return `<div class="chart-day">
                <div class="bars" role="img" aria-label="${row.day}: ${label}">
                    ${revenue
                        ? bar(row.revenue, revenueMax, "", label)
                        : bar(row.in, quantityMax, "in", units(row.in)) +
                          bar(row.out, quantityMax, "out", units(row.out))}
                </div>
                <span>${row.day.slice(5)}</span>
            </div>`;
        }).join("")}</div>`;
    }

    return card('<h2>Kunlik kirim va chiqim</h2><p>Kirim · Chiqim</p>' + chart(false)) +
        card("<h2>Sotuv tushumi</h2>" + chart(true));
}

function showDashboard(data) {
    const daily = totals(data.movements.filter(movement => movement.day === today()));
    const total = totals(data.movements);
    const low = data.products.flatMap(product => {
        const quantity = stock(data, product.id);
        if (quantity > product.minStock) return [];

        return [[productLink(product), units(quantity),
            units(product.minStock), stockStatus(quantity, product.minStock)]];
    });

    page.innerHTML = heading("Ombor holati", "Bugungi ko‘rsatkichlar",
        link("kirim", "+ Kirim qilish") + link("chiqim", "Chiqim qilish", true)) +
        metrics([
            ["Mahsulot turlari", data.products.length],
            ["Jami qoldiq", units(total.in - total.out)],
            ["Bugungi kirim", units(daily.in), "green"],
            ["Bugungi chiqim", units(daily.out), "red"],
            ["Bugungi sotuv tushumi", money(daily.revenue)]
        ]) +
        card(`<label>Diagrammalar davri
            <select id="chart-period">
                <option value="1">Bugun</option>
                <option value="7" selected>7 kun</option>
                <option value="30">30 kun</option>
            </select>
        </label>`) +
        '<div id="charts" class="columns"></div>' +
        `<div class="columns">
            ${card("<h2>So‘nggi harakatlar</h2>" +
                movementTable(data, data.movements.slice(-5)))}
            ${card("<h2>Kam qolgan tovarlar</h2>" +
                table(["Tovar", "Qoldiq", "Minimal", "Holat"], low))}
        </div>`;

    const period = page.querySelector("#chart-period");
    const update = () => {
        page.querySelector("#charts").innerHTML = charts(data, Number(period.value));
    };

    period.addEventListener("change", update);
    update();
}

function showProducts(data) {
    page.innerHTML = heading("Mahsulotlar", "Ombordagi tovarlar",
        link("kirim/yangi", "+ Yangi tovar kirimi")) +
        card(`<div class="filters">
            <label>Qidirish
                <input id="search" type="search" placeholder="Tovar nomi yoki kodi">
            </label>
        </div><div id="results"></div>`);

    const search = page.querySelector("#search");

    function filter() {
        const query = search.value.trim().toLowerCase();
        const rows = data.products
            .filter(product => `${product.name} ${product.sku}`.toLowerCase().includes(query))
            .map(product => {
                const quantity = stock(data, product.id);

                return [
                    productLink(product),
                    escapeHTML(product.sku),
                    units(quantity),
                    money(product.salePrice),
                    stockStatus(quantity, product.minStock)
                ];
            });

        page.querySelector("#results").innerHTML = table(
            ["Tovar", "Mahsulot kodi", "Qoldiq", "Sotuv narxi", "Holat"],
            rows, "Tovar topilmadi."
        );
    }

    search.addEventListener("input", filter);
    filter();
}

function showProduct(data, product) {
    const productId = encodeURIComponent(product.id);
    const quantity = stock(data, product.id);

    page.innerHTML = heading(
        escapeHTML(product.name),
        `Mahsulot kodi: ${escapeHTML(product.sku)}`,
        link(`kirim/${productId}`, "Kirim qilish") +
        link(`chiqim/${productId}`, "Chiqim qilish", true)
    ) + metrics([
        ["Qoldiq", units(quantity)],
        ["Minimal qoldiq", units(product.minStock)],
        ["Sotuv narxi", money(product.salePrice)],
        ["Holat", stockStatus(quantity, product.minStock)]
    ]) + card("<h2>Shu tovarning harakatlari</h2>" + movementTable(
        data, data.movements.filter(movement => movement.productId === product.id)
    ));
}

function editor(title, fields) {
    page.innerHTML = heading(title) + `<section class="card form-card">
        <form id="editor">
            <div class="fields">${fields}</div>
            <p class="preview" id="preview"></p>
            <p class="error" role="alert"></p>
            <div class="actions">
                <button type="submit">Saqlash</button>
                ${link("dashboard", "Bekor qilish", true)}
            </div>
        </form>
    </section>`;

    return page.querySelector("#editor");
}

function showIncoming(data, selected) {
    const defaultProduct = selected === "yangi" || !data.products.length
        ? "new" : selected || data.products[0].id;

    const form = editor("Kirim qilish", `
        <label class="full">Qaysi tovar keldi?
            <select name="product">
                <option value="new" ${defaultProduct === "new" ? "selected" : ""}>
                    + Yangi tovar
                </option>
                ${productOptions(data.products, defaultProduct)}
            </select>
        </label>

        <label class="full" data-new>Tovar nomi
            <input name="name" maxlength="100" placeholder="Masalan, USB kabel" required>
        </label>

        <label data-new>Mahsulot kodi
            <input name="sku" maxlength="40" placeholder="Masalan, USB-01" required>
        </label>

        <label data-new>Sotuv narxi (so‘m)
            <input name="salePrice" type="number" min="0" max="999999999"
                step="1" required>
        </label>

        <label data-new>Minimal qoldiq (dona)
            <input name="minStock" type="number" min="0" max="999999"
                step="1" value="0" required>
        </label>

        <label>Kelgan tovar soni (dona)
            <input name="quantity" type="number" min="1" max="999999" step="1" required>
        </label>

        <label>Bir dona xarid narxi (so‘m)
            <input name="price" type="number" min="0" max="999999999" step="1" required>
        </label>

        <label>Sana
            <input name="day" type="date" value="${today()}" max="${today()}" required>
        </label>
    `);

    const fields = form.elements;
    const error = form.querySelector(".error");
    const preview = form.querySelector("#preview");

    function update() {
        const isNew = fields.product.value === "new";

        form.querySelectorAll("[data-new]").forEach(label => {
            label.hidden = !isNew;
            label.querySelector("input").disabled = !isNew;
        });

        const current = isNew ? 0 : stock(data, fields.product.value);
        const incoming = Number(fields.quantity.value);

        error.textContent = "";
        preview.textContent =
            `Hozirgi qoldiq: ${units(current)} → Kirimdan keyin: ${units(current + incoming)}`;
    }

    form.addEventListener("input", update);
    update();

    form.addEventListener("submit", event => {
        event.preventDefault();

        try {
            const fresh = readData();
            let productId = fields.product.value;

            if (productId === "new") {
                const name = fields.name.value.trim();
                const sku = fields.sku.value.trim().toUpperCase();

                if (!name || !sku) {
                    error.textContent = "Tovar nomi va mahsulot kodini kiriting.";
                    return;
                }

                if (fresh.products.some(product => product.sku.toUpperCase() === sku)) {
                    error.textContent =
                        "Bu kod mavjud. Ro‘yxatdan o‘sha tovarni tanlang.";
                    return;
                }

                productId = id();
                fresh.products.push({
                    id: productId,
                    name,
                    sku,
                    categoryId: "other",
                    salePrice: Number(fields.salePrice.value),
                    minStock: Number(fields.minStock.value)
                });
            } else if (!fresh.products.some(product => product.id === productId)) {
                error.textContent = "Tovar topilmadi. Sahifani yangilang.";
                return;
            }

            fresh.movements.push({
                id: id(),
                productId,
                type: "in",
                reason: "purchase",
                quantity: Number(fields.quantity.value),
                unitPrice: Number(fields.price.value),
                day: fields.day.value
            });

            // Yangi tovar va uning birinchi kirimi birga saqlanadi.
            saveData(fresh);
            go(`tovar/${encodeURIComponent(productId)}`,
                `Kirim saqlandi. Qoldiq: ${units(stock(fresh, productId))}.`);
        } catch {
            error.textContent = "Kirimni brauzer xotirasiga saqlab bo‘lmadi.";
        }
    });
}

function showOutgoing(data, selected) {
    if (!data.products.length) {
        page.innerHTML = heading("Chiqim qilish") +
            card("<p>Omborda hali tovar yo‘q. Avval kirim qiling.</p>" +
                link("kirim/yangi", "Yangi tovar kirimi"));
        return;
    }

    const form = editor("Chiqim qilish", `
        <label class="full">Qaysi tovar chiqdi?
            <select name="product">${productOptions(data.products, selected)}</select>
        </label>
        <label>Chiqayotgan tovar soni (dona)
            <input name="quantity" type="number" min="1" max="999999" step="1" required>
        </label>
        <label>Sabab
            <select name="reason">
                <option value="sale">Sotuv</option>
                <option value="writeoff">Hisobdan chiqarish</option>
            </select>
        </label>
        <label data-sale>Bir dona sotuv narxi (so‘m)
            <input name="price" type="number" min="0" max="999999999" step="1" required>
        </label>
    `);

    const fields = form.elements;
    const error = form.querySelector(".error");
    const preview = form.querySelector("#preview");
    const submit = form.querySelector('button[type="submit"]');

    function setPrice() {
        const product = data.products.find(item => item.id === fields.product.value);
        fields.price.value = product.salePrice;
    }

    function update() {
        const quantity = Number(fields.quantity.value);
        const current = stock(data, fields.product.value);
        const sale = fields.reason.value === "sale";
        const insufficient = quantity > current;

        form.querySelector("[data-sale]").hidden = !sale;
        fields.price.disabled = !sale;
        submit.disabled = insufficient;
        error.textContent = insufficient ? "Omborda yetarli tovar yo‘q." : "";

        preview.textContent = insufficient
            ? `Hozirgi qoldiq: ${units(current)}`
            : `Hozirgi qoldiq: ${units(current)} → Chiqimdan keyin: ${units(current - quantity)}` +
                (sale ? ` · Tushum: ${money(quantity * Number(fields.price.value))}` : "");
    }

    fields.product.addEventListener("change", () => {
        setPrice();
        update();
    });

    form.addEventListener("input", update);
    setPrice();
    update();

    form.addEventListener("submit", event => {
        event.preventDefault();

        try {
            const fresh = readData();
            const productId = fields.product.value;
            const quantity = Number(fields.quantity.value);

            if (!fresh.products.some(product => product.id === productId) ||
                quantity > stock(fresh, productId)) {
                error.textContent = "Omborda yetarli tovar yo‘q. Qoldiqni tekshiring.";
                return;
            }

            const sale = fields.reason.value === "sale";
            fresh.movements.push({
                id: id(),
                productId,
                type: "out",
                reason: fields.reason.value,
                quantity,
                unitPrice: sale ? Number(fields.price.value) : null,
                day: today()
            });

            saveData(fresh);
            go(`tovar/${encodeURIComponent(productId)}`,
                `Chiqim saqlandi. Qoldiq: ${units(stock(fresh, productId))}.`);
        } catch {
            error.textContent = "Chiqimni brauzer xotirasiga saqlab bo‘lmadi.";
        }
    });
}

function showHistory(data, report = false) {
    page.innerHTML = heading(
        report ? "Hisobotlar" : "Harakatlar tarixi",
        "Sana bo‘yicha ombor yozuvlarini ko‘ring"
    ) + card(`<div class="filters">
        <label>Boshlanish sanasi<input id="from" type="date"></label>
        <label>Tugash sanasi<input id="to" type="date" value="${today()}"></label>
        <label>Tovar<select id="product-filter">
            <option value="">Barchasi</option>${productOptions(data.products)}
        </select></label>
    </div><div id="results"></div>`);

    function filter() {
        const from = page.querySelector("#from").value;
        const to = page.querySelector("#to").value;
        const product = page.querySelector("#product-filter").value;
        const results = page.querySelector("#results");

        if (from && to && from > to) {
            results.textContent = "Boshlanish sanasi tugash sanasidan keyin bo‘lishi mumkin emas.";
            return;
        }

        const movements = data.movements.filter(movement =>
            (!from || movement.day >= from) &&
            (!to || movement.day <= to) &&
            (!product || movement.productId === product)
        );

        const total = totals(movements);
        results.innerHTML = (report ? metrics([
            ["Jami kirim", units(total.in), "green"],
            ["Jami chiqim", units(total.out), "red"],
            ["Sotuv tushumi", money(total.revenue)]
        ]) : "") + movementTable(data, movements);
    }

    page.querySelector(".filters").addEventListener("input", filter);
    filter();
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
        const selected = encodedId ? decodeURIComponent(encodedId) : "";
        const product = data.products.find(item => item.id === selected);
        const active = route === "tovar" ? "mahsulotlar" : route;

        document.querySelectorAll("#navigation a").forEach(item => {
            if (item.hash === `#${active}`) item.setAttribute("aria-current", "page");
            else item.removeAttribute("aria-current");
        });

        switch (route) {
            case "mahsulotlar": showProducts(data); break;
            case "tovar":
                if (product) showProduct(data, product);
                else showProducts(data);
                break;
            case "kirim":
                showIncoming(data, selected === "yangi" ? "yangi" : product?.id);
                break;
            case "chiqim": showOutgoing(data, product?.id); break;
            case "tarix": showHistory(data); break;
            case "hisobotlar": showHistory(data, true); break;
            default: showDashboard(data);
        }
    } catch {
        page.textContent = "Ombor ma’lumotlarini ochib bo‘lmadi.";
    }
}

document.querySelector("#logout").addEventListener("click", () => {
    sessionStorage.removeItem(accessKey);
    localStorage.removeItem(accessKey);
    location.replace("./login.html");
});

document.querySelector("#navigation").addEventListener("click", () => {
    notice.hidden = true;
});

window.addEventListener("hashchange", render);
window.addEventListener("pageshow", render);
render();