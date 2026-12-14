// 우리하루 · Scriptable 홈 화면 큰 위젯
// 구독 주소는 처음 실행할 때 입력합니다. 코드에 직접 넣지 마세요.
const HOME = "https://rldusovuun.github.io/uriharu/";
const SOURCE =
  "https://bblowubnfimsioxwnusg.supabase.co/functions/v1/calendar?key=";
const KEY = "uriharu.calendar.v1";
const palette = [
  ["#ffe1e7", "#96354f"],
  ["#dfeffc", "#305c88"],
  ["#ece5ff", "#624397"],
];
const owners = ["아내", "남편", "함께"];
const fmt = (n) => String(n).padStart(2, "0");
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
function draw(items, now, anchor, holidays = {}) {
  const c = new DrawContext();
  c.size = new Size(1050, 1100);
  c.opaque = true;
  c.respectScreenScale = false;
  const fill = (x, y, w, h, color) => {
    c.setFillColor(new Color(color));
    c.fillRect(new Rect(x, y, w, h));
  };
  const text = (str, x, y, w, size, color, bold = false) => {
    c.setTextAlignedCenter();
    c.setFont(bold ? Font.boldSystemFont(size) : Font.mediumSystemFont(size));
    c.setTextColor(new Color(color));
    c.drawTextInRect(str, new Rect(x, y, w, size * 1.36));
  };
  fill(0, 0, 1050, 1100, "#fffaf4");
  const year = now.getUTCFullYear(),
    month = now.getUTCMonth();
  const start = new Date(Date.UTC(year, month, 1)).getUTCDay();
  const last = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const h = Math.floor(912 / Math.max(5, Math.ceil((start + last) / 7))),
    w = 144;
  text(year + "년 " + (month + 1) + "월", 36, 33, 300, 45, "#483933", true);
  text("우리하루", 400, 40, 250, 34, "#c85142", true);
  text(
    fmt(now.getUTCHours()) + ":" + fmt(now.getUTCMinutes()) + " 갱신",
    735,
    43,
    245,
    28,
    "#806f65",
  );
  const ink = (j) => (j === 0 ? "#c75346" : j === 6 ? "#426e9e" : "#504640");
  for (let j = 0; j < 7; j++)
    text("일월화수목금토"[j], 21 + j * w, 107, w, 29, ink(j), true);
  fill(20, 154, w * 7 + 2, h * Math.ceil((start + last) / 7) + 2, "#ebe2db");
  for (let k = 0; k < Math.ceil((start + last) / 7) * 7; k++) {
    const day = k - start + 1,
      col = k % 7,
      x = 22 + col * w,
      y = 156 + Math.floor(k / 7) * h;
    const current = day === now.getUTCDate();
    const shift =
      day >= 1 &&
      day <= last &&
      anchor &&
      (Date.UTC(year, month, day) - Date.parse(anchor)) % 259200000 === 0;
    fill(
      x,
      y,
      w - 2,
      h - 2,
      shift ? "#d9ecff" : current ? "#ffebd9" : "#fffefa",
    );
    if (day < 1 || day > last) continue;
    const date = new Date(Date.UTC(year, month, day));
    const rows = items.filter((i) => occurs(i, date));
    const holiday = holidays[date.toISOString().slice(0, 10)]?.[0];
    if (holiday)
      rows.unshift({
        owner: 3,
        title: String(holiday)
          .replace(/1월\s*1일/, "신정")
          .replace("기독탄신일", "성탄절"),
      });
    if (current) {
      c.setFillColor(new Color("#da6350"));
      c.fillEllipse(new Rect(x + 5, y + 3, 44, 44));
    }
    text(
      String(day),
      x + 3,
      y + 6,
      48,
      28,
      current ? "#ffffff" : holiday ? "#bf382e" : ink(col),
      true,
    );
    const limit = h >= 180 ? 3 : 2;
    if (rows.length > limit)
      text("+" + (rows.length - limit), x + 77, y + 7, 58, 24, "#776a64");
    rows.slice(0, limit).forEach((item, i) => {
      const [bg, fg] =
          item.owner === 3 ? ["#ffeae6", "#bf382e"] : palette[item.owner],
        top = y + 50 + i * 42;
      fill(x + 3, top, w - 8, 38, bg);
      const chars = Array.from(item.title),
        label =
          chars.length > 5 ? chars.slice(0, 4).join("") + "…" : item.title;
      text(label, x + 4, top + 2, w - 10, 25, fg, true);
    });
  }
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
