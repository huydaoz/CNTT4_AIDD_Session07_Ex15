import {useEffect, useState} from 'react';
import {formatDate} from './date.js';

const empty = {roomId: '1', owner: 'Nam', title: '', date: '2026-12-16', startTime: '09:00', endTime: '10:00'};

export default function BookingForm({initialRoomId}) {
  const [rooms, setRooms] = useState([]);
  const [form, setForm] = useState({...empty, roomId: initialRoomId ? String(initialRoomId) : empty.roomId});
  const [message, setMessage] = useState('');
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    fetch('/api/rooms')
      .then((response) => {
        if (!response.ok) throw new Error('Không tải được danh sách phòng');
        return response.json();
      })
      .then(setRooms)
      .catch((error) => setLoadError(error.message));
  }, []);

  const field = (name) => ({value: form[name], onChange: (event) => setForm({...form, [name]: event.target.value})});
  const selectedRoom = rooms.find((room) => String(room.id) === form.roomId);
  const maintenancePeriods = selectedRoom?.maintenance || [];

  const submit = async (event) => {
    event.preventDefault();
    try {
      const response = await fetch('/api/bookings', {
        method: 'POST',
        headers: {'content-type': 'application/json'},
        body: JSON.stringify(form),
      });
      const result = await response.json();
      setMessage(response.ok ? 'Đã đặt phòng' : result.error);
    } catch {
      setMessage('Không thể kết nối máy chủ để đặt phòng.');
    }
  };

  return (
    <form onSubmit={submit}>
      {loadError && <p className="error-text">{loadError}</p>}
      <label>Phòng <select {...field('roomId')}>{rooms.map((room) => <option key={room.id} value={room.id}>{room.name}</option>)}</select></label>
      <label>Nội dung <input {...field('title')} /></label>
      <label>Ngày <input type="date" {...field('date')} /></label>
      {maintenancePeriods.map((period) => {
        const dateIsUnderMaintenance = form.date >= period.startDate && form.date <= period.endDate;
        return (
          <p key={period.id} className={dateIsUnderMaintenance ? 'maintenance-alert' : 'maintenance-note'}>
            {dateIsUnderMaintenance ? 'Ngày đã chọn nằm trong thời gian bảo trì' : 'Lịch bảo trì'}
            : {formatDate(period.startDate)}–{formatDate(period.endDate)} · {period.reason}
          </p>
        );
      })}
      <label>Từ <input type="time" {...field('startTime')} /></label>
      <label>Đến <input type="time" {...field('endTime')} /></label>
      <button>Đặt phòng</button>
      {message && <p className={message === 'Đã đặt phòng' ? 'success-text' : 'error-text'}>{message}</p>}
    </form>
  );
}
