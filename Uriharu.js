// 우리하루 · Scriptable 홈 화면 큰 위젯
// 구독 주소는 처음 실행할 때 입력합니다. 코드에 직접 넣지 마세요.
const HOME = "https://rldusovuun.github.io/uriharu/";
const SOURCE =
  "https://bblowubnfimsioxwnusg.supabase.co/functions/v1/calendar?key=";
const KEY = "uriharu.calendar.v1";
const palette = [
  ["#f8eaf0", "#cf708d"],
  ["#e7eff8", "#6384ad"],
  ["#eeeafa", "#8776c4"],
];
const owners = ["아내", "남편", "함께"];
const stamp = (d) => d.toISOString().slice(0, 10).replace(/-/g, "");
const kst = () => new Date(Date.now() + 32400000);
function parse(text) {
  if (!text.startsWith("BEGIN:VCALENDAR") || !text.includes("END:VCALENDAR"))
    throw Error("구독 내용을 확인해 주세요");
  const result = [];
  for (const block of text
    .replace(/\r?\n[ \t]/g, "")
    .split("BEGIN:VEVENT")
    .slice(1)) {
    const values = {};
    for (const line of block.split("END:VEVENT")[0].split(/\r?\n/)) {
      const pos = line.indexOf(":");
      if (pos > 0)
        values[line.slice(0, pos).split(";")[0]] = line.slice(pos + 1);
    }
    const m = /^(☐ )?\[(아내|남편|함께)\] (.*)$/.exec(values.SUMMARY || "");
    if (!m || !values.DTSTART || !values.DTEND) continue;
    const start = values.DTSTART.slice(0, 8),
      end = values.DTEND.slice(0, 8);
    const time = values.DTSTART.slice(9, 13);
    result.push({
      start,
      end,
      time,
      untilInclusive: !!time && values.DTEND.slice(9, 13) !== "0000",
      owner: owners.indexOf(m[2]),
      title:
        (m[1] ? "□" : "") +
        m[3].replace(/\\([n,;\\])/g, (_, c) => (c === "n" ? " " : c)),
      repeat: (values.RRULE || "").split("=")[1],
      skip: (values.EXDATE || "").split(",").map((s) => s.slice(0, 8)),
    });
  }
  return result.sort((a, b) => a.time.localeCompare(b.time));
}
function occurs(item, d) {
  const k = stamp(d),
    s = item.start;
  if (k < s || item.skip.includes(k)) return false;
  switch (item.repeat) {
    case "DAILY":
      return true;
    case "WEEKLY":
      return (
        (d.getTime() -
          Date.UTC(+s.slice(0, 4), +s.slice(4, 6) - 1, +s.slice(6))) %
          604800000 ===
        0
      );
    case "MONTHLY":
      return k.slice(6) === s.slice(6);
    case "YEARLY":
      return k.slice(4) === s.slice(4);
    default:
      return k < item.end || (item.untilInclusive && k === item.end);
  }
}
async function getHolidays(year) {
  const id = "uriharu.kr.holidays." + year;
  let cached;
  try {
    if (Keychain.contains(id)) cached = JSON.parse(Keychain.get(id));
    if (cached && Date.now() - cached.at < 86400000) return cached.days;
    const request = new Request(
      "https://raw.githubusercontent.com/hyunbinseo/open-data/main/data/holidays/" +
        year +
        ".json",
    );
    request.timeoutInterval = 4;
    const days = await request.loadJSON();
    if (days[year + "-01-01"] && days[year + "-12-25"]) {
      Keychain.set(id, JSON.stringify({ at: Date.now(), days }));
      return days;
    }
  } catch {}
  return cached?.days || {};
}
function draw(items, now, anchor, holidays = {}, filters = [], titles = false) {
  const c = new DrawContext();
  c.size = new Size(1050, 1100);
  c.opaque = true;
  c.respectScreenScale = false;
  const black = "#292522",
    red = "#ca664f",
    gray = "#857e76",
    blue = "#6384ad";
  function rect(x, y, w, h, color) {
    c.setFillColor(new Color(color));
    c.fillRect(new Rect(x, y, w, h));
  }
  function dot(x, y, r, color) {
    c.setFillColor(new Color(color));
    c.fillEllipse(new Rect(x - r, y - r, r * 2, r * 2));
  }
  function rounded(x, y, w, h, r, color) {
    rect(x + r, y, w - 2 * r, h, color);
    if (h > 2 * r) rect(x, y + r, w, h - 2 * r, color);
    for (const dx of [r, w - r])
      for (const dy of [r, h - r]) dot(x + dx, y + dy, r, color);
  }
  function text(value, x, y, w, size, color, bold = false) {
    c.setTextAlignedCenter();
    c.setFont(bold ? Font.boldSystemFont(size) : Font.mediumSystemFont(size));
    c.setTextColor(new Color(color));
    c.drawTextInRect(String(value), new Rect(x, y, w, size * 1.36));
  }
  function short(s, n) {
    const chars = Array.from(s);
    return chars.length > n ? chars.slice(0, n - 1).join("") + "…" : s;
  }
  const year = now.getUTCFullYear(),
    month = now.getUTCMonth(),
    today = now.getUTCDate();
  const start = new Date(Date.UTC(year, month, 1)).getUTCDay();
  const last = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const days = "일월화수목금토";
  const ink = (col, base) => (col === 0 ? red : col === 6 ? blue : base);
  rect(0, 0, 1050, 1100, "#fdfcfa");
  text(year + "년 " + (month + 1) + "월", 29, 43, 398, 58, black, true);
  owners.forEach((name, i) => {
    if (filters.length && !filters.includes(name)) return;
    const x = 489 + i * 174,
      [bg, fg] = palette[i];
    rounded(x, 48, 156, 66, 33, bg);
    dot(x + 32, 81, 10, fg);
    text(name, x + 50, 58, 90, 35, fg, true);
  });
  for (let i = 0; i < 7; i++)
    text(days[i], 35 + i * 140, 148, 140, 33, ink(i, gray), true);
  let agenda = [];
  for (let k = 0; k < 42; k++) {
    const day = k - start + 1,
      col = k % 7,
      x = 35 + col * 140,
      y = 205 + Math.floor(k / 7) * 113;
    const date = new Date(Date.UTC(year, month, day));
    if (day < 1 || day > last) {
      text(
        date.getUTCDate(),
        x,
        y + 9,
        140,
        41,
        col === 0 ? "#eccac1" : col === 6 ? "#cad5e2" : "#bcb9b6",
      );
      continue;
    }
    const current = day === today;
    const shift =
      anchor && (date.getTime() - Date.parse(anchor)) % 259200000 === 0;
    const rows = items.filter((i) => occurs(i, date));
    const holiday = holidays[date.toISOString().slice(0, 10)]?.[0];
    if (shift || current)
      rounded(x + 5, y, 130, 107, 30, shift ? "#dceeff" : "#faede8");
    if (current) {
      dot(x + 70, y + 35, 33, red);
      agenda = rows;
    }
    text(
      day,
      x,
      y + 9,
      140,
      41,
      current ? "#ffffff" : holiday ? red : ink(col, black),
      current || !!holiday,
    );
    if (holiday || (titles && rows.length)) {
      const label = holiday
        ? String(holiday)
            .replace(/1월\s*1일/, "신정")
            .replace("기독탄신일", "성탄절")
            .replace(/^대체공휴일.*/, "대체휴일")
        : rows[0].title;
      const extra = rows.length - (holiday ? 0 : 1);
      text(
        short(label, extra ? 3 : 5) + (extra ? "+" + extra : ""),
        x,
        y + 66,
        140,
        25,
        holiday ? red : palette[rows[0].owner][1],
        true,
      );
    } else {
      const ids = Array.from(new Set(rows.map((i) => i.owner))).sort();
      ids.forEach((id, j) =>
        dot(
          x + 70 + (j - (ids.length - 1) / 2) * 24,
          y + 86,
          8,
          palette[id][1],
        ),
      );
    }
  }
  rect(54, 900, 942, 2, "#eee9e4");
  text(
    month + 1 + "월 " + today + "일 " + days[now.getUTCDay()] + "요일",
    40,
    926,
    334,
    40,
    black,
    true,
  );
  rounded(386, 925, 112, 55, 27, "#faede8");
  text("오늘", 386, 932, 112, 32, red, true);
  if (agenda.length > 2)
    text("+" + (agenda.length - 2), 850, 934, 130, 32, gray, true);
  if (!agenda.length) text("오늘 일정이 없어요", 40, 999, 350, 34, gray);
  agenda.slice(0, 2).forEach((row, i) => {
    const x = 64 + i * 472;
    rect(x, 998, 10, 48, palette[row.owner][1]);
    text(short(row.title, 11), x + 18, 999, 412, 35, black, true);
  });
  return c.getImage();
}
async function configure() {
  if (Keychain.contains(KEY)) {
    const a = new Alert();
    a.title = "우리하루";
    a.addAction("달력 미리보기");
    a.addAction("구독 주소 변경");
    a.addDestructiveAction("이 기기에서 연결 해제");
    a.addCancelAction("취소");
    const choice = await a.presentAlert();
    if (choice === 0) return Keychain.get(KEY);
    if (choice === 2) Keychain.remove(KEY);
    if (choice !== 1) return null;
  }
  const a = new Alert();
  a.title = "우리하루 연결";
  a.message = "우리하루 → 공유하기에서 복사한 내 구독 주소를 붙여 넣으세요.";
  a.addSecureTextField("내 구독 주소");
  a.addAction("연결");
  a.addCancelAction("취소");
  if ((await a.presentAlert()) !== 0) return null;
  return a.textFieldValue(0).trim();
}
async function main() {
  const widget = new ListWidget();
  widget.url = HOME;
  widget.setPadding(0, 0, 0, 0);
  widget.refreshAfterDate = new Date(Date.now() + 15 * 60000);
  try {
    const url = config.runsInWidget
      ? Keychain.contains(KEY)
        ? Keychain.get(KEY)
        : ""
      : await configure();
    if (url === null) return;
    if (
      !url ||
      !url.startsWith(SOURCE) ||
      !/^[a-f0-9]{64}$/.test(url.slice(SOURCE.length))
    )
      throw Error("Scriptable에서 우리하루 구독 주소를 설정하세요.");
    const req = new Request(url);
    req.timeoutInterval = 12;
    const response = await req.loadString();
    if (req.response.statusCode === 404)
      throw Error("구독 주소를 다시 연결해 주세요.");
    if (req.response.statusCode !== 200) throw Error("연결을 확인해 주세요.");
    const items = parse(response);
    if (!config.runsInWidget) Keychain.set(KEY, url);
    const params = String(args.widgetParameter || "")
      .split(",")
      .map((s) => s.trim());
    const filters = params.filter((s) => owners.includes(s));
    const anchor = params.find((s) => /^\d{4}-\d\d-\d\d$/.test(s));
    const now = kst();
    widget.backgroundImage = draw(
      items.filter((i) => !filters.length || filters.includes(owners[i.owner])),
      now,
      !filters.length || filters.includes("남편") ? anchor : null,
      await getHolidays(now.getUTCFullYear()),
      filters,
      params.includes("제목"),
    );
  } catch (e) {
    widget.backgroundColor = new Color("#fffaf4");
    widget.setPadding(18, 18, 18, 18);
    const line = widget.addText("우리하루");
    line.font = Font.boldSystemFont(18);
    line.textColor = new Color("#c85142");
    widget.addSpacer(10);
    const message = String(e.message || "");
    const label = widget.addText(
      /^(Scriptable에서|구독 주소를 다시|연결을 확인)/.test(message)
        ? message
        : "네트워크와 구독 주소를 확인해 주세요.",
    );
    label.textColor = new Color("#493f3a");
  }
  if (config.runsInWidget) Script.setWidget(widget);
  else await widget.presentLarge();
}
await main();
Script.complete();
