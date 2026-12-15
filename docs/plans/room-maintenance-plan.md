# Kế hoạch triển khai: Bảo trì phòng khi đã có lịch đặt

Spec đã duyệt: [room-maintenance.md](../specs/room-maintenance.md)

## Dữ liệu nền

Trước triển khai, `npm run show:bookings` cho thấy ba dòng đang hoạt động: ID 1 Phòng Sen ngày `2026-12-14`, ID 2 Phòng Mai ngày `2026-12-15`, ID 3 Phòng Trúc ngày `2026-12-14`. Không có tệp DB trong workspace ban đầu; lệnh kiểm tra đã khởi tạo DB SQLite và seed ba dòng từ `server/db.js`. Kỳ kiểm thử mẫu là Phòng Mai từ `2026-12-15` đến hết `2026-12-16`; ID 2 bị ảnh hưởng, ID 1 và 3 nằm ngoài kỳ.

## Các bước

| Bước | Thay đổi | Cách kiểm chứng |
| --- | --- | --- |
| 1. Bổ sung schema tương thích | Tạo bảng `room_maintenance` nếu chưa có; thêm một kỳ mẫu chỉ khi bảng rỗng, không cập nhật/xóa bookings. | Khởi tạo DB và đối chiếu ID/số lượng/lĩnh vực dữ liệu cũ trước/sau; chạy lại khởi tạo để kiểm tra không seed lặp. |
| 2. Bảo vệ API | Trả các kỳ đang hoạt động cùng phòng; trả cờ ảnh hưởng lịch; thêm API tạo/hủy kỳ; kiểm tra bảo trì ở ngày đặt mới và ngày đích đổi lịch trước khi ghi. | Thử ngày đầu/ngày cuối, ngoài kỳ, lịch nguồn sau yêu cầu bị từ chối, và soft-cancel. |
| 3. Hiển thị cảnh báo | Hiện ngày/lý do bảo trì ở thẻ phòng, form đặt và cờ trên thẻ lịch bị ảnh hưởng; hỗ trợ chọn ngày đích khi đổi lịch. | Mở từng màn hình và tải lại; xác nhận lịch cũ còn hiển thị kèm cảnh báo. |
| 4. Kiểm chứng kết thúc | Chạy build và các phép thử API/UI tối thiểu; báo cáo HTTP/status và số liệu DB cụ thể. | Build sạch; đối chiếu tối thiểu bốn kịch bản nghiệm thu trong spec. |

## Rà soát rủi ro và xử lý

- **Mất dữ liệu lịch cũ:** không có lệnh xóa booking; việc đổi lịch hiện hữu tiếp tục dùng transaction hủy mềm + chèn lịch mới.
- **Chặn sai biên:** điều kiện so sánh dùng `>= start_date` và `<= end_date`; kiểm thử riêng ngày đầu, ngày cuối, trước và sau kỳ.
- **Chặn chỉ ở UI:** không dựa vào trạng thái nút; API đặt mới và API đổi lịch kiểm tra dữ liệu SQLite.
- **Hủy làm mất lịch sử:** chỉ cập nhật `cancelled_at` trên maintenance; không xóa kỳ hoặc booking.
- **DB cũ:** migration chỉ là `CREATE TABLE IF NOT EXISTS`; seed bảo trì chỉ chạy khi bảng mới/rỗng và không thay đổi schema/dòng booking hiện có.
- **Ngày đổi lịch bị bỏ qua:** API dùng ngày gốc nếu `date` không gửi, và ngày đã kiểm tra là đúng ngày sẽ được lưu.

## Hoàn tất

- [x] Kiểm tra schema và dữ liệu booking có sẵn.
- [x] Chốt biên ngày, cờ ảnh hưởng, hiển thị, soft-cancel và lưu trong spec.
- [x] Rà soát spec/plan trước khi triển khai.
- [x] Triển khai DB/API/UI; seed có điều kiện chỉ khi Phòng Mai tồn tại và chưa có dữ liệu bảo trì.
- [x] Build và chạy phép thử API/UI; ghi kết quả thực tế trong kết quả tác vụ.

## Kết quả kiểm chứng

| Phép thử | Trước | Sau | Đạt? |
| --- | --- | --- | --- |
| Đặt mới ngày đầu `2026-12-15` cho Phòng Mai (`roomId=3`) | Không có bản ghi mới | `POST /api/bookings` trả `409`; thông báo bảo trì | Đạt |
| Đặt mới ngày cuối `2026-12-16` cho Phòng Mai | Không có bản ghi mới | `POST /api/bookings` trả `409` | Đạt |
| Đổi giờ lịch ID 2 trong ngày bảo trì | `2026-12-15`, `14:00–15:30` | `PATCH /api/bookings/2/reschedule` trả `409`; ngày/giờ không đổi | Đạt |
| Lịch cũ còn trong CSDL | ID 1, 2, 3; 3 dòng, `cancelled_at=NULL` | Vẫn đúng ID 1, 2, 3 và 3 dòng; cờ ảnh hưởng lần lượt `false`, `true`, `false` | Đạt |
| Tải lại trang lịch | Phòng Mai / “Demo cho khách” có lịch ID 2 | Sau `page.reload()`, cả lịch và cảnh báo ảnh hưởng vẫn hiển thị | Đạt |

`npm run build` hoàn tất thành công. Giao diện được mở trên trình duyệt tích hợp: thẻ Phòng Mai có ngày/lý do bảo trì, form đặt phòng báo ngày chọn bị bảo trì, và danh sách lịch hiển thị cảnh báo cho ID 2.
