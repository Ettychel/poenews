(() => {
  const caption = document.querySelector("#drops-time-zone");
  const times = [...document.querySelectorAll(".drops-window time[datetime]")];
  const dates = times.map(time => new Date(time.dateTime));
  if (!caption || !dates.length || dates.some(date => !Number.isFinite(date.getTime()))) return;

  // Without a timeZone override, Intl uses the viewer's device time zone.
  const formatter = new Intl.DateTimeFormat("ru-RU", {
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  const labels = dates.map(date => formatter.format(date));
  for (const [index, time] of times.entries()) time.textContent = labels[index];
  caption.textContent = "Время указано в вашем часовом поясе";
})();
