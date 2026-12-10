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
  msg = "";
let data = fresh();
const JOBS_API = "https://www.arbeitnow.com/api/job-board-api";
let jobs = [];
let jobsNote = "키 없이 GET 할 수 있는 공개 채용 API입니다.";
let jobsLoaded = false;

const cfg = globalThis.PA_LAB_CONFIG || {};
const supabaseUrl = String(cfg.supabaseUrl || "").trim();
const supabaseAnonKey = String(cfg.supabaseAnonKey || "").trim();
const client =
  supabaseUrl && supabaseAnonKey && globalThis.supabase?.createClient
    ? globalThis.supabase.createClient(supabaseUrl, supabaseAnonKey)
    : null;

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
  if (client && storageOK) return "Supabase 공유 저장 (programs / applications)";
  if (client && !storageOK) return "Supabase 연결 실패 · 메모리만";
  return "설정 없음 · 메모리만";
}
function tell(t) {
  msg = t;
  draw();
}
async function commit(t) {
  msg = t;
  draw();
  await save();
  draw();
}

async function load() {
  if (!client) {
    data = fresh();
    storageOK = false;
    msg = "Supabase URL/Anon Key가 없습니다. 현재 실행 중에만 변경이 유지됩니다.";
    return;
  }
  try {
    const { data: programs, error: e1 } = await client.from("programs").select("*").order("created_at", { ascending: true });
    if (e1) throw e1;
    const { data: applications, error: e2 } = await client.from("applications").select("*").order("created_at", { ascending: true });
    if (e2) throw e2;
    if (!programs?.length) {
      data = fresh();
      storageOK = true;
      await save();
      msg = "초기 프로그램을 Supabase에 등록했습니다.";
      return;
    }
    data = {
      programs: programs.map((p) => ({
        id: p.id,
        title: p.title,
        category: p.category,
        target: p.target,
        deadline: p.deadline,
        open: !!p.open,
        capacity: Number(p.capacity),
        manual: Number(p.manual) || 0,
      })),
      applications: (applications || []).map((a) => ({
        id: a.id,
        student: a.student,
        program: a.program_id,
        status: a.status,
        reason: a.reason || "",
      })),
    };
    storageOK = true;
  } catch (e) {
    data = fresh();
    storageOK = false;
    msg = "불러오기 실패: " + (e.message || e) + " · 현재 실행 중에만 변경이 유지됩니다.";
  }
}

async function save() {
  if (!client) {
    storageOK = false;
    return;
  }
  try {
    const progRows = data.programs.map((p) => ({
      id: p.id,
      title: p.title,
      category: p.category,
      target: p.target,
      deadline: p.deadline,
      open: !!p.open,
      capacity: p.capacity,
      manual: p.manual || 0,
    }));
    const appRows = data.applications.map((a) => ({
      id: a.id,
      student: a.student,
      program_id: a.program,
      status: a.status,
      reason: a.reason || "",
    }));

    const { data: existingP, error: ep } = await client.from("programs").select("id");
    if (ep) throw ep;
    const { data: existingA, error: ea } = await client.from("applications").select("id");
    if (ea) throw ea;

    const keepP = new Set(progRows.map((p) => p.id));
    const keepA = new Set(appRows.map((a) => a.id));
    const delA = (existingA || []).map((x) => x.id).filter((id) => !keepA.has(id));
    const delP = (existingP || []).map((x) => x.id).filter((id) => !keepP.has(id));

    if (delA.length) {
      const { error } = await client.from("applications").delete().in("id", delA);
      if (error) throw error;
    }
    if (delP.length) {
      const { error } = await client.from("programs").delete().in("id", delP);
      if (error) throw error;
    }
    if (progRows.length) {
      const { error } = await client.from("programs").upsert(progRows);
      if (error) throw error;
    }
    if (appRows.length) {
      const { error } = await client.from("applications").upsert(appRows);
      if (error) throw error;
    }
    storageOK = true;
  } catch (e) {
    storageOK = false;
    msg = "저장 실패: " + (e.message || e);
  }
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
function jobsHTML() {
  const cards = jobs.length
    ? jobs
        .map((j) => {
          const href = String(j.link || "").startsWith("https://") ? j.link : "";
          return `<article class="card"><h3>${esc(j.title)}</h3><p>${esc(j.org)}${j.region ? " · " + esc(j.region) : ""}</p><span class="tag">${esc(j.when || "공개 API")}</span>${href ? `<p><a href="${esc(href)}" target="_blank" rel="noopener noreferrer">원문 보기</a></p>` : ""}</article>`;
        })
        .join("")
    : `<p>${esc(jobsNote)}</p>`;
  return `<section><h2>공개 채용정보 API</h2><p class="notice">${esc(jobsNote)}</p><div class="row"><button data-act="reloadJobs" class="secondary" ${busy ? "disabled" : ""}>다시 불러오기</button></div><div class="grid">${cards}</div></section>`;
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
  const body = role === "jobs" ? jobsHTML() : role === "admin" && VERSION >= 3 ? adminHTML() : studentHTML();
  document.querySelector("main").innerHTML = `${VERSION >= 3 ? `<nav><button data-act="studentRole" ${role === "student" ? "" : 'class="secondary"'}>학생 화면</button><button data-act="adminRole" ${role === "admin" ? "" : 'class="secondary"'}>관리자 화면</button><button data-act="jobsRole" ${role === "jobs" ? "" : 'class="secondary"'}>취업정보</button><button data-act="reset" class="secondary" ${busy ? "disabled" : ""}>실습 데이터 초기화</button></nav><p class="notice">교육용 가상 역할 전환 · 실제 인증 아님 · ${storageLabel()}</p>` : ""}<div class="msg" role="status">${esc(msg || "교육용 가상 데이터로 실습하세요.")}</div>${body}`;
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
    case "jobsRole":
      role = "jobs";
      draw();
      if (!jobsLoaded) loadJobs().then(() => draw());
      break;
    case "reloadJobs":
      jobsLoaded = false;
      withBusy(async () => {
        await loadJobs();
      });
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
        data = fresh();
        editing = null;
        query = "";
        category = "전체";
        onlyOpen = false;
        await commit("실습 데이터 초기화 완료.");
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
        data.programs = data.programs.filter((x) => x.id !== id);
        if (editing === id) editing = null;
        await commit("삭제 완료");
      });
      break;
    case "apply":
      if (!p || !isOpen(p)) return tell("신청할 수 없는 프로그램입니다.");
      if (data.applications.some((x) => x.student === selectedStudent && x.program === id)) return tell("중복 신청할 수 없습니다.");
      await withBusy(async () => {
        data.applications.push({ id: uid(), student: selectedStudent, program: id, status: "신청대기", reason: "" });
        await commit("참여 신청이 등록되었습니다.");
      });
      break;
    case "cancel":
      if (app && app.student === selectedStudent && app.status === "신청대기") {
        await withBusy(async () => {
          app.status = "취소";
          await commit("신청 취소 완료");
        });
      }
      break;
    case "approve":
      if (!app || app.status !== "신청대기") break;
      {
        const target = program(app.program);
        if (!target || !isOpen(target)) return tell("모집 마감 또는 정원 초과로 승인할 수 없습니다.");
        await withBusy(async () => {
          app.status = "승인";
          await commit("승인 완료");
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
          app.status = "반려";
          app.reason = reason.trim();
          await commit("반려 완료");
        });
      }
      break;
  }
}

document.addEventListener("click", (e) => {
  handle(e);
});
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
      if (old) data.programs = data.programs.map((p) => (p.id === old.id ? obj : p));
      else data.programs.push(obj);
      editing = null;
      await commit("저장 완료");
    });
  } else if (e.target.classList.contains("manualForm")) {
    e.preventDefault();
    const p = program(e.target.dataset.id),
      raw = new FormData(e.target).get("manual"),
      n = Number(raw);
    if (!p || String(raw).trim() === "" || !Number.isInteger(n) || n < 0 || n > p.capacity)
      return tell("확정인원은 0 이상, 정원 이하의 정수여야 합니다.");
    withBusy(async () => {
      p.manual = n;
      await commit("확정인원 변경 완료");
    });
  }
});

async function loadJobs() {
  jobsNote = "GET " + JOBS_API + " …";
  try {
    const res = await fetch(JOBS_API, { headers: { Accept: "application/json" } });
    if (!res.ok) throw new Error(res.statusText || String(res.status));
    const parsed = await res.json();
    const rows = Array.isArray(parsed.data) ? parsed.data : [];
    jobs = rows.slice(0, 8).map((row, i) => ({
      id: row.slug || "job-" + (i + 1),
      title: row.title || "(제목 없음)",
      org: row.company_name || "",
      region: row.location || "",
      when: Array.isArray(row.tags) && row.tags.length ? row.tags.slice(0, 2).join(", ") : "Arbeitnow",
      link: String(row.url || "").startsWith("https://") ? row.url : "",
    }));
    jobsNote = jobs.length
      ? "키 없는 공개 API · GET arbeitnow.com/api/job-board-api · 해외 공고 예시(워크넷 아님)"
      : "API는 응답했지만 공고가 없습니다.";
  } catch (e) {
    jobs = [];
    jobsNote = "취업정보 불러오기 실패: " + (e.message || e);
  }
  jobsLoaded = true;
}

(async function boot() {
  msg = client ? "Supabase에서 불러오는 중…" : "교육용 가상 데이터로 실습하세요.";
  draw();
  await load();
  if (!msg) msg = "교육용 가상 데이터로 실습하세요.";
  draw();
})();
