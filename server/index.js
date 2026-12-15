import {createServer} from 'node:http';
import {db} from './db.js';

const send = (response, status, body) => {
  response.writeHead(status, {'content-type': 'application/json; charset=utf-8'});
  response.end(JSON.stringify(body));
};

const readJson = async (request) => {
  let raw = '';
  for await (const chunk of request) raw += chunk;
  return JSON.parse(raw);
};

const isISODate = (value) => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
};

const findMaintenance = (roomId, date) => db.prepare(`
  SELECT id, room_id AS roomId, start_date AS startDate, end_date AS endDate, reason
  FROM room_maintenance
  WHERE room_id = ? AND cancelled_at IS NULL AND start_date <= ? AND end_date >= ?
  ORDER BY start_date
`).get(roomId, date, date);

const BOOKING_SELECT = `
  SELECT b.id, b.room_id AS roomId, r.name AS roomName, b.owner, b.title,
         b.date, b.start_time AS startTime, b.end_time AS endTime,
         EXISTS (
           SELECT 1 FROM room_maintenance m
           WHERE m.room_id = b.room_id AND m.cancelled_at IS NULL
             AND m.start_date <= b.date AND m.end_date >= b.date
         ) AS maintenanceAffected
  FROM bookings b
  JOIN rooms r ON r.id = b.room_id
`;

createServer(async (request, response) => {
  const url = new URL(request.url, 'http://localhost');
  if (request.method === 'GET' && url.pathname === '/api/rooms') {
    const activeMaintenance = db.prepare(`
      SELECT id, room_id AS roomId, start_date AS startDate, end_date AS endDate, reason
      FROM room_maintenance WHERE room_id = ? AND cancelled_at IS NULL
      ORDER BY start_date
    `);
    const rooms = db.prepare('SELECT * FROM rooms').all().map((room) => ({
      ...room,
      maintenance: activeMaintenance.all(room.id),
    }));
    return send(response, 200, rooms);
  }
  if (request.method === 'GET' && url.pathname === '/api/bookings') {
    const owner = url.searchParams.get('owner');
    const baseQuery = `${BOOKING_SELECT} WHERE b.cancelled_at IS NULL`;
    const rows = owner
      ? db.prepare(`${baseQuery} AND b.owner = ? ORDER BY b.date ASC, b.start_time ASC`).all(owner)
      : db.prepare(`${baseQuery} ORDER BY b.date ASC, b.start_time ASC`).all();
    return send(response, 200, rows.map((row) => ({
      ...row,
      maintenanceAffected: Boolean(row.maintenanceAffected),
    })));
  }
  if (request.method === 'POST' && url.pathname === '/api/bookings') {
    let body;
    try {
      body = await readJson(request);
    } catch {
      return send(response, 400, {error: 'Thông tin chưa hợp lệ'});
    }
    const {roomId, owner, title, date, startTime, endTime} = body || {};
    if (!roomId || !owner || !title || !isISODate(date) || !startTime || !endTime || endTime <= startTime) {
      return send(response, 400, {error: 'Thông tin chưa hợp lệ'});
    }
    const maintenance = findMaintenance(roomId, date);
    if (maintenance) {
      return send(response, 409, {error: 'Không thể đặt phòng trong thời gian bảo trì', maintenance});
    }
    const clash = db
      .prepare('SELECT id FROM bookings WHERE room_id = ? AND date = ? AND cancelled_at IS NULL AND start_time < ? AND end_time > ?')
      .get(roomId, date, endTime, startTime);
    if (clash) return send(response, 409, {error: 'Phòng đã có người đặt trong giờ này'});
    db.prepare('INSERT INTO bookings (room_id, owner, title, date, start_time, end_time) VALUES (?, ?, ?, ?, ?, ?)').run(
      roomId, owner, title, date, startTime, endTime,
    );
    return send(response, 201, {ok: true});
  }
  if (request.method === 'POST' && url.pathname === '/api/maintenance') {
    let body;
    try {
      body = await readJson(request);
    } catch {
      return send(response, 400, {error: 'Thông tin chưa hợp lệ'});
    }
    const {roomId, startDate, endDate, reason} = body || {};
    if (!roomId || !isISODate(startDate) || !isISODate(endDate) || startDate > endDate ||
      typeof reason !== 'string' || !reason.trim()) {
      return send(response, 400, {error: 'Thông tin bảo trì chưa hợp lệ'});
    }
    const room = db.prepare('SELECT id FROM rooms WHERE id = ?').get(roomId);
    if (!room) return send(response, 404, {error: 'Không tìm thấy phòng'});
    const result = db.prepare(`
      INSERT INTO room_maintenance (room_id, start_date, end_date, reason)
      VALUES (?, ?, ?, ?)
    `).run(roomId, startDate, endDate, reason.trim());
    return send(response, 201, {
      id: Number(result.lastInsertRowid), roomId, startDate, endDate, reason: reason.trim(),
    });
  }
  const maintenanceCancelMatch = url.pathname.match(/^\/api\/maintenance\/(\d+)\/cancel$/);
  if (request.method === 'PATCH' && maintenanceCancelMatch) {
    const result = db.prepare(`
      UPDATE room_maintenance SET cancelled_at = ?
      WHERE id = ? AND cancelled_at IS NULL
    `).run(new Date().toISOString(), Number(maintenanceCancelMatch[1]));
    if (result.changes === 0) {
      return send(response, 404, {error: 'Không tìm thấy đợt bảo trì đang hoạt động'});
    }
    return send(response, 200, {ok: true});
  }
  const cancelMatch = url.pathname.match(/^\/api\/bookings\/(\d+)\/cancel$/);
  if (request.method === 'PATCH' && cancelMatch) {
    const id = Number(cancelMatch[1]);
    const result = db
      .prepare('UPDATE bookings SET cancelled_at = ? WHERE id = ? AND cancelled_at IS NULL')
      .run(new Date().toISOString(), id);
    if (result.changes === 0) {
      return send(response, 404, {error: 'Không tìm thấy'});
    }
    return send(response, 200, {ok: true});
  }
  const rescheduleMatch = url.pathname.match(/^\/api\/bookings\/(\d+)\/reschedule$/);
  if (request.method === 'PATCH' && rescheduleMatch) {
    const id = Number(rescheduleMatch[1]);
    let body;
    try {
      body = await readJson(request);
    } catch {
      return send(response, 400, {error: 'Thông tin chưa hợp lệ'});
    }
    const {startTime, endTime, date} = body || {};
    if (!startTime || !endTime || endTime <= startTime || (date !== undefined && !isISODate(date))) {
      return send(response, 400, {error: 'Thông tin chưa hợp lệ'});
    }
    const existing = db
      .prepare('SELECT id, room_id, owner, title, date FROM bookings WHERE id = ? AND cancelled_at IS NULL')
      .get(id);
    if (!existing) {
      return send(response, 404, {error: 'Không tìm thấy'});
    }
    const targetDate = date || existing.date;
    const maintenance = findMaintenance(existing.room_id, targetDate);
    if (maintenance) {
      return send(response, 409, {error: 'Không thể đổi lịch vào thời gian bảo trì', maintenance});
    }
    const clash = db
      .prepare('SELECT id FROM bookings WHERE room_id = ? AND date = ? AND cancelled_at IS NULL AND id != ? AND start_time < ? AND end_time > ?')
      .get(existing.room_id, targetDate, id, endTime, startTime);
    if (clash) {
      return send(response, 409, {error: 'Phòng đã có người đặt trong giờ này'});
    }
    let newId;
    db.exec('BEGIN');
    try {
      const updated = db
        .prepare('UPDATE bookings SET cancelled_at = ? WHERE id = ? AND cancelled_at IS NULL')
        .run(new Date().toISOString(), id);
      if (updated.changes === 0) {
        db.exec('ROLLBACK');
        return send(response, 404, {error: 'Không tìm thấy'});
      }
      const inserted = db
        .prepare('INSERT INTO bookings (room_id, owner, title, date, start_time, end_time) VALUES (?, ?, ?, ?, ?, ?)')
        .run(existing.room_id, existing.owner, existing.title, targetDate, startTime, endTime);
      newId = Number(inserted.lastInsertRowid);
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
    const booking = db.prepare(`${BOOKING_SELECT} WHERE b.id = ?`).get(newId);
    booking.maintenanceAffected = Boolean(booking.maintenanceAffected);
    return send(response, 200, {ok: true, booking});
  }
  return send(response, 404, {error: 'Không tìm thấy'});
}).listen(5191, () => console.log('API: http://localhost:5191'));
