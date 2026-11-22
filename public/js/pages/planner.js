let PO = 0;

function renderPlanner() {
  const m = new Date();
  m.setDate(m.getDate() - ((m.getDay() + 6) % 7) + PO * 7);
  const ds = [...Array(14)].map((_, i) => {
    const d = new Date(m);
    d.setDate(m.getDate() + i);
    return d;
  });

  return (
    `<div class="g page-bar">` +
      `<div class="page-bar-l">` +
        `<button type="button" class="btn s sm" onclick="PO--;draw()" aria-label="Previous week">‹</button>` +
        `<button type="button" class="btn s sm" onclick="PO++;draw()" aria-label="Next week">›</button>` +
        `<button type="button" class="btn s sm" onclick="PO=0;draw()">Today</button>` +
      `</div>` +
      `<div class="page-bar-r">` +
        `<button type="button" class="btn sm" onclick="evM()">+ Schedule</button>` +
      `</div>` +
    `</div>` +
    `<div class="cal">${["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => `<b class="mu">${d}</b>`).join("")}${ds
      .map((d) => {
        const k = iso(d);
        return (
          `<div class="g day ${k === TD ? "today" : ""}" ondragover="event.preventDefault();this.classList.add('ov')" ondragleave="this.classList.remove('ov')" ondrop="this.classList.remove('ov');evMv(event.dataTransfer.getData('t'),'${k}')">` +
          `<b>${d.toLocaleString("en", { weekday: "short", day: "numeric", month: "short" })}</b>` +
          S.ev
            .filter((e) => e.d === k)
            .map(
              (e) =>
                `<div class="ev" draggable="true" ondragstart="event.dataTransfer.setData('t','${e.id}')" style="background:${EVC[e.ty] || "#6A040F"};cursor:pointer" onclick="evEditM(${e.id})" title="Click to edit / reschedule">${E(e.t)}</div>`
            )
            .join("") +
          `</div>`
        );
      })
      .join("")}</div>`
  );
}

initPage(renderPlanner);