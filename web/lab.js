const byId = id => document.getElementById(id);
const angles = [[0, 90], [45, 135]];
const ink = basis => basis ? "var(--blue)" : "var(--green)";
let duration = 2600;
const symbol = basis => basis ? "×" : "+";
const mistake = p => p.use === "check" && p.bit !== p.reading;
const hitTime = 0.56;
const landTime = 0.80;
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

let photons = [];
let current = 0;
let elapsed = 0;
let frame = 0;
let lastTime = 0;
let single = false;
let announced = "";
let layout;
const narrow = matchMedia("(max-width: 620px)");
let basisColumns = [];

function position(element, x, y) {
  element.setAttribute("transform", "translate(" + x + " " + y + ")");
}

function rotate(element, angle) {
  element.setAttribute("transform", "rotate(" + (-angle) + ")");
}

function resize() {
  const width = byId("scene").getBoundingClientRect().width;
  const compact = width < 500;
  const scale = Math.min(1, width / 500);
  const inset = Math.round(98 * (1 - scale));
  for (const portrait of document.querySelectorAll(".portrait")) {
    portrait.setAttribute("transform", "translate(0 -57) scale(" + scale + ") translate(0 57)");
  }
  const left = compact ? 37 : width * 0.10;
  const right = width - (compact ? 58 : width * 0.12);
  const middle = left + (right - left) * (photons[0]?.eveBasis != null ? 0.70 : 0.61);
  position(byId("eve"), (left + middle) / 2, 108);
  layout = {left, middle, right, y: 108, spread: 52};
  byId("scene").setAttribute("viewBox", `0 ${-56 + inset} ${width} ${240 - inset}`);
  byId("scene").style.height = (240 - inset) + "px";
  position(byId("source"), left, 108);
  position(byId("analyzer"), middle, 108);
  byId("incoming").setAttribute("d", "M" + left + " 108H" + middle);
  for (const bit of [0, 1]) {
    const y = 108 + (bit ? 52 : -52);
    position(byId("port" + bit), right, y);
    byId("path" + bit).setAttribute("d", "M" + middle + " 108L" + right + " " + y);
  }
  draw();
}

function draw() {
  const p = photons[current];
  if (!p || !layout) return;
  const {left, middle, right, y, spread} = layout;
  const t = elapsed / duration;
  const projected = t >= hitTime;
  const landed = t >= landTime;
  const intercepted = p.eveBasis !== null && t >= hitTime / 2;
  const basis = projected ? p.detector : intercepted ? p.eveBasis : p.basis;
  const angle = angles[basis][projected ? p.reading : intercepted ? p.eveReading : p.bit];
  const portion = projected ? Math.min(1, (t - hitTime) / (landTime - hitTime)) : t / hitTime;
  const endY = y + (p.reading ? spread : -spread);
  let x = projected ? middle + (right - middle) * portion : left + (middle - left) * portion;
  let py = projected ? y + (endY - y) * portion : y;
  if (reducedMotion.matches) {
    x = projected ? right : left;
    py = projected ? endY : y;
  }
  const dot = byId("photon");
  dot.style.setProperty("--ink", ink(basis));
  dot.setAttribute("visibility", landed || t === 0 ? "hidden" : "visible");
  position(dot, x, py);
  rotate(dot.querySelector("use"), angle);
  const port = byId("port" + p.reading);
  port.classList.toggle("hit", landed);
  byId("path" + p.reading).style.stroke = landed ? ink(p.detector) : "";
  const phase = landed ? "landed" : projected ? "measurement" : intercepted ? "resend" : "flight";
  if (phase === announced) return;
  announced = phase;
  let text = p.eveBasis === null ? "Фотон летит к Бобу." : "Ева перехватывает фотон Алисы.";
  if (phase === "resend") {
    text = "Ева измерила бит " + p.eveReading + " и отправляет новый фотон в базисе " + symbol(p.eveBasis) + ".";
  }
  if (phase === "measurement") {
    text = basis === (p.eveBasis ?? p.basis) ? "Боб измеряет в базисе подготовки." : "Боб измеряет в другом базисе. Результат случаен.";
  }
  if (landed) {
    const reason = p.use === "drop" ? "Базисы Алисы и Боба различаются. Бит отброшен."
      : p.use === "key" ? "Базисы совпали. Кандидат в ключ."
      : mistake(p) ? "Ошибка проверки! Алиса отправила " + p.bit + "." : "Проверочные биты совпали.";
    text = "Боб получил " + p.reading + ". " + reason;
  }
  byId("explanation").textContent = text;
}

function selectPhoton(index) {
  for (const cell of basisColumns[current] || []) cell.classList.remove("chosen");
  basisColumns[current]?.[0].firstChild.setAttribute("tabindex", "-1");
  current = index;
  elapsed = 0;
  announced = "";
  const p = photons[current];
  if (p.eveBasis !== null) {
    byId("eveCaption").textContent = symbol(p.eveBasis) + " · бит " + p.eveReading;
    byId("eve").style.color = ink(p.eveBasis);
    rotate(byId("eveAxes"), p.eveBasis * 45);
  }
  const sent = angles[p.basis][p.bit];
  byId("number").textContent = "Фотон " + (current + 1) + " из " + photons.length;
  byId("sentAngle").textContent = sent + "° · бит " + p.bit;
  byId("source").style.color = ink(p.basis);
  byId("basisName").textContent = p.detector ? "Базис ×" : "Базис +";
  byId("analyzer").style.color = ink(p.detector);
  rotate(byId("emitter"), sent);
  rotate(byId("axes"), p.detector ? 45 : 0);
  for (const bit of [0, 1]) {
    const port = byId("port" + bit);
    rotate(port.querySelector("use"), angles[p.detector][bit]);
    port.style.setProperty("--ink", ink(p.detector));
    port.classList.remove("hit");
    byId("path" + bit).style.stroke = "";
  }
  for (const cell of basisColumns[index]) cell.classList.add("chosen");
  basisColumns[index][0].firstChild.tabIndex = 0;
  draw();
}

function stop() {
  cancelAnimationFrame(frame);
  frame = 0;
  const finished = current === photons.length - 1 && elapsed >= duration;
  byId("play").textContent = finished ? "Повторить" : "Пуск";
}

function tick(time) {
  if (lastTime) elapsed = Math.min(duration, elapsed + Math.min(150, time - lastTime));
  lastTime = time;
  draw();
  if (elapsed === duration) {
    if (single || current === photons.length - 1) { stop(); return; }
    selectPhoton(current + 1);
  }
  frame = requestAnimationFrame(tick);
}

function play(oneOnly) {
  stop();
  if (elapsed >= duration) selectPhoton((current + 1) % photons.length);
  single = oneOnly;
  lastTime = 0;
  byId("play").textContent = "Пауза";
  frame = requestAnimationFrame(tick);
}

function buildBasisTable() {
  const groupSize = narrow.matches ? 6 : 9;
  const groups = document.createDocumentFragment();
  basisColumns = [];
  for (let start = 0; start < photons.length; start += groupSize) {
    const group = document.createElement("tbody");
    const rows = ["Фотон", "Алиса", "Ева", "Боб", "Совпали?", "Отбор"].map(label => {
      const row = group.insertRow();
      const heading = document.createElement("th");
      heading.scope = "row";
      heading.textContent = label;
      row.append(heading);
      return row;
    });
    for (let i = start; i < Math.min(start + groupSize, photons.length); i++) {
      const cells = rows.map(row => row.insertCell());
      const button = document.createElement("button");
      button.textContent = i + 1;
      button.dataset.index = i;
      button.tabIndex = i === current ? 0 : -1;
      button.setAttribute("aria-label", "Измерить фотон " + (i + 1));
      cells[0].append(button);
      const p = photons[i];
      [[p.basis, p.bit], [p.eveBasis, p.eveReading], [p.detector, p.reading]].forEach(([basis, bit], j) => {
        cells[j + 1].textContent = basis === null ? "—" : symbol(basis) + " " + bit;
        if (basis !== null) cells[j + 1].style.color = ink(basis);
      });
      cells[4].textContent = p.basis === p.detector ? "да" : "нет";
      cells[5].textContent = mistake(p) ? "!" : {drop: "—", key: "К", check: "П"}[p.use];
      cells[5].className = mistake(p) ? "mistake" : p.use;
      if (i === current) cells.forEach(cell => cell.classList.add("chosen"));
      basisColumns.push(cells);
    }
    groups.append(group);
  }
  byId("basisTable").replaceChildren(groups);
}

function replayPhoton(index) {
  stop();
  selectPhoton(index);
  play(true);
}

byId("basisTable").onclick = event => {
  const button = event.target.closest("button[data-index]");
  if (button) replayPhoton(Number(button.dataset.index));
};
byId("basisTable").onkeydown = event => {
  if (!event.target.matches("button")) return;
  const index = Number(event.target.dataset.index);
  const destinations = {ArrowLeft: index - 1, ArrowRight: index + 1, Home: 0, End: photons.length - 1};
  if (!(event.key in destinations)) return;
  event.preventDefault();
  const next = Math.max(0, Math.min(photons.length - 1, destinations[event.key]));
  replayPhoton(next);
  basisColumns[next][0].firstChild.focus();
};
narrow.addEventListener("change", buildBasisTable);

function loadPhotons(fullSequence) {
  stop();
  photons = fullSequence;
  byId("lastPhoton").textContent = photons.length;
  byId("photonIndex").max = photons.length;
  byId("photonIndex").value = "";
  byId("searchButton").disabled = false;
  const eve = photons[0].eveBasis !== null;
  duration = eve ? 4200 : 2600;
  byId("eve").setAttribute("visibility", eve ? "visible" : "hidden");
  byId("sceneTitle").textContent = eve ? "Передача через Еву" : "Передача от Алисы к Бобу";
  byId("findError").hidden = !photons.some(mistake);
  current = 0;
  buildBasisTable();
  byId("basisScroll").scrollTop = 0;
  selectPhoton(0);
  resize();
  byId("play").disabled = byId("step").disabled = false;
  if (!reducedMotion.matches) play(false);
}

// The local Python session supplies the key and ciphertext for both views.
let messageBits, sent = 0, bitTimer = 0;
let byteRows = [];
const binaryByte = value => value.toString(2).padStart(8, "0");

function pauseBits() {
  clearInterval(bitTimer);
  bitTimer = 0;
}

function updateByte(index) {
  const start = index * 8;
  const count = Math.max(0, Math.min(8, sent - start));
  const row = byteRows[index];
  for (const [cell, bits] of [[3, messageBits.wire], [4, messageBits.bob]]) {
    row.cells[cell].textContent = bits.slice(start, start + count).padEnd(8, "·");
  }
  row.classList.toggle("current-byte", sent > start && sent <= start + 8);
}

function showBits(count) {
  const total = messageBits.alice.length;
  if (count === total) pauseBits();
  const previous = sent;
  sent = count;
  // During playback most updates touch just one byte.
  const first = Math.floor(Math.max(0, Math.min(previous, sent) - 1) / 8);
  const last = Math.floor(Math.max(0, Math.max(previous, sent) - 1) / 8);
  for (let i = first; i <= last; i++) updateByte(i);
  byId("bitCount").textContent = sent + " из " + total + " бит";
  byId("bitPlay").textContent = bitTimer ? "Пауза" : sent === total ? "Повторить передачу" : "Передавать";
  byId("bitEnd").disabled = sent === total;
  const i = sent - 1;
  byId("aliceBit").textContent = messageBits.alice[i] ?? "—";
  byId("wireBit").textContent = messageBits.wire[i] ?? "—";
  byId("bobBit").textContent = messageBits.bob[i] ?? "—";
  byId("equation").textContent = sent
    ? "Бит № " + sent + " · Алиса: " + messageBits.alice[i] + " ⊕ " + messageBits.key[i] +
      " = " + messageBits.wire[i] + " · Боб: " + messageBits.wire[i] + " ⊕ " +
      messageBits.bobKey[i] + " = " + messageBits.bob[i]
    : "Алиса применяет XOR с битом ключа. Боб повторяет XOR для расшифровки.";
  // Decode only complete UTF-8 characters across the received byte prefix.
  const prefix = messageBits.bytes.subarray(0, Math.floor(sent / 8));
  byId("received").textContent = new TextDecoder("utf-8", {ignoreBOM: true})
    .decode(prefix, {stream: sent < total}) || "…";
}

function playBits() {
  pauseBits();
  const total = messageBits.alice.length;
  if (sent === total) showBits(0);
  bitTimer = setInterval(() => showBits(sent + 1), 180);
  showBits(sent + 1);
}

function loadMessage(message, data, animate) {
  pauseBits();
  const encoder = new TextEncoder();
  const bytes = encoder.encode(data.received);
  messageBits = {
    alice: Array.from(encoder.encode(message), binaryByte).join(""),
    key: data.aliceKey, bobKey: data.bobKey,
    wire: data.ciphertext.split(" ").map(hex => binaryByte(parseInt(hex, 16))).join(""),
    bob: Array.from(bytes, binaryByte).join(""), bytes
  };
  const body = byId("messageTable").tBodies[0];
  body.replaceChildren();
  byteRows = [];
  sent = 0;
  for (let index = 0; index < bytes.length; index++) {
    const row = body.insertRow();
    const start = index * 8;
    for (const value of [index + 1, messageBits.alice.slice(start, start + 8),
      messageBits.key.slice(start, start + 8), "········", "········"]) {
      row.insertCell().textContent = value;
    }
    byteRows.push(row);
  }
  body.closest(".scroll").scrollTop = 0;
  if (animate) playBits(); else showBits(messageBits.alice.length);
}

byId("bitPlay").onclick = () => {
  if (bitTimer) { pauseBits(); showBits(sent); } else playBits();
};
byId("bitStep").onclick = () => {
  pauseBits();
  if (sent === messageBits.alice.length) showBits(0);
  showBits(sent + 1);
};
byId("bitEnd").onclick = () => showBits(messageBits.alice.length);

byId("findError").onclick = () => {
  let index = photons.findIndex((p, i) => i > current && mistake(p));
  if (index < 0) index = photons.findIndex(mistake);
  replayPhoton(index);
  basisColumns[index][0].scrollIntoView({block: "nearest", inline: "nearest"});
};

function showReport(data) {
  const messages = {
    ok: "Проверка пройдена. Ключи совпали.",
    interference_detected: "Возможно вмешательство. Ключ аннулирован.",
    insufficient_data: "Недостаточно данных. Выберите хотя бы один проверочный бит.",
    key_mismatch: "Проверка пройдена. Симулятор сравнил полные ключи и обнаружил расхождение. Передача остановлена."
  };
  const percent = value => value === null ? "—" : value.toLocaleString("ru", {
    style: "percent", maximumFractionDigits: 4
  });
  const decision = byId("decision");
  decision.classList.toggle("warning", data.aborted);
  decision.textContent = (data.eveEnabled ? "С Евой" : "Без Евы") + " · " + messages[data.status];
  const metrics = [["Фотонов", data.photons.length], ["Совпадений", data.matched],
    ["Проверено", data.checked], ["Ошибок", data.errors], ["QBER", percent(data.qber)],
    ["Порог", percent(data.threshold)], ["Ключ, бит", data.keyLength]];
  byId("stats").replaceChildren(...metrics.map(([label, value]) => {
    const group = document.createElement("div");
    const name = document.createElement("dt");
    const number = document.createElement("dd");
    name.textContent = label;
    number.textContent = value;
    group.append(name, number);
    return group;
  }));
  byId("report").hidden = false;
}

function clearTransfer() {
  pauseBits();
  byId("transfer").hidden = true;
  messageBits = null;
  byteRows = [];
  byId("messageTable").tBodies[0].replaceChildren();
  for (const id of ["aliceBit", "wireBit", "bobBit", "equation", "received", "bitCount"]) {
    byId(id).textContent = "";
  }
}

async function transmit(throughForm) {
  const message = byId("message").value;
  const error = byId("error");
  if (!message.trim() || new TextEncoder().encode(message).length > 128) {
    error.textContent = "Введите сообщение длиной до 128 байт в UTF-8.";
    error.hidden = false;
    return;
  }
  error.hidden = true;
  const payload = {message, eveEnabled: byId("eveEnabled").checked,
    threshold: byId("threshold").valueAsNumber / 100, checkBits: byId("checkBits").valueAsNumber};
  for (const input of byId("settings").elements) input.disabled = true;
  clearTransfer();
  try {
    const response = await fetch("/api/session", {method: "POST",
      headers: {"Content-Type": "application/json"}, body: JSON.stringify(payload)});
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Ошибка передачи.");
    loadPhotons(data.photons);
    showReport(data);
    if (!data.aborted) {
      loadMessage(message, data, throughForm && !reducedMotion.matches);
      byId("transfer").hidden = false;
    }
  } catch (err) {
    error.textContent = "Не удалось передать сообщение. " + err.message;
    error.hidden = false;
    if (!throughForm) {
      byId("explanation").textContent = "Не удалось загрузить фотоны.";
    }
  } finally {
    for (const input of byId("settings").elements) input.disabled = false;
  }
}

byId("play").onclick = () => frame ? stop() : play(false);
byId("step").onclick = () => play(true);
byId("settings").onsubmit = e => { e.preventDefault(); transmit(true); };
new ResizeObserver(resize).observe(byId("scene"));
resize();
transmit(false);

for (const link of document.querySelectorAll('a[href="#help"]')) {
  link.addEventListener("click", () => { byId("help").open = true; });
}

for (const preset of document.querySelectorAll(".presets button")) {
  preset.onclick = () => {
    if (byId("send").disabled) return;
    byId(preset.dataset.eve === "on" ? "eveEnabled" : "directMode").checked = true;
    byId("settings").requestSubmit();
  };
}

byId("jump").onchange = event => {
  const section = event.target.value;
  if (!section) return;
  if (section === "help") byId("help").open = true;
  location.hash = section;
  event.target.selectedIndex = 0;
};

byId("search").onsubmit = event => {
  event.preventDefault();
  const index = byId("photonIndex").valueAsNumber - 1;
  replayPhoton(index);
  const scroll = byId("basisScroll");
  const cell = basisColumns[index][0];
  scroll.scrollTop += cell.getBoundingClientRect().top - scroll.getBoundingClientRect().top - 1;
  byId("channel").scrollIntoView({block: "nearest"});
};
