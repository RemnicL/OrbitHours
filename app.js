const svgNS = "http://www.w3.org/2000/svg";
const localZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
const hourFormatter = new Intl.DateTimeFormat("en-CA", {
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hour12: false,
});

function formatTimeInZone(date, timezone) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).format(date);
}

function formatHourMinuteInZone(date, timezone) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
}

const sampleMembers = [
  { id: crypto.randomUUID(), name: "Alex", timezone: "America/New_York", start: "09:00", end: "17:00", color: "#7dc7d9" },
  { id: crypto.randomUUID(), name: "Mina", timezone: "Europe/London", start: "08:30", end: "16:30", color: "#d493bc" },
  { id: crypto.randomUUID(), name: "Sora", timezone: "Asia/Tokyo", start: "10:00", end: "19:00", color: "#d9c97d" },
];

const palette = ["#7dc7d9", "#d493bc", "#d9c97d", "#7fc8a9", "#aa9ddc", "#d8a37b", "#97c88a", "#86afd6"];

const state = {
  members: structuredClone(sampleMembers),
  selectedMinute: null,
};

const elements = {
  clockSvg: document.querySelector("#clockSvg"),
  sectorLayer: document.querySelector("#sectorLayer"),
  tickLayer: document.querySelector("#tickLayer"),
  labelLayer: document.querySelector("#labelLayer"),
  currentHand: document.querySelector("#currentHand"),
  queryHand: document.querySelector("#queryHand"),
  queryHandCap: document.querySelector("#queryHandCap"),
  localZoneLabel: document.querySelector("#localZoneLabel"),
  localTimeLabel: document.querySelector("#localTimeLabel"),
  digitalNow: document.querySelector("#digitalNow"),
  selectedTimeLabel: document.querySelector("#selectedTimeLabel"),
  clockReadouts: document.querySelector("#clockReadouts"),
  legend: document.querySelector("#legend"),
  memberList: document.querySelector("#memberList"),
  memberForm: document.querySelector("#memberForm"),
  resetButton: document.querySelector("#resetButton"),
  timezoneOptions: document.querySelector("#timezoneOptions"),
  memberItemTemplate: document.querySelector("#memberItemTemplate"),
};

const ringConfig = {
  outerRadius: 108,
  ringWidth: 11,
  ringGap: 4,
};

function buildTimezoneOptions() {
  const zones = typeof Intl.supportedValuesOf === "function"
    ? Intl.supportedValuesOf("timeZone")
    : [localZone, "America/New_York", "Europe/London", "Asia/Tokyo", "Australia/Sydney"];

  elements.timezoneOptions.innerHTML = "";
  zones.forEach((zone) => {
    const option = document.createElement("option");
    option.value = zone;
    elements.timezoneOptions.appendChild(option);
  });
}

function createTicks() {
  for (let hour = 0; hour < 24; hour += 1) {
    const angle = minuteToAngle(hour * 60);
    const outer = polarPoint(110, angle);
    const inner = polarPoint(hour % 6 === 0 ? 92 : 98, angle);
    const tick = document.createElementNS(svgNS, "line");
    tick.setAttribute("x1", outer.x);
    tick.setAttribute("y1", outer.y);
    tick.setAttribute("x2", inner.x);
    tick.setAttribute("y2", inner.y);
    tick.setAttribute("class", hour % 6 === 0 ? "tick-major" : "tick-minor");
    elements.tickLayer.appendChild(tick);

    const labelPos = polarPoint(125, angle);
    const label = document.createElementNS(svgNS, "text");
    label.setAttribute("x", labelPos.x);
    label.setAttribute("y", labelPos.y);
    label.setAttribute("class", "clock-label");
    label.textContent = String(hour).padStart(2, "0");
    elements.labelLayer.appendChild(label);
  }
}

function minuteToAngle(minute) {
  return (minute / 1440) * Math.PI * 2 - Math.PI / 2;
}

function angleToMinute(angle) {
  const normalized = (angle + Math.PI / 2 + Math.PI * 2) % (Math.PI * 2);
  return normalized / (Math.PI * 2) * 1440;
}

function polarPoint(radius, angle) {
  return {
    x: Math.cos(angle) * radius,
    y: Math.sin(angle) * radius,
  };
}

function sectorPath(startMinute, endMinute, radius = 108) {
  const startAngle = minuteToAngle(startMinute);
  const endAngle = minuteToAngle(endMinute);
  const start = polarPoint(radius, startAngle);
  const end = polarPoint(radius, endAngle);
  const largeArc = endMinute - startMinute > 720 ? 1 : 0;
  return `M 0 0 L ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${radius} ${radius} 0 ${largeArc} 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)} Z`;
}

function ringArcPath(startMinute, endMinute, innerRadius, outerRadius) {
  const startAngle = minuteToAngle(startMinute);
  const endAngle = minuteToAngle(endMinute);
  const outerStart = polarPoint(outerRadius, startAngle);
  const outerEnd = polarPoint(outerRadius, endAngle);
  const innerStart = polarPoint(innerRadius, startAngle);
  const innerEnd = polarPoint(innerRadius, endAngle);
  const largeArc = endMinute - startMinute > 720 ? 1 : 0;

  return [
    `M ${outerStart.x.toFixed(2)} ${outerStart.y.toFixed(2)}`,
    `A ${outerRadius} ${outerRadius} 0 ${largeArc} 1 ${outerEnd.x.toFixed(2)} ${outerEnd.y.toFixed(2)}`,
    `L ${innerEnd.x.toFixed(2)} ${innerEnd.y.toFixed(2)}`,
    `A ${innerRadius} ${innerRadius} 0 ${largeArc} 0 ${innerStart.x.toFixed(2)} ${innerStart.y.toFixed(2)}`,
    "Z",
  ].join(" ");
}

function timeStringToMinutes(value) {
  const [hour, minute] = value.split(":").map(Number);
  return hour * 60 + minute;
}

function isValidTimeZone(timezone) {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: timezone }).format();
    return true;
  } catch {
    return false;
  }
}

function getTimePartsInZone(date, timezone) {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });

  const partMap = {};
  formatter.formatToParts(date).forEach((part) => {
    if (part.type !== "literal") {
      partMap[part.type] = part.value;
    }
  });
  return partMap;
}

function isMinuteInRange(currentMinute, startMinute, endMinute) {
  if (startMinute === endMinute) {
    return true;
  }
  if (startMinute < endMinute) {
    return currentMinute >= startMinute && currentMinute < endMinute;
  }
  return currentMinute >= startMinute || currentMinute < endMinute;
}

function getLocalMidnight(now = new Date()) {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

function computeSegmentsForMember(member, now = new Date()) {
  const startMinute = timeStringToMinutes(member.start);
  const endMinute = timeStringToMinutes(member.end);
  const base = getLocalMidnight(now);
  const activeMinutes = [];

  for (let minute = 0; minute < 1440; minute += 1) {
    const instant = new Date(base.getTime() + minute * 60_000);
    const parts = getTimePartsInZone(instant, member.timezone);
    const zoneMinute = Number(parts.hour) * 60 + Number(parts.minute);
    activeMinutes.push(isMinuteInRange(zoneMinute, startMinute, endMinute));
  }

  const segments = [];
  let segmentStart = null;

  for (let minute = 0; minute < activeMinutes.length; minute += 1) {
    const active = activeMinutes[minute];
    if (active && segmentStart === null) {
      segmentStart = minute;
    }
    if (!active && segmentStart !== null) {
      segments.push([segmentStart, minute]);
      segmentStart = null;
    }
  }

  if (segmentStart !== null) {
    if (activeMinutes[0]) {
      segments.push([segmentStart, 1440]);
    } else {
      segments.push([segmentStart, 1440]);
    }
  }

  return segments;
}

function formatSegmentLabel(start, end) {
  const endLabel = end >= 1440 ? "24:00" : formatMinuteLabel(end);
  return `${formatMinuteLabel(start)} - ${endLabel}`;
}

function formatMemberSummary(member, now = new Date()) {
  const segments = computeSegmentsForMember(member, now);

  const localWindow = segments
    .map(([start, end]) => formatSegmentLabel(start, end))
    .join(" / ");

  return `Active window ${member.start} - ${member.end} maps to your local clock as ${localWindow}.`;
}

function getInstantForLocalMinute(localMinute, now = new Date()) {
  const base = getLocalMidnight(now);
  return new Date(base.getTime() + localMinute * 60_000);
}

function formatQuerySummary(member, selectedMinute, now = new Date()) {
  if (selectedMinute === null) {
    return "--";
  }

  const instant = getInstantForLocalMinute(selectedMinute, now);
  const zoneTime = formatTimeInZone(instant, member.timezone);
  return zoneTime;
}

function renderClockReadouts(now = new Date()) {
  elements.clockReadouts.innerHTML = "";

  state.members.forEach((member) => {
    const item = document.createElement("div");
    item.className = "clock-readout";

    const currentTime = formatHourMinuteInZone(now, member.timezone);
    const pointerTime = state.selectedMinute === null
      ? "--"
      : formatHourMinuteInZone(getInstantForLocalMinute(state.selectedMinute, now), member.timezone);

    item.innerHTML = [
      `<div class="clock-readout-header">`,
      `<span class="legend-dot" style="background:${member.color}"></span>`,
      `<strong class="clock-readout-name">${member.name}</strong>`,
      `</div>`,
      `<div class="clock-readout-time"><span>Current</span><strong>${currentTime}</strong></div>`,
      `<div class="clock-readout-time"><span>Pointer</span><strong>${pointerTime}</strong></div>`,
    ].join("");

    elements.clockReadouts.appendChild(item);
  });
}

function formatMinuteLabel(totalMinutes) {
  const minutes = ((totalMinutes % 1440) + 1440) % 1440;
  const hour = Math.floor(minutes / 60);
  const minute = minutes % 60;
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

function renderClock() {
  const now = new Date();
  const localMinuteNow = now.getHours() * 60 + now.getMinutes() + now.getSeconds() / 60;

  elements.localZoneLabel.textContent = localZone;
  elements.localTimeLabel.textContent = `Now: ${hourFormatter.format(now)}`;
  elements.digitalNow.textContent = hourFormatter.format(now);

  const handAngle = minuteToAngle(localMinuteNow);
  const handEnd = polarPoint(95, handAngle);
  elements.currentHand.setAttribute("x2", handEnd.x.toFixed(2));
  elements.currentHand.setAttribute("y2", handEnd.y.toFixed(2));

  const selectedMinute = state.selectedMinute;
  if (selectedMinute === null) {
    elements.selectedTimeLabel.textContent = "Click the dial";
    elements.queryHand.style.opacity = "0";
    elements.queryHandCap.style.opacity = "0";
  } else {
    const queryAngle = minuteToAngle(selectedMinute);
    const queryEnd = polarPoint(88, queryAngle);
    elements.queryHand.setAttribute("x2", queryEnd.x.toFixed(2));
    elements.queryHand.setAttribute("y2", queryEnd.y.toFixed(2));
    elements.queryHand.style.opacity = "1";
    elements.queryHandCap.style.opacity = "1";
    elements.queryHandCap.setAttribute("cx", queryEnd.x.toFixed(2));
    elements.queryHandCap.setAttribute("cy", queryEnd.y.toFixed(2));
    elements.selectedTimeLabel.textContent = formatMinuteLabel(Math.round(selectedMinute));
  }

  elements.sectorLayer.innerHTML = "";
  elements.legend.innerHTML = "";
  renderClockReadouts(now);

  const totalRings = Math.max(state.members.length, 1);

  for (let index = 0; index < totalRings; index += 1) {
    const outerRadius = ringConfig.outerRadius - index * (ringConfig.ringWidth + ringConfig.ringGap);
    const innerRadius = outerRadius - ringConfig.ringWidth;
    const guide = document.createElementNS(svgNS, "circle");
    guide.setAttribute("r", ((innerRadius + outerRadius) / 2).toFixed(2));
    guide.setAttribute("fill", "none");
    guide.setAttribute("stroke", "rgba(30, 41, 59, 0.12)");
    guide.setAttribute("stroke-width", ringConfig.ringWidth.toString());
    elements.sectorLayer.appendChild(guide);
  }

  state.members.forEach((member, index) => {
    const outerRadius = ringConfig.outerRadius - index * (ringConfig.ringWidth + ringConfig.ringGap);
    const innerRadius = outerRadius - ringConfig.ringWidth;
    const segments = computeSegmentsForMember(member, now);

    segments.forEach(([start, end]) => {
      const path = document.createElementNS(svgNS, "path");
      path.setAttribute("d", ringArcPath(start, end, innerRadius, outerRadius));
      path.setAttribute("fill", member.color);
      path.setAttribute("fill-opacity", "0.62");
      path.setAttribute("stroke", member.color);
      path.setAttribute("stroke-opacity", "0.72");
      path.setAttribute("stroke-width", "1.4");
      path.setAttribute("filter", "url(#glow)");
      elements.sectorLayer.appendChild(path);
    });

    const legendItem = document.createElement("div");
    legendItem.className = "legend-item";
    legendItem.innerHTML = `<span class="legend-dot" style="background:${member.color}"></span><span>${member.name} · Ring ${index + 1}</span>`;
    elements.legend.appendChild(legendItem);
  });
}

function renderMembers() {
  elements.memberList.innerHTML = "";
  const now = new Date();

  state.members.forEach((member) => {
    const fragment = elements.memberItemTemplate.content.cloneNode(true);
    const root = fragment.querySelector(".member-item");
    const swatch = fragment.querySelector(".member-swatch");
    const name = fragment.querySelector(".member-name");
    const zone = fragment.querySelector(".member-zone");
    const timezoneInput = fragment.querySelector(".member-timezone");
    const startInput = fragment.querySelector(".member-start");
    const endInput = fragment.querySelector(".member-end");
    const conversion = fragment.querySelector(".member-conversion");
    const removeButton = fragment.querySelector(".danger-link");

    swatch.style.background = member.color;
    name.textContent = member.name;
    zone.textContent = `IANA time zone: ${member.timezone}`;
    timezoneInput.value = member.timezone;
    startInput.value = member.start;
    endInput.value = member.end;
    conversion.textContent = formatMemberSummary(member, now);

    timezoneInput.addEventListener("change", (event) => {
      const nextZone = event.target.value.trim();
      if (!isValidTimeZone(nextZone)) {
        event.target.setCustomValidity("Please enter a valid IANA time zone code.");
        event.target.reportValidity();
        event.target.value = member.timezone;
        return;
      }
      event.target.setCustomValidity("");
      member.timezone = nextZone;
      rerender();
    });

    startInput.addEventListener("change", (event) => {
      member.start = event.target.value;
      rerender();
    });

    endInput.addEventListener("change", (event) => {
      member.end = event.target.value;
      rerender();
    });

    removeButton.addEventListener("click", () => {
      state.members = state.members.filter((item) => item.id !== member.id);
      rerender();
    });

    elements.memberList.appendChild(root);
  });
}

function rerender() {
  renderClock();
  renderMembers();
}

function nextColor() {
  return palette[state.members.length % palette.length];
}

elements.memberForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const formData = new FormData(elements.memberForm);
  const name = String(formData.get("name")).trim();
  const timezone = String(formData.get("timezone")).trim();
  const start = String(formData.get("start"));
  const end = String(formData.get("end"));

  if (!isValidTimeZone(timezone)) {
    const timezoneInput = elements.memberForm.elements.timezone;
    timezoneInput.setCustomValidity("Please enter a valid IANA time zone code such as America/New_York.");
    timezoneInput.reportValidity();
    return;
  }

  elements.memberForm.elements.timezone.setCustomValidity("");
  state.members.push({
    id: crypto.randomUUID(),
    name,
    timezone,
    start,
    end,
    color: nextColor(),
  });
  elements.memberForm.reset();
  elements.memberForm.elements.start.value = "09:00";
  elements.memberForm.elements.end.value = "17:00";
  rerender();
});

elements.resetButton.addEventListener("click", () => {
  state.members = structuredClone(sampleMembers);
  rerender();
});

elements.clockSvg.addEventListener("click", (event) => {
  const point = elements.clockSvg.createSVGPoint();
  point.x = event.clientX;
  point.y = event.clientY;
  const transformed = point.matrixTransform(elements.clockSvg.getScreenCTM().inverse());
  const angle = Math.atan2(transformed.y, transformed.x);
  state.selectedMinute = angleToMinute(angle);
  rerender();
});

buildTimezoneOptions();
createTicks();
rerender();
setInterval(renderClock, 1000);
setInterval(renderMembers, 60_000);
