export function mountSpeech({ context }) {
  const nav = document.querySelector(".ca-tabs"),
    root = document.createElement("section");
  root.id = "ai-speech";
  root.className = "en hidden";
  document.getElementById("app").append(root);
  nav.insertAdjacentHTML(
    "beforeend",
    '<button type="button" data-tab="speech" aria-pressed="false">AI 스피치</button>',
  );
  const names = { seojun: "서준", chaewon: "채원" },
    tabs = [
      "종합",
      "일일 수업",
      "커리큘럼",
      "실력 평가",
      "취약 영역",
      "성장 리포트",
    ],
    weeks = [
      "초기 진단",
      "두괄식",
      "이유·경험",
      "감정·요청",
      "주장·근거",
      "사례·비교",
      "상대 관점",
      "반론·설득",
      "구술",
      "즉흥·요약",
      "문제 해결",
      "종합 평가",
    ],
    levels = [
      "기초 표현",
      "의견과 이유",
      "생각 확장",
      "구조적 말하기",
      "논리적 토론",
      "심화 사고 및 설득",
      "종합 논증",
    ];
  const esc = (s) =>
      String(s ?? "").replace(
        /[&<>"']/g,
        (c) =>
          ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;",
          })[c],
      ),
    today = () =>
      new Intl.DateTimeFormat("sv-SE", {
        timeZone: "Asia/Seoul",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(new Date()),
    fmt = (v, s = "") => (v == null ? "미측정" : Math.round(v * 10) / 10 + s);
  const keys = [
    "schema_version",
    "learner",
    "lesson_id",
    "date",
    "status",
    "topic",
    "target_minutes",
    "actual_minutes",
    "daily_score",
    "overall_score",
    "coverage",
    "level",
    "answers",
    "skills",
    "kpis",
    "strengths",
    "weaknesses",
    "next_plan",
  ];
  const isObj = (x) => x !== null && typeof x === "object" && !Array.isArray(x),
    str = (x) => typeof x === "string",
    num = (x, min, max, int = false) =>
      x === null ||
      (typeof x === "number" &&
        Number.isFinite(x) &&
        x >= min &&
        x <= max &&
        (!int || Number.isInteger(x)));
  function validate(d) {
    if (d?.schema_version === 2 && d.learner === child) return d;
    if (
      !isObj(d) ||
      keys.some((k) => !Object.hasOwn(d, k)) ||
      Object.keys(d).some((k) => !keys.includes(k))
    )
      throw Error("JSON 필수 항목 또는 규격을 확인하세요.");
    if (
      d.schema_version !== 1 ||
      !Object.hasOwn(names, d.learner) ||
      d.learner !== child ||
      !str(d.lesson_id) ||
      d.lesson_id.length < 6 ||
      d.lesson_id.length > 120 ||
      d.lesson_id.startsWith("test:") ||
      !str(d.date) ||
      !/^\d{4}-\d{2}-\d{2}$/.test(d.date) ||
      Number.isNaN(Date.parse(d.date)) ||
      new Date(d.date).toISOString().slice(0, 10) !== d.date ||
      d.date > today() ||
      !["complete", "partial"].includes(d.status) ||
      d.target_minutes !== (child === "seojun" ? 20 : 15) ||
      !str(d.topic) ||
      !str(d.next_plan)
    )
      throw Error("학습자·날짜·수업 ID·시간·상태를 확인하세요.");
    if (
      !num(d.actual_minutes, 0, Infinity) ||
      !["daily_score", "overall_score", "coverage"].every((k) =>
        num(d[k], 0, 100),
      ) ||
      !num(d.level, 1, 7, true)
    )
      throw Error("점수 또는 레벨 범위 오류");
    if (
      !Array.isArray(d.answers) ||
      !d.answers.every(
        (a) =>
          isObj(a) &&
          str(a.question) &&
          str(a.answer) &&
          ["A", "B", "C", "D", "E"].includes(a.assistance) &&
          ["initial", "retry", "transfer"].includes(a.phase) &&
          (a.feedback === undefined || str(a.feedback)),
      )
    )
      throw Error("답변 평가 규격 오류");
    if (
      !isObj(d.skills) ||
      !Object.values(d.skills).every(
        (s) =>
          isObj(s) &&
          (s.score === undefined || num(s.score, 0, 100)) &&
          (s.level === undefined || num(s.level, 1, 7, true)),
      )
    )
      throw Error("영역별 점수 규격 오류");
    if (
      !isObj(d.kpis) ||
      !Object.values(d.kpis).every(
        (k) =>
          isObj(k) &&
          Number.isInteger(k.success) &&
          Number.isInteger(k.opportunities) &&
          k.success >= 0 &&
          k.opportunities >= k.success,
      )
    )
      throw Error("KPI 성공/기회 수 오류");
    if (
      ![d.strengths, d.weaknesses].every(
        (a) => Array.isArray(a) && a.every(str),
      )
    )
      throw Error("피드백 규격 오류");
    if (JSON.stringify(d).length > 200000)
      throw Error(
        "기록이 너무 깁니다. 민감한 상세 사건이나 원음은 포함하지 마세요.",
      );
    return d;
  }
  const rate = (ls) => {
    const a = ls.flatMap((d) => d.answers.filter((x) => x.phase === "initial"));
    return {
      n: a.length,
      ind: a.length
        ? (a.filter((x) => x.assistance === "A").length / a.length) * 100
        : null,
      weighted: a.length
        ? a.reduce(
            (s, x) => s + { A: 100, B: 80, C: 50, D: 20, E: 0 }[x.assistance],
            0,
          ) / a.length
        : null,
    };
  };
  let child = "seojun",
    page = 0,
    rows = [],
    active = false,
    owner = "",
    seq = 0,
    month = today().slice(0, 7),
    date = today(),
    message = "",
    bad = false,
    busy = false;
  const mine = () =>
    rows
      .filter((d) => d.learner === child && !record(d).cancelled)
      .sort(
        (a, b) =>
          a.date.localeCompare(b.date) ||
          String(record(a).created_at).localeCompare(
            String(record(b).created_at),
          ),
      );
  const btn = (t, attr, selected = false) =>
    '<button type="button" class="secondary" ' +
    attr +
    ' aria-pressed="' +
    selected +
    '">' +
    esc(t) +
    "</button>";
  const stat = (k, v, d = "") =>
    '<div class="stat"><small>' +
    esc(k) +
    "</small><b>" +
    esc(v) +
    "</b><small>" +
    esc(d) +
    "</small></div>";
  const section = (t, html) =>
    '<section class="card"><h2>' + esc(t) + "</h2>" + html + "</section>";
  const empty =
    '<p class="muted">아직 기록이 없습니다. 실제 수업 결과를 가져오면 표시됩니다.</p>';
  const list = (a) =>
    a.length
      ? "<ul>" + a.map((x) => "<li>" + esc(x) + "</li>").join("") + "</ul>"
      : '<p class="muted">기록 없음</p>';
  const label = (k) =>
    ({
      thinking: "사고력",
      logic: "논리적 구성",
      structure: "논리적 구성",
      point_first: "두괄식",
      conclusion_first: "두괄식",
      evidence: "근거 제시",
      reason: "근거 제시",
      example: "사례 활용",
      question_response: "질문 대응",
      debate: "토론·설득",
      emotion: "감정·소통",
      emotion_expression: "감정 표현",
      vocabulary: "어휘·표현",
      delivery: "전달력",
      summary: "설명·요약",
      independent: "독립 답변",
      rebuttal: "반론 대응",
      new_expression: "새 표현",
      feedback_improvement: "피드백 개선",
    })[k] || k;
  function kpis(ls) {
    const sums = Object.create(null);
    for (const d of ls)
      for (const [k, v] of Object.entries(d.kpis)) {
        sums[k] ??= { success: 0, opportunities: 0 };
        sums[k].success += v.success;
        sums[k].opportunities += v.opportunities;
      }
    return (
      Object.entries(sums)
        .map(([k, v]) =>
          stat(
            label(k),
            fmt(
              v.opportunities ? (v.success / v.opportunities) * 100 : null,
              "%",
            ),
            v.success + " / " + v.opportunities + "회",
          ),
        )
        .join("") || empty
    );
  }
  function calendar(ls) {
    const [y, m] = month.split("-").map(Number),
      start = new Date(Date.UTC(y, m - 1, 1)).getUTCDay(),
      n = new Date(Date.UTC(y, m, 0)).getUTCDate();
    return (
      '<div class="row"><button class="secondary" data-move="-1">‹</button><b>' +
      esc(month) +
      '</b><button class="secondary" data-move="1">›</button></div><div style="display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:4px;margin-top:12px">' +
      ["일", "월", "화", "수", "목", "금", "토"]
        .map((w) => '<small style="text-align:center">' + w + "</small>")
        .join("") +
      "<span></span>".repeat(start) +
      Array.from({ length: n }, (_, i) => {
        const d = month + "-" + String(i + 1).padStart(2, "0"),
          r = ls.filter((x) => x.date === d),
          color = r.some((x) => x.status === "complete")
            ? "#cbe5d3"
            : r.length
              ? "#f4d9a8"
              : d < today()
                ? "#f4e5e5"
                : "#f1f3f7";
        return (
          '<button type="button" data-date="' +
          d +
          '" style="padding:9px 0;background:' +
          color +
          ';color:#334155">' +
          (i + 1) +
          "</button>"
        );
      }).join("") +
      '</div><p class="muted">초록 완료 · 주황 일부 완료 · 연분홍 과거 기록 없음 · 회색 예정/오늘 기록 없음</p>'
    );
  }
  function chart(ls) {
    const pts = ls.filter((d) => d.overall_score != null);
    if (!pts.length) return empty;
    const x = (i) =>
        pts.length === 1 ? 180 : 36 + (i * 320) / (pts.length - 1),
      y = (v) => 145 - v * 1.2;
    return (
      '<svg viewBox="0 0 390 180" role="img" aria-label="종합 점수 추이" style="width:100%;max-height:270px">' +
      [0, 25, 50, 75, 100]
        .map(
          (v) =>
            '<line x1="36" x2="356" y1="' +
            y(v) +
            '" y2="' +
            y(v) +
            '" stroke="#ddd"/><text x="5" y="' +
            (y(v) + 4) +
            '" font-size="10">' +
            v +
            "</text>",
        )
        .join("") +
      '<polyline fill="none" stroke="#548bc3" stroke-width="3" points="' +
      pts.map((d, i) => x(i) + "," + y(d.overall_score)).join(" ") +
      '"/>' +
      pts
        .map(
          (d, i) =>
            '<circle cx="' +
            x(i) +
            '" cy="' +
            y(d.overall_score) +
            '" r="4" fill="#548bc3"><title>' +
            esc(d.date + " " + d.overall_score + "점") +
            "</title></circle>",
        )
        .join("") +
      '<text x="36" y="168" font-size="10">' +
      esc(pts[0].date) +
      '</text><text x="356" y="168" text-anchor="end" font-size="10">' +
      esc(pts.at(-1).date) +
      '</text></svg><p class="muted">기록된 종합 점수만 표시 · 평가 범위와 난이도가 같을 때 비교하세요.</p>'
    );
  }
  function detail(d) {
    const r = rate([d]);
    return section(
      d.topic,
      '<p class="muted">' +
        esc(
          d.date +
            " · " +
            (d.status === "complete" ? "완료" : "일부 완료") +
            " · " +
            d.lesson_id,
        ) +
        '</p><div class="grid">' +
        stat("일일 성취도", fmt(d.daily_score, "점")) +
        stat("독립 답변율", fmt(r.ind, "%"), r.n + "개 평가 답변") +
        stat(
          "실제 학습 시간",
          duration(seconds(d)),
          "목표 " + d.target_minutes + "분",
        ) +
        stat("평가 범위", fmt(d.coverage, "%")) +
        "</div>" +
        timeInfo(d) +
        "<h3>잘한 점</h3>" +
        list(d.strengths) +
        "<h3>개선할 점</h3>" +
        list(d.weaknesses) +
        "<h3>다음 수업 계획</h3><p>" +
        esc(d.next_plan) +
        "</p><details><summary>질문 · 답변 · 재발표 및 교정</summary>" +
        d.answers
          .map(
            (a) =>
              '<div class="item"><b>' +
              esc(a.question) +
              "</b><p>" +
              esc(a.answer) +
              "</p><small>" +
              esc(
                a.assistance +
                  " " +
                  {
                    A: "독립",
                    B: "유도",
                    C: "구조 힌트",
                    D: "예시",
                    E: "따라 말하기",
                  }[a.assistance] +
                  " · " +
                  {
                    initial: "최초",
                    retry: "재발표",
                    transfer: "새 주제 응용",
                  }[a.phase],
              ) +
              "</small><p>" +
              esc(a.feedback) +
              "</p></div>",
          )
          .join("") +
        "</details>",
    );
  }
  const metadata = new Map(),
    record = (d) => metadata.get(d.learner + "|" + d.lesson_id) || {},
    seconds = (d) => record(d).timing?.active_seconds;
  const duration = (n) =>
    n == null ? "미측정" : Math.floor(n / 60) + "분 " + (n % 60) + "초";
  const total = (a) => {
    const m = a.map(seconds).filter((n) => n != null);
    return duration(m.length ? m.reduce((x, y) => x + y) : null);
  };
  const recent = (ls, n) =>
    ls.filter(
      (d) =>
        d.date <= today() &&
        (Date.parse(today()) - Date.parse(d.date)) / 86400000 < n,
    );
  const skillsList =
    "thinking logic point_first evidence question_response debate emotion vocabulary delivery summary".split(
      " ",
    );
  const pct = (a, k) => {
    const z = a.map((d) => d.kpis[k]).filter(Boolean),
      n = z.reduce((s, x) => s + x.opportunities, 0);
    return n ? (100 * z.reduce((s, x) => s + x.success, 0)) / n : null;
  };
  const stamp = (x) =>
    x
      ? new Date(x).toLocaleString("ko-KR", { timeZone: "Asia/Seoul" })
      : "미측정";
  const same = (d, f) =>
    d &&
    f &&
    d.level != null &&
    d.level === f.level &&
    d.coverage === f.coverage &&
    Object.keys(d.skills).sort().join() === Object.keys(f.skills).sort().join();
  function delta(a) {
    const s = a.filter((d) => d.overall_score != null),
      f = s[0],
      z = s.at(-1);
    return s.length > 1 && same(f, z)
      ? fmt(z.overall_score - f.overall_score, "점")
      : "비교 보류";
  }
  function timeInfo(d) {
    const x = record(d),
      t = x.timing,
      r = {
        target_reached: "목표 달성",
        learner_stop: "학습자 요청",
        connection_lost: "연결 중단",
      };
    return (
      "<p>" +
      esc(
        t
          ? "서버 세션 · " +
              stamp(t.started_at) +
              " ~ " +
              stamp(t.ended_at) +
              " · 일시정지 " +
              duration(t.paused_seconds) +
              " · " +
              r[t.end_reason]
          : x.source === "manual"
            ? "수동 가져오기 · 시간 미측정"
            : "서버 시간 미측정",
      ) +
      "</p><p>" +
      esc(
        x.display_minutes == null
          ? ""
          : "부모 표시 시간 " + x.display_minutes + "분 · ",
      ) +
      (x.eligible ? "자동 완료 조건 충족" : "자동 완료 보류") +
      " · v" +
      x.revision +
      "</p>" +
      btn("수정 및 이력", 'data-edit="' + esc(d.lesson_id) + '"') +
      "<h3>새 표현 · 복습</h3>" +
      list([...(d.expressions || []), ...(d.review || [])]) +
      "<h3>독립 발표</h3>" +
      list(
        d.answers
          .filter((a) => a.presentation && a.assistance === "A")
          .map((a) => a.answer),
      )
    );
  }
  function training(ls) {
    const groups = new Map();
    for (const d of ls)
      for (const p of d.practice?.length
        ? d.practice
        : d.weaknesses.map((area) => ({ area, result: "found" }))) {
        if (!groups.has(p.area)) groups.set(p.area, []);
        groups
          .get(p.area)
          .push({
            ...p,
            date: d.date,
            topic: d.topic,
            verified:
              p.result === "independent_transfer" &&
              d.answers.some(
                (x) => x.phase === "transfer" && x.assistance === "A",
              ),
          });
      }
    return (
      [...groups]
        .map(([k, a]) => {
          const wins = a.slice(a.findLastIndex((x) => !x.verified) + 1);
          const state =
            new Set(wins.map((x) => x.topic)).size >= 2 &&
            new Set(wins.map((x) => x.date)).size >= 2
              ? "습관 정착"
              : wins.length
                ? "개선 확인"
                : a.at(-1).result === "training"
                  ? "집중 훈련 중"
                  : "발견";
          return (
            '<details class="item"><summary>' +
            esc(k + " · " + state + " · " + a[0].date + " ~ " + a.at(-1).date) +
            "</summary>" +
            list(
              a.map(
                (x) =>
                  x.date +
                  " " +
                  x.topic +
                  (x.verified ? " · 새 주제 독립 성공" : ""),
              ),
            ) +
            "</details>"
          );
        })
        .join("") || empty
    );
  }
  function report(ls) {
    const period = (a, title) => {
      const m = a.filter((d) => seconds(d) != null);
      return stat(
        title,
        total(a),
        a.length +
          "회 · 시간 달성 " +
          fmt(
            m.length
              ? (100 *
                  m.filter((d) => record(d).timing.target_reached).length) /
                  m.length
              : null,
            "%",
          ) +
          " · 변화 " +
          delta(a),
      );
    };
    const group = (key) => Object.entries(Object.groupBy(ls, key)).reverse();
    const bars = (title, fn, max = 100) =>
      "<details><summary>" +
      title +
      "</summary>" +
      group((d) => d.date)
        .map(([date, a]) => {
          const v = fn(a);
          return (
            "<p>" +
            esc(date) +
            " · " +
            fmt(v, max === 100 ? "%" : "분") +
            "</p>" +
            (v == null
              ? ""
              : '<progress style="width:100%" max="' +
                max +
                '" value="' +
                v +
                '"></progress>')
          );
        })
        .join("") +
      "</details>";
    const monday = (d) => {
      const x = new Date(d.date);
      x.setUTCDate(x.getUTCDate() - ((x.getUTCDay() + 6) % 7));
      return x.toISOString().slice(0, 10);
    };
    return (
      section(
        "학습 시간과 변화",
        '<div class="grid">' +
          [7, 28, 84].map((n) => period(recent(ls, n), n + "일")).join("") +
          period(ls, "전체") +
          "</div>" +
          bars(
            "일별 서버 측정 시간",
            (a) =>
              a.some((d) => seconds(d) != null)
                ? a.reduce((s, d) => s + (seconds(d) ?? 0), 0) / 60
                : null,
            Math.max(
              20,
              ...group((d) => d.date).map(
                ([, a]) => a.reduce((s, d) => s + (seconds(d) ?? 0), 0) / 60,
              ),
            ),
          ) +
          [
            monday,
            (d) => d.date.slice(0, 7),
            (d) => "과정 " + (d.cycle ?? "미지정"),
          ]
            .map(
              (fn, i) =>
                "<details><summary>" +
                ["주별 · 월요일 시작", "월별", "12주 과정별"][i] +
                '</summary><div class="grid">' +
                group(fn)
                  .map(([k, a]) => period(a, k))
                  .join("") +
                "</div></details>",
            )
            .join(""),
      ) +
      section(
        "일별 성공률",
        bars("완전 독립 답변", (a) => rate(a).ind) +
          [
            "point_first",
            "emotion_expression",
            "evidence",
            "example",
            "question_response",
            "rebuttal",
            "new_expression",
            "feedback_improvement",
            "summary",
          ]
            .map((k) => bars(label(k), (a) => pct(a, k)))
            .join("") +
          bars("가중 독립성", (a) => rate(a).weighted),
      )
    );
  }
  async function rpc(op, b) {
    const c = context();
    if (!c.uid || c.preview) throw Error("로그인이 필요합니다.");
    const { data, error } = await c.db.rpc("family_speech", { op, b });
    if (error) throw Error(error.message);
    if (c.uid !== context().uid) throw Error("계정 변경");
    return data;
  }
  function edit(d) {
    const x = record(d),
      base = { learner: d.learner, lesson_id: d.lesson_id },
      id = context().uid;
    dialog.innerHTML =
      "<h2>수업 수정 · 버전 " +
      x.revision +
      '</h2><label>날짜<input type="date" id="ed-date"></label><label>제목<input id="ed-name"></label><label>표시 시간(분) · 서버 원본 유지<input id="ed-time" type="number" min="0" max="1440"></label><label>잘한 점 · 한 줄에 한 항목<textarea id="ed-good"></textarea></label><label>개선할 점<textarea id="ed-weak"></textarea></label><label>다음 수업 계획<textarea id="ed-plan"></textarea></label><details open><summary>평가 수정</summary><div id="ed-scores"></div></details><details><summary>답변 및 상세 기록 JSON</summary><textarea id="ed-json" rows="12"></textarea></details><label><input type="checkbox" id="ed-cancel"> 기록 취소 · 집계에서 제외</label><details><summary>이전 버전</summary><pre style="white-space:pre-wrap"></pre></details><p role="status"></p><button id="ed-save">변경 저장</button> <button id="ed-close">닫기</button>';
    const el = (q) => dialog.querySelector(q),
      out = el("p[role]"),
      hist = el("pre");
    el("#ed-date").value = d.date;
    el("#ed-name").value = d.topic;
    el("#ed-time").value = x.display_minutes ?? "";
    el("#ed-cancel").checked = x.cancelled;
    const { date, topic, strengths, weaknesses, next_plan, ...rest } =
      structuredClone(d);
    el("#ed-good").value = strengths.join("\n");
    el("#ed-weak").value = weaknesses.join("\n");
    el("#ed-plan").value = next_plan;
    const scores = el("#ed-scores"),
      fields = [];
    function field(title, value, max, path, min = 0) {
      const label = document.createElement("label"),
        input = document.createElement("input");
      label.textContent = title;
      input.type = "number";
      input.min = min;
      input.max = max;
      input.step = max === 100 ? "0.1" : "1";
      input.value = value ?? "";
      input.placeholder = "미측정";
      label.append(input);
      scores.append(label);
      fields.push({ input, path });
    }
    field("종합 레벨", d.level, 7, ["level"], 1);
    if (d.schema_version === 2) {
      scores.prepend("0~4점 기준 · 비우면 미측정 · 총점은 서버에서 재계산");
      for (const [key, title] of Object.entries({
        thinking: "이해",
        logic: "구성",
        expression: "표현",
        application: "응용",
      }))
        field("일일 · " + title, d.daily_anchors[key], 4, [
          "daily_anchors",
          key,
        ]);
      for (const k of skillsList)
        field("종합 · " + label(k), d.skills[k]?.anchor, 4, ["skills", k]);
    } else {
      field("일일 성취도", d.daily_score, 100, ["daily_score"]);
      field("종합 역량", d.overall_score, 100, ["overall_score"]);
    }
    el("#ed-json").value = JSON.stringify(rest, null, 2);
    rpc("history", base)
      .then(
        (a) =>
          (hist.textContent = a.length
            ? JSON.stringify(a, null, 2)
            : "수정 전"),
      )
      .catch((e) => (out.textContent = e.message));
    el("#ed-close").onclick = () => dialog.close();
    el("#ed-save").onclick = async (e) => {
      const button = e.target;
      button.disabled = true;
      try {
        if (id !== context().uid) throw Error("계정 변경");
        const lines = (q) =>
          el(q)
            .value.split("\n")
            .map((x) => x.trim())
            .filter(Boolean);
        const payload = {
          ...JSON.parse(el("#ed-json").value),
          date: el("#ed-date").value,
          topic: el("#ed-name").value,
          strengths: lines("#ed-good"),
          weaknesses: lines("#ed-weak"),
          next_plan: el("#ed-plan").value,
        };
        for (const {
          input,
          path: [k, f],
        } of fields) {
          if (!input.reportValidity()) return;
          const n = input.value === "" ? null : Number(input.value);
          if (!f) payload[k] = n;
          else if (n == null) delete payload[k][f];
          else
            payload[k][f] =
              k === "skills"
                ? { anchor: n, level: payload[k][f]?.level ?? null }
                : n;
        }
        await rpc("edit", {
          ...base,
          revision: x.revision,
          payload,
          cancelled: el("#ed-cancel").checked,
          display_minutes: el("#ed-time").value || null,
        });
        dialog.close();
        await refresh();
      } catch (e) {
        out.textContent = e.message.includes("revision")
          ? "다른 수정이 있습니다. 창을 닫고 새로고침하세요."
          : e.message;
      } finally {
        button.disabled = false;
      }
    };
    dialog.showModal();
  }
  let consent = location.hash.startsWith("#speech-consent=")
    ? (() => {
        try {
          return new URLSearchParams(
            decodeURIComponent(location.hash.slice(16)),
          );
        } catch {
          return null;
        }
      })()
    : null;
  function authorize() {
    if (!consent || !context().uid || context().preview || dialog.open) return;
    const q = consent;
    const callback = q.get("redirect_uri");
    if (!["https://chatgpt.com/connector/oauth/FjyMv87K038F","https://chatgpt.com/connector_platform_oauth_redirect"].includes(callback)) {
      consent = null;
      throw Error("등록되지 않은 인증 반환 주소입니다.");
    }
    consent = null;
    history.replaceState(null, "", location.pathname + location.search);
    dialog.innerHTML =
      '<h2>ChatGPT 스피치 연결</h2><p>서준·채원의 수업 이력 조회, 타이머, 수업 저장과 재처리를 허용합니다. 부모가 직접 요청한 연결만 승인하세요. 연결은 AI 스피치 메뉴에서 해제할 수 있습니다.</p><button id="trial">테스트만 허용</button> <button id="live">실제 수업 연결</button> <button id="deny">취소</button><p role="status"></p>';
    dialog.showModal();
    dialog.querySelector("#deny").onclick = () => dialog.close();
    for (const sandbox of [true, false])
      dialog.querySelector(sandbox ? "#trial" : "#live").onclick = async () => {
        const { data, error } = await context().db.rpc("speech_consent", {
          challenge: q.get("code_challenge"),
          client: q.get("client_id"),
          sandbox,
        });
        if (error) {
          dialog.querySelector("[role]").textContent = error.message;
          return;
        }
        const dest = new URL(callback);
        dest.search = new URLSearchParams({
          code: data,
          state: q.get("state"),
          iss: "https://mwwzfrslmqhcgywnhrir.supabase.co/functions/v1/family-speech",
        });
        location.replace(dest.href);
      };
  }

  function render() {
    if (!active) return;
    const c = context(),
      ls = mine(),
      last = ls.at(-1),
      r = rate(ls),
      scored = ls.filter((d) => d.overall_score != null),
      latest = scored.at(-1),
      level = ls.filter((d) => d.level != null).at(-1)?.level;
    root.innerHTML =
      '<div class="en-header row"><div><h2>AI 스피치 성장관리</h2><p class="muted">생각하고, 표현하고, 소통하는 능력</p></div><span class="en-badge">' +
      (c.preview ? "체험 · 저장 불가" : "가족 계정 · 비공개 기록") +
      '</span></div><div class="switch en-child">' +
      Object.entries(names)
        .map(([k, n]) => btn(n, 'data-child="' + k + '"', k === child))
        .join("") +
      '</div><nav class="en-nav">' +
      tabs.map((t, i) => btn(t, 'data-page="' + i + '"', i === page)).join("") +
      '</nav><div class="actions">' +
      btn("새로고침", 'data-action="refresh"') +
      btn("JSON 가져오기", 'data-action="import"') +
      btn("수업 시작 자료 복사", 'data-action="context"') +
      btn("미반영 처리", 'data-action="sync"') +
      btn("연결 해제", 'data-action="revoke"') +
      btn("기록 백업", 'data-action="backup"') +
      '</div><p role="status" style="color:' +
      (bad ? "#b94848" : "#63708a") +
      '">' +
      esc(message) +
      '</p><p class="muted">학습 시간은 서버가 확인한 세션 기준입니다. 발화 시간과 다릅니다.</p><div id="speech-body"></div>';
    const body = root.querySelector("#speech-body");
    if (page === 0) {
      const actual = ls.filter((d) => seconds(d) != null),
        td = recent(ls, 1);
      body.innerHTML =
        section(
          "학습 현황",
          '<div class="grid">' +
            stat(
              "종합 레벨",
              level ? "Lv." + level : "평가 전",
              level ? levels[level - 1] : "초기 진단 필요",
            ) +
            stat(
              "최근 종합 역량",
              fmt(latest?.overall_score, "점"),
              "관찰 범위 " + fmt(latest?.coverage, "%"),
            ) +
            stat("완전 독립 답변율", fmt(r.ind, "%"), r.n + "개 답변") +
            stat("가중 독립성 지수", fmt(r.weighted, "%")) +
            stat(
              "완료 수업",
              ls.filter((d) => d.status === "complete").length + "회",
            ) +
            stat(
              "확인된 누적 시간",
              total(ls),
              actual.length +
                "회 측정 · " +
                (ls.length - actual.length) +
                "회 미측정",
            ) +
            stat(
              "오늘 / 목표 " + (child === "seojun" ? 20 : 15) + "분",
              total(td),
              td.some((d) => record(d).timing?.target_reached)
                ? "목표 달성"
                : td.some((d) => seconds(d) != null)
                  ? "목표 미달"
                  : "확인 전",
            ) +
            stat("최근 7일", total(recent(ls, 7))) +
            stat("최근 28일", total(recent(ls, 28))) +
            stat(
              "일부 완료",
              ls.filter((d) => d.status === "partial").length + "회",
            ) +
            stat("두괄식", fmt(pct(ls, "point_first"), "%")) +
            stat("초기 대비", delta(ls)) +
            "</div>",
        ) +
        section("다음 목표", esc(last?.next_plan || "초기 진단")) +
        section("학습 달력", calendar(ls)) +
        section(
          "최근 7일 말하기 지표",
          '<div class="grid">' + kpis(recent(ls, 7)) + "</div>",
        );
    }
    if (page === 1)
      body.innerHTML =
        section(
          "날짜 선택",
          '<input type="date" id="speech-date" value="' +
            esc(date) +
            '" max="' +
            today() +
            '">' +
            btn("이 날짜 수신 확인 및 반영", 'data-action="day"') +
            rows
              .filter(
                (d) =>
                  d.learner === child && record(d).cancelled && d.date === date,
              )
              .map((d) =>
                btn(
                  "취소 복구 · " + d.topic,
                  'data-edit="' + esc(d.lesson_id) + '"',
                ),
              )
              .join(""),
        ) +
        (ls
          .filter((d) => d.date === date)
          .map(detail)
          .join("") || empty);
    if (page === 2) {
      body.innerHTML =
        section(
          "12주 기본 커리큘럼",
          "<p>월 논리·두괄식 / 화 감정·친구 / 수 구술 / 목 토론 / 금 발표·설득 / 토 종합 사고 / 일 복습·평가</p>" +
            weeks
              .map((w, i) => {
                const a = ls.filter(
                  (d) => d.cycle === (last?.cycle || 1) && d.week === i + 1,
                );
                return (
                  '<div class="item"><b>' +
                  (i + 1) +
                  "주 · " +
                  w +
                  "</b> · " +
                  (a.some((d) => d.week_complete && d.status === "complete")
                    ? "이수"
                    : a.length
                      ? a.length + "회 학습"
                      : "기록 없음") +
                  "</div>"
                );
              })
              .join("") +
            '<p class="muted">실제 진도는 별도 수업 기록으로 확인합니다. 날짜만으로 이수를 추정하지 않습니다.</p>',
        ) +
        section(
          "다음 수업 계획",
          last ? "<p>" + esc(last.next_plan) + "</p>" : empty,
        );
    }
    if (page === 2)
      body.innerHTML +=
        section(
          "현재 수준 · " + (level ? "Lv." + level : "진단 전"),
          list(
            skillsList.map(
              (k) =>
                label(k) +
                " · " +
                (ls.findLast((d) => d.skills[k]?.level)?.skills[k].level ||
                  "미측정"),
            ),
          ),
        ) + section("보충 훈련", training(ls));
    if (page === 3) {
      const skills = Object.fromEntries(skillsList.map((k) => [k, {}]));
      Object.setPrototypeOf(skills, null);
      for (const d of ls)
        for (const [k, v] of Object.entries(d.skills)) {
          skills[k] ??= {};
          if (v.score != null) skills[k].score = v.score;
          if (v.anchor != null) skills[k].score = v.anchor * 25;
          if (v.level != null) skills[k].level = v.level;
        }
      body.innerHTML =
        section(
          "영역별 최신 평가",
          Object.entries(skills)
            .map(
              ([k, v]) =>
                '<div class="item"><div class="row"><b>' +
                esc(label(k)) +
                "</b><span>" +
                esc(
                  "초기 · 직전 · 최근 " +
                    (() => {
                      const a = ls
                        .map((d) => d.skills[k])
                        .filter((x) => x?.anchor != null || x?.score != null)
                        .map((x) => x.score ?? x.anchor * 25);
                      return fmt(a[0]) + " / " + fmt(a.at(-2)) + " / ";
                    })(),
                ) +
                esc(
                  fmt(v.score, "점") +
                    " · " +
                    (v.level ? "Lv." + v.level : "레벨 미측정"),
                ) +
                '</span></div><div style="height:8px;background:#eef1fa;border-radius:8px;margin-top:9px"><div style="height:8px;border-radius:8px;background:#729ac5;width:' +
                (v.score ?? 0) +
                '%"></div></div></div>',
            )
            .join("") || empty,
        ) + section("핵심 KPI", '<div class="grid">' + kpis(ls) + "</div>");
    }
    if (page === 4)
      body.innerHTML =
        section("훈련 진도", training(ls)) +
        section("최근 취약 영역", last ? list(last.weaknesses) : empty) +
        section(
          "다음 수업 반영",
          last ? "<p>" + esc(last.next_plan) + "</p>" : empty,
        ) +
        section(
          "최근 피드백 이력",
          ls
            .slice(-10)
            .reverse()
            .map(
              (d) =>
                '<div class="item"><b>' +
                esc(d.date + " · " + d.topic) +
                "</b>" +
                list(d.weaknesses) +
                "</div>",
            )
            .join("") || empty,
        );
    if (page === 5)
      body.innerHTML =
        report(ls) +
        section("종합 역량 추이", chart(ls)) +
        section(
          "최근 7일 / 최근 28일",
          '<div class="grid">' +
            [7, 28]
              .map((n) => {
                const a = ls.filter(
                    (d) =>
                      (Date.parse(today()) - Date.parse(d.date)) / 86400000 < n,
                  ),
                  v = rate(a);
                return stat(
                  n + "일 독립 답변율",
                  fmt(v.ind, "%"),
                  a.length + "회 수업",
                );
              })
              .join("") +
            "</div>",
        ) +
        section(
          "일자별 평가",
          ls
            .slice()
            .reverse()
            .map(
              (d) =>
                '<div class="item"><b>' +
                esc(d.date + " · " + d.topic) +
                "</b><p>" +
                esc(
                  "종합 " +
                    fmt(d.overall_score, "점") +
                    " · 관찰 범위 " +
                    fmt(d.coverage, "%") +
                    " · 독립 " +
                    fmt(rate([d]).ind, "%"),
                ) +
                "</p></div>",
            )
            .join("") || empty,
        );
  }
  async function refresh() {
    const c = context(),
      token = ++seq,
      newOwner = c.preview ? "preview" : c.uid || "";
    if (owner !== newOwner) {
      rows = [];
      metadata.clear();
      dialog.close();
      dialog.innerHTML = "";
      owner = newOwner;
      message = "";
      bad = false;
    }
    if (!c.uid || c.preview) {
      rows = [];
      render();
      return;
    }
    try {
      authorize();
      let all = [];
      for (let i = 0; ; i += 500) {
        const { data, error } = await c.db
          .from("family_speech_lessons")
          .select(
            "payload,revision,cancelled,timing,eligible,source,display_minutes,created_at",
          )
          .eq("user_id", c.uid)
          .order("lesson_date")
          .order("learner")
          .order("lesson_id")
          .range(i, i + 499);
        if (error) throw error;
        all.push(...data);
        if (data.length < 500) break;
      }
      if (token !== seq) return;
      metadata.clear();
      rows = all.map((x) => {
        metadata.set(x.payload.learner + "|" + x.payload.lesson_id, x);
        return x.payload;
      });
      render();
      window.dispatchEvent(
        new CustomEvent("speech-days", {
          detail: all
            .filter((x) => !x.cancelled)
            .map((x) => ({
              child: x.payload.learner,
              recorded_on: x.payload.date,
              task_id: "ai_speech",
              status: x.eligible ? "done" : "pending",
              measured: x.timing != null,
            })),
        }),
      );
    } catch (e) {
      if (token !== seq) return;
      message = "불러오기 실패: " + e.message;
      bad = true;
      render();
    }
  }
  const dialog = document.createElement("dialog");
  dialog.className = "en en-dialog";
  document.body.append(dialog);
  function openImport() {
    if (!context().uid || context().preview) {
      message = "로그인 후 가져올 수 있습니다.";
      bad = true;
      render();
      return;
    }
    dialog.innerHTML =
      "<h2>" +
      names[child] +
      ' 수업 JSON 가져오기</h2><p>수업 결과 JSON 한 건 또는 배열을 붙여넣거나 파일을 선택하세요. 민감한 실제 사건, 이름, 원음은 제외하세요. 기존 ID는 덮어쓰지 않습니다.</p><input type="file" accept=".json,application/json" id="speech-file"><textarea id="speech-json" rows="12" placeholder="수업 결과 JSON"></textarea><p id="speech-import-status" role="status"></p><div class="actions"><button id="speech-save">검증 후 저장</button><button class="secondary" id="speech-cancel">닫기</button></div>';
    dialog.showModal();
    dialog.querySelector("#speech-cancel").onclick = () => dialog.close();
    dialog.querySelector("#speech-file").onchange = async (e) => {
      const f = e.target.files[0];
      if (f && f.size < 2000000)
        dialog.querySelector("#speech-json").value = await f.text();
      else if (f)
        dialog.querySelector("#speech-import-status").textContent =
          "파일이 너무 큽니다.";
    };
    dialog.querySelector("#speech-save").onclick = async () => {
      if (busy) return;
      const out = dialog.querySelector("#speech-import-status"),
        b = dialog.querySelector("#speech-save"),
        c = context();
      busy = true;
      b.disabled = true;
      try {
        if (!c.uid || c.preview) throw Error("로그인 필요");
        const raw = JSON.parse(dialog.querySelector("#speech-json").value),
          arr = Array.isArray(raw) ? raw : [raw];
        if (!arr.length || arr.length > 50)
          throw Error("한 번에 1~50건만 가져올 수 있습니다.");
        arr.forEach(validate);
        if (new Set(arr.map((d) => d.lesson_id)).size !== arr.length)
          throw Error("파일에 중복 ID가 있습니다.");
        const known = new Set(mine().map((d) => d.lesson_id)),
          fresh = arr.filter((d) => !known.has(d.lesson_id));
        if (!fresh.length) throw Error("모두 이미 저장된 수업입니다.");
        const data = [];
        for (const payload of fresh) {
          if (c.uid !== context().uid) throw Error("계정 변경");
          const a = await rpc("manual", {
            learner: payload.learner,
            lesson_id: payload.lesson_id,
            payload,
          });
          if (!a.records[0]?.applied)
            throw Error(
              data.length +
                "건 반영 후 중단 · " +
                (a.records[0]?.note || "확인 필요"),
            );
          data.push(a);
        }
        message =
          "최종 저장 확인 " +
          data.length +
          "건 · 기존 기록 건너뜀 " +
          (arr.length - fresh.length) +
          "건";
        bad = false;
        dialog.close();
        await refresh();
      } catch (e) {
        out.textContent = e.message;
      } finally {
        busy = false;
        b.disabled = false;
      }
    };
  }
  root.addEventListener("click", async (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.edit) {
      edit(
        rows.find((d) => d.learner === child && d.lesson_id === b.dataset.edit),
      );
      return;
    }
    if (["sync", "day", "revoke"].includes(b.dataset.action)) {
      try {
        if (b.dataset.action === "revoke") {
          if (
            !context().uid ||
            context().preview ||
            !confirm("모든 스피치 앱 연결을 해제할까요?")
          )
            return;
          const { error } = await context().db.rpc("speech_consent", {
            client: "revoke",
            challenge: "",
            sandbox: false,
          });
          if (error) throw error;
          message = "연결 해제 완료";
        } else {
          const a = await rpc("sync", {
            learner: child,
            date: b.dataset.action === "day" ? date : null,
          });
          message =
            a.changed +
            "건 새로 반영 · " +
            a.records.filter((r) => r.applied).length +
            "건 반영 확인 · " +
            a.records
              .filter((r) => r.note)
              .map((r) => r.lesson_id + " " + r.note)
              .join(", ");
        }
        bad = false;
        await refresh();
      } catch (e) {
        bad = true;
        message = e.message;
        render();
      }
      return;
    }
    if (b.dataset.child) {
      child = b.dataset.child;
      message = "";
      render();
      refresh();
    } else if (b.dataset.page !== undefined) {
      page = Number(b.dataset.page);
      render();
    } else if (b.dataset.move) {
      const [y, m] = month.split("-").map(Number);
      month = new Date(Date.UTC(y, m - 1 + Number(b.dataset.move), 1))
        .toISOString()
        .slice(0, 7);
      render();
    } else if (b.dataset.date) {
      date = b.dataset.date;
      page = 1;
      render();
    } else if (b.dataset.action === "refresh") {
      message = "";
      await refresh();
    } else if (b.dataset.action === "import") openImport();
    else if (b.dataset.action === "context") {
      const d = mine().at(-1);
      try {
        await navigator.clipboard.writeText(
          JSON.stringify(
            {
              learner: child,
              target_minutes: child === "seojun" ? 20 : 15,
              last_lesson: d
                ? {
                    date: d.date,
                    topic: d.topic,
                    level: d.level,
                    weaknesses: d.weaknesses,
                    next_plan: d.next_plan,
                  }
                : null,
            },
            null,
            2,
          ),
        );
        message = "수업 시작 자료 복사 완료";
        bad = false;
      } catch {
        message = "복사 권한을 확인하세요.";
        bad = true;
      }
      render();
    } else if (b.dataset.action === "backup") {
      const url = URL.createObjectURL(
        new Blob([JSON.stringify(mine(), null, 2)], {
          type: "application/json",
        }),
      );
      const a = document.createElement("a");
      a.href = url;
      a.download = "speech-" + child + ".json";
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
  });
  root.addEventListener("change", (e) => {
    if (e.target.id === "speech-date") {
      date = e.target.value;
      render();
    }
  });
  nav.addEventListener("click", (e) => {
    const b = e.target.closest("[data-tab]");
    if (!b) return;
    active = b.dataset.tab === "speech";
    root.classList.toggle("hidden", !active);
    if (active) {
      render();
      refresh();
      if (context().uid && !context().preview) {
        const selected = child;
        rpc("sync", { learner: selected })
          .then((a) => {
            if (a.changed) refresh();
            const n = a.records.filter((r) => r.result === "failed").length;
            if (n && child === selected) {
              message = "수신 오류 " + n + "건 · 미반영 처리에서 사유 확인";
              bad = true;
              render();
            }
          })
          .catch(() => {});
      }
    }
  });
  window.addEventListener("focus", () => {
    if (active && !dialog.open) refresh();
  });
  setInterval(() => {
    if (
      active &&
      !document.hidden &&
      !dialog.open &&
      !busy &&
      document.activeElement?.id !== "speech-date"
    )
      refresh();
  }, 60000);
  return { refresh };
}
