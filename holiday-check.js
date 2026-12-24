// Opening hours on the server, holidays included. The dates live in public/holiday-hours.js, shared with the website.
const HOLIDAYS = require('./public/holiday-hours.js');
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const dayBefore = date => new Date(Date.parse(date + 'T00:00:00Z') - 864e5).toISOString().slice(0, 10);
const hr = x => `${x % 12 || 12} ${x % 24 < 12 ? 'AM' : 'PM'}`;

// n = the store's own clock: { date: 'YYYY-MM-DD', mins, dow }. week = its regular hours, Sunday = 0.
// store = its id, for days when one store has its own holiday hours.
function openNow(week, n, store) {
  const h = n.mins / 60;
  const today = HOLIDAYS.forKey(n.date, week[n.dow], store), yesterday = HOLIDAYS.forKey(dayBefore(n.date), week[(n.dow + 6) % 7], store);
  return !!(today && h >= today[0] && h < today[1]) || !!(yesterday && yesterday[1] > 24 && h < yesterday[1] - 24);
}

// Can this order be made? Checks the picked time ("Fri Dec 25, 4:15 PM"), or now for an ASAP order, against the
// store's regular and holiday hours on the store's own clock. Before 5 AM counts as the night before.
// Returns a message, or null when it's fine.
function orderProblem(week, n, scheduledFor, store) {
  let date = n.date, mins = n.mins;
  const m = /^\w{3} ([A-Z][a-z]{2}) (\d{1,2}), (\d{1,2}):(\d{2}) (AM|PM)$/.exec(String(scheduledFor || ''));
  const mon = m ? MONTHS.indexOf(m[1]) + 1 : 0;
  if (mon) {
    const [y, nowMon] = n.date.split('-').map(Number);
    date = `${mon < nowMon ? y + 1 : y}-${String(mon).padStart(2, '0')}-${m[2].padStart(2, '0')}`;
    mins = (Number(m[3]) % 12 + (m[5] === 'PM' ? 12 : 0)) * 60 + Number(m[4]);
    // Times are offered for today and tomorrow (tomorrow night can run past midnight), so anything else is an old page
    const ahead = (Date.parse(date + 'T00:00:00Z') - Date.parse(n.date + 'T00:00:00Z')) / 60000 + mins - n.mins;
    if (!(ahead >= -5 && ahead < 3000)) return 'That time has already passed. Please pick a new time under When.';
  }
  if (mins < 300) { date = dayBefore(date); mins += 1440; }
  const holiday = HOLIDAYS.has(date), h = HOLIDAYS.forKey(date, week[new Date(date + 'T00:00:00Z').getUTCDay()], store);
  if (h && mins >= h[0] * 60 && mins < h[1] * 60) return null;
  if (!mon) return 'This store is closed right now. Please pick a time under When, or refresh the page.';
  if (!h) return 'We are closed that day for the holiday. Please refresh the page and pick another time.';
  return `${holiday ? 'Holiday hours' : 'Our hours'} that day are ${hr(h[0])} to ${hr(h[1])}. Please refresh the page and pick another time.`;
}

// Table reservations: only holidays can get in the way. Returns a message, or null when it's fine.
function holidayProblem(date, mins, store) {
  if (!HOLIDAYS.has(date)) return null;
  const h = HOLIDAYS.forKey(date, null, store);
  if (!h) return 'We are closed that day for the holiday. Please refresh the page and pick another time.';
  return mins >= h[0] * 60 && mins < h[1] * 60 ? null : `Holiday hours that day are ${hr(h[0])} to ${hr(h[1])}. Please refresh the page and pick another time.`;
}
module.exports = { openNow, orderProblem, holidayProblem };
