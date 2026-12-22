// Holiday hours on the server. The dates live in public/holiday-hours.js, shared with the website.
const HOLIDAYS = require('./public/holiday-hours.js');
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const dayBefore = date => new Date(Date.parse(date + 'T00:00:00Z') - 864e5).toISOString().slice(0, 10);
const hr = x => `${x % 12 || 12} ${x < 12 ? 'AM' : 'PM'}`;

// n = the store's own clock: { date: 'YYYY-MM-DD', mins, dow }. week = its regular hours, Sunday = 0.
function openNow(week, n) {
  const h = n.mins / 60;
  const today = HOLIDAYS.forKey(n.date, week[n.dow]), yesterday = HOLIDAYS.forKey(dayBefore(n.date), week[(n.dow + 6) % 7]);
  return !!(today && h >= today[0] && h < today[1]) || !!(yesterday && yesterday[1] > 24 && h < yesterday[1] - 24);
}

// Holidays only: is this order for a time the store is closed? Checks the picked time ("Fri Dec 25, 4:15 PM"),
// or now for an ASAP order. Before 5 AM counts as the night before. Returns a message, or null when it's fine.
function orderProblem(n, scheduledFor) {
  let date = n.date, mins = n.mins;
  if (scheduledFor) {
    const m = /^\w{3} ([A-Z][a-z]{2}) (\d{1,2}), (\d{1,2}):(\d{2}) (AM|PM)$/.exec(String(scheduledFor));
    const mon = m ? MONTHS.indexOf(m[1]) + 1 : 0;
    if (!mon) return null;
    const [y, nowMon] = n.date.split('-').map(Number);
    date = `${mon < nowMon ? y + 1 : y}-${String(mon).padStart(2, '0')}-${m[2].padStart(2, '0')}`;
    mins = (Number(m[3]) % 12 + (m[5] === 'PM' ? 12 : 0)) * 60 + Number(m[4]);
  }
  if (mins < 300) { date = dayBefore(date); mins += 1440; }
  if (!HOLIDAYS.has(date)) return null;
  const h = HOLIDAYS.days[date];
  if (!h) return 'We are closed that day for the holiday. Please refresh the page and pick another time.';
  return mins >= h[0] * 60 && mins < h[1] * 60 ? null : `Holiday hours that day are ${hr(h[0])} to ${hr(h[1])}. Please refresh the page and pick another time.`;
}
module.exports = { openNow, orderProblem };
