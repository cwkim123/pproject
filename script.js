const VERSION = 6;
const seed = [
  { title: "공무원 진로 특강", category: "진로", target: "전체", deadline: "12.10", open: true, capacity: 3 },
  { title: "공기업 취업 멘토링", category: "진로", target: "3~4학년", deadline: "12.11", open: true, capacity: 2 },
  { title: "행정학 전공탐색 워크숍", category: "전공탐색", target: "1학년", deadline: "12.12", open: true, capacity: 4 },
  { title: "정책제안 공모전 설명회", category: "공모전", target: "전체", deadline: "12.14", open: false, capacity: 5 },
  { title: "PSAT 자료해석 특강", category: "학습지원", target: "전체", deadline: "12.15", open: true, capacity: 2 },
  { title: "행정학 독서토론회", category: "전공탐색", target: "전체", deadline: "12.16", open: false, capacity: 3 },
];
const categories = ["진로", "전공탐색", "공모전", "학습지원", "기타"];
const students = ["학생 A", "학생 B", "학생 C", "학생 D"];
const statuses = ["신청대기", "승인", "반려", "취소"];

let role = "student",
  selectedStudent = students[0],
  query = "",
  category = "전체",
  onlyOpen = false,
  editing = null,
  storageOK = false,
  busy = false,
  apiOpen = true,
  msg = "";
let data = fresh();
const apiLog = [];

const cfg = globalThis.PA_LAB_CONFIG || {};
const supabaseUrl = String(cfg.supabaseUrl || "").trim().replace(/\/$/, "");
const supabaseAnonKey = String(cfg.supabaseAnonKey || "").trim();
const hasApi = !!(supabaseUrl && supabaseAnonKey);

function fresh() {
  return {
    programs: seed.map((p, i) => ({ ...p, id: "program-" + (i + 1), manual: 0 })),
    applications: [],
  };
}
function uid() {
  return globalThis.crypto?.randomUUID?.() || Date.now().toString(36) + Math.random().toString(36).slice(2);
}
function esc(x) {
  return String(x ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
function approved(p) {
  return VERSION >= 5 ? data.applications.filter((a) => a.program === p.id && a.status === "승인").length : VERSION === 4 ? p.manual : 0;
}
function remain(p) {
  return Math.max(0, p.capacity - approved(p));
}
function isOpen(p) {
  return p.open && (VERSION < 4 || remain(p) > 0);
}
function status(p) {
  return !p.open ? "마감" : VERSION >= 4 && remain(p) === 0 ? "정원 마감" : "신청 가능";
}
function program(id) {
  return data.programs.find((p) => p.id === id);
}
function options(vals, current) {
  return vals.map((v) => `<option ${v === current ? "selected" : ""}>${esc(v)}</option>`).join("");
}
function storageLabel() {
  if (hasApi && storageOK) return "Supabase REST 연동 (GET/POST/PATCH/DELETE)";
  if (hasApi && !storageOK) return "Supabase 연결 실패 · 메모리만";
  return "설정 없음 · 메모리만";
}
function clip(x) {
  if (x === undefined) return "";
  const s = typeof x === "string" ? x : JSON.stringify(x, null, 2);
  return s.length > 420 ? s.slice(0, 420) + "…" : s;
}
function mapProgram(p) {
  return {
    id: p.id,
    title: p.title,
    category: p.category,
    target: p.target,
    deadline: p.deadline,
    open: !!p.open,
    capacity: Number(p.capacity),
    manual: Number(p.manual) || 0,
  };
}
function mapApp(a) {
  return {
    id: a.id,
    student: a.student,
    program: a.program_id,
    status: a.status,
    reason: a.reason || "",
  };
}
function programRow(p) {
  return {
    id: p.id,
    title: p.title,
    category: p.category,
    target: p.target,
    deadline: p.deadline,
    open: !!p.open,
    capacity: p.capacity,
    manual: p.manual || 0,
  };
}

async function rest(method, path, body) {
  if (!hasApi) throw new Error("Supabase URL/Anon Key가 없습니다.");
  const url = supabaseUrl + "/rest/v1/" + path;
  const headers = {
    apikey: supabaseAnonKey,
    Authorization: "Bearer " + supabaseAnonKey,
    Accept: "application/json",
  };
  if (method !== "GET") headers.Prefer = "return=representation";
  let payload;
  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
    payload = JSON.stringify(body);
  }
  const res = await fetch(url, { method, headers, body: payload });
  const text = await res.text();
  let parsed = null;
  try {
    parsed = text ? JSON.parse(text) : null;
  } catch {
    parsed = text;
  }
  apiLog.unshift({
    method,
    path: "/rest/v1/" + path,
    status: res.status,
    request: body,
    response: parsed,
  });
  if (apiLog.length > 6) apiLog.pop();
  if (!res.ok) {
    const err = parsed && typeof parsed === "object" ? parsed.message || parsed.error : text;
    throw new Error(err || res.statusText || "요청 실패");
  }
  return parsed;
}

function tell(t) {
  msg = t;
  draw();
}

async function load() {
  if (!hasApi) {
    data = fresh();
    storageOK = false;
    msg = "Supabase URL/Anon Key가 없습니다. 현재 실행 중에만 변경이 유지됩니다.";
    return;
  }
  try {
    const programs = await rest("GET", "programs?select=*&order=created_at.asc");
    const applications = await rest("GET", "applications?select=*&order=created_at.asc");
    if (!Array.isArray(programs) || !programs.length) {
      for (const p of fresh().programs) await rest("POST", "programs", programRow(p));
      msg = "초기 프로그램을 POST /programs 로 등록했습니다.";
      const again = await rest("GET", "programs?select=*&order=created_at.asc");
      const apps = await rest("GET", "applications?select=*&order=created_at.asc");
      data = { programs: (again || []).map(mapProgram), applications: (apps || []).map(mapApp) };
      storageOK = true;
      return;
    }
    data = {
      programs: programs.map(mapProgram),
      applications: (applications || []).map(mapApp),
    };
    storageOK = true;
    if (!msg || /불러오는 중/.test(msg)) msg = "GET /programs, GET /applications 완료. 아래 패널에서 응답을 확인하세요.";
  } catch (e) {
    data = fresh();
    storageOK = false;
    msg = "불러오기 실패: " + (e.message || e) + " · 현재 실행 중에만 변경이 유지됩니다.";
  }
}

async function refresh(okMsg) {
  const keep = msg;
  await load();
  if (storageOK) msg = okMsg;
  else if (!msg) msg = keep;
}

function apiPanel() {
  const rows = apiLog.length
    ? apiLog
        .map((e) => {
          const req = e.request === undefined ? "" : `<pre>요청\n${esc(clip(e.request))}</pre>`;
          return `<article class="api-call"><div class="api-meta"><b>${esc(e.method)}</b> <code>${esc(e.path)}</code> <span class="api-status">${e.status}</span></div>${req}<pre>응답 · apikey 설정됨\n${esc(clip(e.response))}</pre></article>`;
        })
        .join("")
    : '<p class="notice">아직 호출이 없습니다. 화면을 쓰거나 신청하면 GET/POST가 여기에 보입니다.</p>';
  return `<details class="api-panel" ${apiOpen ? "open" : ""}><summary>최근 API 호출 (Supabase REST)</summary><p class="notice">브라우저 개발자 도구 Network 탭과 같은 요청입니다. 신청 → POST /rest/v1/applications , 승인·반려·취소 → PATCH. 키 값은 표시하지 않습니다.</p>${rows}</details>`;
}

function stat(label, value) {
  return `<div class="stat">${esc(label)}<strong>${value}</strong></div>`;
}
function card(p) {
  const already = data.applications.some((a) => a.student === selectedStudent && a.program === p.id);
  return `<article class="card"><h3>${esc(p.title)}</h3><p>${esc(p.category)} · ${esc(p.target)} · 마감 ${esc(p.deadline)}</p><span class="tag ${isOpen(p) ? "" : "closed"}">${status(p)}</span>${VERSION >= 3 ? `<p>모집정원 ${p.capacity}명${VERSION >= 4 ? " · 확정 " + approved(p) + "명 · 잔여 " + remain(p) + "명" : ""}</p>` : ""}${VERSION >= 5 ? `<button data-act="apply" data-id="${esc(p.id)}" ${!isOpen(p) || already || busy ? "disabled" : ""}>${already ? "신청 기록 있음" : "참여 신청"}</button>` : ""}</article>`;
}
function studentHTML() {
  const shown = data.programs.filter(
    (p) =>
      p.title.toLowerCase().includes(query.trim().toLowerCase()) &&
      (category === "전체" || p.category === category) &&
      (!onlyOpen || isOpen(p)),
  );
  const my = data.applications.filter((a) => a.student === selectedStudent);
  return `<div class="stats">${stat("전체 프로그램", data.programs.length)}${stat("신청 가능", data.programs.filter(isOpen).length)}${stat("검색 결과", shown.length)}</div>${VERSION >= 5 ? `<section><label>가상 학생 선택<select id="student">${options(students, selectedStudent)}</select></label><p class="notice">학년별 참여 대상은 이번 실습에서 안내용입니다.</p></section>` : ""}<section><h2>프로그램 검색</h2><div class="row"><input id="search" aria-label="프로그램명 검색" placeholder="프로그램명 검색" value="${esc(query)}"><select id="category" aria-label="분야">${options(["전체", ...categories], category)}</select><label><input id="openOnly" type="checkbox" ${onlyOpen ? "checked" : ""}> 신청 가능한 프로그램만</label><button data-act="clear" class="secondary">초기화</button></div></section><div class="grid" id="cards">${shown.length ? shown.map(card).join("") : "<p>검색 결과가 없습니다.</p>"}</div>${VERSION >= 5 ? `<section><h2>나의 신청 내역</h2>${my.length ? my.map((a) => `<p>${esc(program(a.program)?.title)} · <b>${a.status}</b>${a.reason ? " · " + esc(a.reason) : ""} ${a.status === "신청대기" ? `<button class="secondary" data-act="cancel" data-id="${esc(a.id)}" ${busy ? "disabled" : ""}>신청 취소</button>` : ""}</p>`).join("") : "<p>아직 신청 기록이 없습니다.</p>"}</section>` : ""}`;
}
function adminHTML() {
  const p = editing ? program(editing) : null;
  return `<section><h2>${p ? "프로그램 수정" : "프로그램 등록"}</h2><form id="programForm" novalidate><label>프로그램명<input name="title" value="${esc(p?.title || "")}"></label><label>분야<select name="category">${options(categories, p?.category || "진로")}</select></label><label>대상<input name="target" value="${esc(p?.target || "전체")}"></label><label>신청 마감일<input name="deadline" placeholder="12.20" value="${esc(p?.deadline || "")}"></label><label>모집정원<input name="capacity" type="number" min="1" step="1" value="${p?.capacity || 2}"></label><label>모집상태<select name="open">${options(["신청 가능", "마감"], p && !p.open ? "마감" : "신청 가능")}</select></label><button type="submit" ${busy ? "disabled" : ""}>${p ? "수정 저장" : "등록"}</button>${p ? '<button type="button" data-act="stopEdit" class="secondary">수정 취소</button>' : ""}</form></section><section><h2>프로그램 관리</h2><div class="scroll"><table><thead><tr><th>프로그램</th><th>상태</th><th>정원</th>${VERSION >= 4 ? "<th>확정 / 잔여</th>" : ""}<th>관리</th></tr></thead><tbody>${data.programs
    .map(
      (row) =>
        `<tr><td>${esc(row.title)}</td><td>${status(row)}</td><td>${row.capacity}</td>${VERSION >= 4 ? `<td>${approved(row)} / ${remain(row)}${VERSION === 4 ? `<form class="manualForm" data-id="${esc(row.id)}"><input aria-label="가상 확정인원" name="manual" type="number" step="1" value="${row.manual}" style="width:95px"><button>변경</button></form>` : ""}</td>` : ""}<td><button data-act="edit" data-id="${esc(row.id)}" class="secondary">수정</button> <button data-act="delete" data-id="${esc(row.id)}" class="secondary" ${busy ? "disabled" : ""}>삭제</button></td></tr>`,
    )
    .join("")}</tbody></table></div></section>${VERSION >= 5 ? `<section><h2>신청 내역 검토</h2>${data.applications.length ? data.applications.map((a) => `<div class="row"><b>${esc(a.student)} · ${esc(program(a.program)?.title)}</b> <span>${a.status}</span>${a.reason ? "<span>사유: " + esc(a.reason) + "</span>" : ""}${a.status === "신청대기" ? `<button data-act="approve" data-id="${esc(a.id)}" ${busy ? "disabled" : ""}>승인</button><button data-act="reject" data-id="${esc(a.id)}" class="secondary" ${busy ? "disabled" : ""}>반려</button>` : ""}</div>`).join("") : "<p>신청 내역이 없습니다.</p>"}</section>` : ""}${VERSION >= 6 ? dashboard() : ""}`;
}
function dashboard() {
  const n = data.applications.length;
  return `<section><h2>운영현황 대시보드</h2><div class="stats">${stat("전체 프로그램", data.programs.length)}${stat("전체 신청", n)}${statuses.map((s) => stat(s, data.applications.filter((a) => a.status === s).length)).join("")}</div><h3>프로그램별 전체 신청건수</h3>${data.programs
    .map((p) => {
      const k = data.applications.filter((a) => a.program === p.id).length;
      return `<p>${esc(p.title)} · ${k}건</p><div class="bar" style="width:${n ? (k / n) * 100 : 0}%"></div><small>정원 ${p.capacity} / 승인 ${approved(p)} / 잔여 ${remain(p)}</small>`;
    })
    .join("")}<p class="notice">전체 신청은 취소·반려를 포함한 모든 기록이며, 확정인원은 승인만 집계합니다.</p></section>`;
}
function draw() {
  document.querySelector("main").innerHTML = `${VERSION >= 3 ? `<nav><button data-act="studentRole" ${role === "student" ? "" : 'class="secondary"'}>학생 화면</button><button data-act="adminRole" ${role === "admin" ? "" : 'class="secondary"'}>관리자 화면</button><button data-act="reset" class="secondary" ${busy ? "disabled" : ""}>실습 데이터 초기화</button></nav><p class="notice">교육용 가상 역할 전환 · 실제 인증 아님 · ${storageLabel()}</p>` : ""}<div class="msg" role="status">${esc(msg || "교육용 가상 데이터로 실습하세요.")}</div>${apiPanel()}${role === "admin" && VERSION >= 3 ? adminHTML() : studentHTML()}`;
}

async function withBusy(fn) {
  if (busy) return;
  busy = true;
  draw();
  try {
    await fn();
  } finally {
    busy = false;
    draw();
  }
}

async function handle(e) {
  const a = e.target.closest("button[data-act]");
  if (!a) return;
  const id = a.dataset.id,
    p = program(id),
    app = data.applications.find((x) => x.id === id);
  switch (a.dataset.act) {
    case "studentRole":
      role = "student";
      draw();
      break;
    case "adminRole":
      role = "admin";
      draw();
      break;
    case "clear":
      query = "";
      category = "전체";
      onlyOpen = false;
      draw();
      break;
    case "reset":
      if (!confirm("실습 데이터 전체를 초기값으로 되돌릴까요?")) break;
      await withBusy(async () => {
        editing = null;
        query = "";
        category = "전체";
        onlyOpen = false;
        if (hasApi) {
          await rest("DELETE", "applications?id=not.is.null");
          await rest("DELETE", "programs?id=not.is.null");
          for (const row of fresh().programs) await rest("POST", "programs", programRow(row));
          await refresh("실습 데이터 초기화 완료. DELETE 후 POST로 시드했습니다.");
        } else {
          data = fresh();
          msg = "실습 데이터 초기화 완료.";
        }
      });
      break;
    case "edit":
      editing = id;
      draw();
      break;
    case "stopEdit":
      editing = null;
      draw();
      break;
    case "delete":
      if (!p) break;
      if (data.applications.some((x) => x.program === id)) {
        tell("신청 기록이 있어 삭제할 수 없습니다. 모집 마감으로 변경하세요.");
        break;
      }
      if (!confirm("이 프로그램을 삭제할까요?")) break;
      await withBusy(async () => {
        if (hasApi) {
          await rest("DELETE", "programs?id=eq." + encodeURIComponent(id));
          if (editing === id) editing = null;
          await refresh("삭제 완료 (DELETE /programs)");
        } else {
          data.programs = data.programs.filter((x) => x.id !== id);
          if (editing === id) editing = null;
          msg = "삭제 완료";
        }
      });
      break;
    case "apply":
      if (!p || !isOpen(p)) return tell("신청할 수 없는 프로그램입니다.");
      if (data.applications.some((x) => x.student === selectedStudent && x.program === id)) return tell("중복 신청할 수 없습니다.");
      await withBusy(async () => {
        const row = { id: uid(), student: selectedStudent, program_id: id, status: "신청대기", reason: "" };
        if (hasApi) {
          await rest("POST", "applications", row);
          await refresh("참여 신청이 등록되었습니다. (POST /applications)");
        } else {
          data.applications.push({ ...row, program: id });
          msg = "참여 신청이 등록되었습니다.";
        }
      });
      break;
    case "cancel":
      if (app && app.student === selectedStudent && app.status === "신청대기") {
        await withBusy(async () => {
          if (hasApi) {
            await rest("PATCH", "applications?id=eq." + encodeURIComponent(app.id), { status: "취소" });
            await refresh("신청 취소 완료 (PATCH /applications)");
          } else {
            app.status = "취소";
            msg = "신청 취소 완료";
          }
        });
      }
      break;
    case "approve":
      if (!app || app.status !== "신청대기") break;
      {
        const target = program(app.program);
        if (!target || !isOpen(target)) return tell("모집 마감 또는 정원 초과로 승인할 수 없습니다.");
        await withBusy(async () => {
          if (hasApi) {
            await rest("PATCH", "applications?id=eq." + encodeURIComponent(app.id), { status: "승인" });
            await refresh("승인 완료 (PATCH /applications)");
          } else {
            app.status = "승인";
            msg = "승인 완료";
          }
        });
      }
      break;
    case "reject":
      if (!app || app.status !== "신청대기") break;
      {
        const reason = prompt("반려 사유를 입력하세요.");
        if (reason === null) break;
        if (!reason.trim()) return tell("반려 사유가 필요합니다.");
        await withBusy(async () => {
          if (hasApi) {
            await rest("PATCH", "applications?id=eq." + encodeURIComponent(app.id), { status: "반려", reason: reason.trim() });
            await refresh("반려 완료 (PATCH /applications)");
          } else {
            app.status = "반려";
            app.reason = reason.trim();
            msg = "반려 완료";
          }
        });
      }
      break;
  }
}

document.addEventListener("click", (e) => {
  handle(e);
});
document.addEventListener(
  "toggle",
  (e) => {
    if (e.target.classList && e.target.classList.contains("api-panel")) apiOpen = e.target.open;
  },
  true,
);
document.addEventListener("input", (e) => {
  if (e.target.id === "search") {
    query = e.target.value;
    const pos = e.target.selectionStart;
    draw();
    const s = document.querySelector("#search");
    s.focus();
    s.setSelectionRange(pos, pos);
  }
});
document.addEventListener("change", (e) => {
  if (e.target.id === "category") {
    category = e.target.value;
    draw();
  }
  if (e.target.id === "openOnly") {
    onlyOpen = e.target.checked;
    draw();
  }
  if (e.target.id === "student") {
    selectedStudent = e.target.value;
    draw();
  }
});
document.addEventListener("submit", (e) => {
  if (e.target.id === "programForm") {
    e.preventDefault();
    const f = new FormData(e.target),
      title = String(f.get("title")).trim(),
      capacity = Number(f.get("capacity")),
      old = editing ? program(editing) : null;
    if (!title || !String(f.get("deadline")).trim() || !Number.isInteger(capacity) || capacity < 1)
      return tell("프로그램명·마감일 및 양의 정수 정원이 필요합니다.");
    if (old && capacity < approved(old)) return tell("확정인원보다 작은 정원으로 변경할 수 없습니다.");
    const obj = {
      id: old?.id || uid(),
      title,
      category: f.get("category"),
      target: String(f.get("target")).trim(),
      deadline: String(f.get("deadline")).trim(),
      capacity,
      open: f.get("open") === "신청 가능",
      manual: old?.manual || 0,
    };
    withBusy(async () => {
      if (hasApi) {
        if (old) await rest("PATCH", "programs?id=eq." + encodeURIComponent(old.id), programRow(obj));
        else await rest("POST", "programs", programRow(obj));
        editing = null;
        await refresh(old ? "수정 저장 완료 (PATCH /programs)" : "등록 완료 (POST /programs)");
      } else {
        if (old) data.programs = data.programs.map((row) => (row.id === old.id ? obj : row));
        else data.programs.push(obj);
        editing = null;
        msg = "저장 완료";
      }
    });
  } else if (e.target.classList.contains("manualForm")) {
    e.preventDefault();
    const p = program(e.target.dataset.id),
      raw = new FormData(e.target).get("manual"),
      n = Number(raw);
    if (!p || String(raw).trim() === "" || !Number.isInteger(n) || n < 0 || n > p.capacity)
      return tell("확정인원은 0 이상, 정원 이하의 정수여야 합니다.");
    withBusy(async () => {
      if (hasApi) {
        await rest("PATCH", "programs?id=eq." + encodeURIComponent(p.id), { manual: n });
        await refresh("확정인원 변경 완료 (PATCH /programs)");
      } else {
        p.manual = n;
        msg = "확정인원 변경 완료";
      }
    });
  }
});

(async function boot() {
  msg = hasApi ? "Supabase REST에서 불러오는 중… (GET /programs, GET /applications)" : "교육용 가상 데이터로 실습하세요.";
  draw();
  await load();
  if (!msg) msg = "교육용 가상 데이터로 실습하세요.";
  draw();
})();
