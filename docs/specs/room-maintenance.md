# Đặc tả: Bảo trì phòng khi đã có lịch đặt

## Hỏi – đáp và quyết định nghiệp vụ

| Câu hỏi | Quyết định |
| --- | --- |
| Ngày đầu và ngày cuối có tính không? | Có. Ngày bảo trì là ngày lịch trọn vẹn; `start_date` và `end_date` đều bao hàm. Ngày đặt được so sánh theo chuỗi ISO `YYYY-MM-DD`: `start_date <= booking.date <= end_date`. |
| Lịch đặt có sẵn trong khoảng bảo trì xử lý thế nào? | Không xóa, không tự hủy và không tự đổi giờ bất kỳ lịch nào. Lịch chưa hủy được đánh dấu `maintenanceAffected: true` trong API/lịch đặt, kèm cảnh báo giao diện để người dùng chủ động xử lý. Lịch đã hủy tiếp tục bị ẩn như hiện tại. |
| Người dùng nhận biết bảo trì và ảnh hưởng ra sao? | Danh sách phòng hiển thị nhãn/cảnh báo kèm khoảng ngày và lý do. Màn hình đặt phòng nhắc lịch bảo trì của phòng đã chọn. Lịch nằm trong kỳ bảo trì có nhãn “Bị ảnh hưởng bởi bảo trì” cùng lời nhắc. API cung cấp dữ liệu; giao diện chỉ giúp thông báo, không thay thế kiểm tra máy chủ. |
| Hủy bảo trì thì sao? | Ghi `cancelled_at`, không xóa dòng bảo trì. Từ thời điểm hủy, lịch đó không chặn đặt mới/đổi lịch và không còn được dùng để đánh dấu lịch đặt bị ảnh hưởng. Bản ghi lịch đặt cũ không bị sửa; cảnh báo liên quan biến mất sau khi tải lại dữ liệu. |
| Bảo trì áp dụng theo khung giờ hay cả ngày? | Cả ngày, không có giờ bắt đầu/kết thúc. Vì vậy mọi giờ trong ngày thuộc kỳ bảo trì đều bị chặn. |
| Có tự động xóa hoặc dời các lịch bị ảnh hưởng không? | Không. Người dùng phải tự đổi lịch hoặc hủy lịch qua luồng hiện có; đổi lịch vẫn giữ dòng cũ với `cancelled_at` và tạo dòng mới. |

## Phạm vi

- Thêm dữ liệu kỳ bảo trì theo phòng, ngày bắt đầu/kết thúc bao hàm và lý do.
- Chặn ở backend việc tạo đặt phòng hoặc đổi ngày/giờ vào ngày bảo trì còn hiệu lực.
- Công khai thông tin bảo trì và lịch bị ảnh hưởng trên API và giao diện hiện có.
- Hủy bảo trì theo kiểu mềm, không đăng nhập, phân quyền hay vai trò quản trị.
- Không thay đổi cách hủy lịch đặt hoặc quy tắc xung đột lịch ngoài phần kiểm tra bảo trì.

## Dữ liệu hiện có và an toàn dữ liệu

`server/db.js` khởi tạo SQLite tại `server/data.db` và hiện có ba lịch:

| ID | Phòng | Ngày | Nội dung |
| --- | --- | --- | --- |
| 1 | Phòng Sen | 2026-12-14 | Họp nhóm tuần |
| 2 | Phòng Mai | 2026-12-15 | Demo cho khách |
| 3 | Phòng Trúc | 2026-12-14 | Phỏng vấn |

Không có migration nào xóa/sửa lịch đặt. Tạo bảng `room_maintenance` bằng `CREATE TABLE IF NOT EXISTS`; chỉ bổ sung một kỳ mẫu nếu phòng ID 3 (Phòng Mai) tồn tại và bảng bảo trì chưa có dữ liệu: Phòng Mai, 2026-12-15 đến 2026-12-16, lý do “Bảo trì thiết bị”. Như vậy lịch ID 2 là lịch có sẵn bị ảnh hưởng, còn ID 1 và 3 ở ngoài kỳ bảo trì. Dữ liệu mẫu chỉ được thêm khi chưa có kỳ bảo trì, không ghi đè các bản ghi hiện hữu.

Schema dự kiến:

```sql
room_maintenance(
  id INTEGER PRIMARY KEY,
  room_id INTEGER NOT NULL REFERENCES rooms(id),
  start_date TEXT NOT NULL,
  end_date TEXT NOT NULL,
  reason TEXT NOT NULL,
  cancelled_at TEXT
)
```

## Quy tắc kiểm tra

- Ngày phải là ngày ISO hợp lệ `YYYY-MM-DD`; `start_date <= end_date`.
- Kỳ được xem là đang hoạt động khi `cancelled_at IS NULL`.
- Kỳ có hiệu lực với lịch ngày `D` khi `start_date <= D AND D <= end_date`.
- Trùng bảo trì trả HTTP `409` và thông báo tiếng Việt; kiểm tra này chạy trong API trước mọi thao tác ghi.
- Đặt mới kiểm tra phòng/ngày yêu cầu.
- Đổi lịch cho phép gửi ngày mới (nếu bỏ qua thì giữ ngày cũ), kiểm tra bảo trì theo ngày đích trước khi hủy lịch cũ/tạo lịch mới. Nếu bị chặn, lịch gốc vẫn nguyên trạng.
- Bảo trì không làm thay đổi API lưu ngày hoặc dữ liệu đang có; DB/API vẫn dùng `YYYY-MM-DD`.

## API và luồng dữ liệu

| Endpoint | Hành vi |
| --- | --- |
| `GET /api/rooms` | Trả mỗi phòng kèm các kỳ bảo trì còn hiệu lực. |
| `GET /api/bookings` | Giữ bộ lọc lịch chưa hủy; thêm boolean `maintenanceAffected` cho từng lịch. |
| `POST /api/bookings` | Từ chối bằng `409` nếu phòng/ngày nằm trong kỳ bảo trì; nếu không, giữ quy tắc xung đột hiện tại. |
| `PATCH /api/bookings/:id/reschedule` | Nhận `startTime`, `endTime`, tùy chọn `date`; kiểm tra bảo trì ở ngày đích trước khi đổi lịch nguyên tử. |
| `POST /api/maintenance` | Tạo kỳ bảo trì (`roomId`, `startDate`, `endDate`, `reason`), xác thực phòng/ngày. Không yêu cầu auth/role. |
| `PATCH /api/maintenance/:id/cancel` | Đặt `cancelled_at`; trả `404` nếu không tìm thấy kỳ đang hoạt động. |

Giao diện đọc dữ liệu qua API hiện hữu, hiển thị cảnh báo và vẫn gửi yêu cầu đặt/đổi lịch; quyết định cho phép hay từ chối luôn thuộc backend.

## Tiêu chí nghiệm thu

1. Đặt mới đúng ngày đầu hoặc ngày cuối của kỳ đang hoạt động nhận `409`; ngày trước/sau kỳ không bị chặn bởi kỳ đó.
2. Đổi lịch vào bất kỳ ngày nào trong kỳ nhận `409`, giữ nguyên lịch nguồn.
3. Các lịch cũ còn nguyên số dòng, ID và trường; lịch trong kỳ được đánh dấu, lịch ngoài kỳ không bị đánh dấu.
4. Hủy kỳ bảo trì không xóa kỳ/lịch đặt; đặt/đổi lịch sau đó không còn bị kỳ đó chặn.
5. Giao diện phòng, đặt phòng và lịch đặt hiển thị đúng cảnh báo; tải lại vẫn thấy dữ liệu nhất quán.
6. Build thành công; các phép thử API gồm chặn đặt mới, chặn đổi lịch, lưu giữ lịch cũ và tải lại.

## Tự rà soát spec

- Đã loại bỏ nhập nhằng giữa khoảng ngày bao hàm và khoảng thời gian nửa mở: hai biên đều bao hàm, áp dụng cả ngày.
- Đã làm rõ lịch đang tồn tại chỉ được gắn cờ suy ra từ dữ liệu bảo trì, không thêm trạng thái phá vỡ hay cập nhật dữ liệu lịch cũ.
- Đã xác định kiểm tra đổi lịch dựa trên ngày đích và phải xảy ra trước giao dịch hủy/thêm, tránh làm mất lịch nếu bị chặn.
- Đã giới hạn seed theo điều kiện bảng bảo trì rỗng; khởi động lại không chèn lặp/ghi đè.
- Đã quy định hủy bảo trì là soft-cancel và làm mất hiệu lực cả với chặn đặt lẫn cờ ảnh hưởng.
