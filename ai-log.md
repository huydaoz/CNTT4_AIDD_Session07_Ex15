# Nhật ký giao việc

## 1. Lời giao đã dùng

| Lần | Lời giao  | Agent trả về gì | Bạn kiểm thế nào |
|---|---|---|---|
| 1 | “Hãy thực hiện bài tập **"Bảo trì phòng khi đã có lịch đặt"** trên dự án `starter-booking-app` theo đúng quy tắc nghiệp vụ và trình tự các bước dưới đây. Luôn kiểm tra cấu trúc code, CSDL hiện có và dữ liệu lịch đặt sẵn có trong repo trước khi thiết kế và sửa mã.” Toàn văn yêu cầu chi tiết ở phần bên dưới. | Đọc cấu trúc và SQLite; tạo spec/plan; thêm schema/API/UI bảo trì; giữ lịch cũ và tạo cảnh báo ảnh hưởng; chạy build, thử API và tải lại giao diện. | Đối chiếu 3 lịch trước/sau; gọi API đặt mới và đổi lịch ở ngày bảo trì; xem giao diện phòng/form/lịch; chạy `npm run build`. |

### Toàn văn yêu cầu chi tiết 

```text
### Quy tắc nghiệp vụ bắt buộc
1. **Không mất dữ liệu cũ:** Không xóa dòng lịch đặt hay bản ghi sẵn có; cơ sở dữ liệu hiện tại phải tiếp tục dùng được (nếu có migration/schema thay đổi thì tương thích ngược hoặc giữ nguyên dữ liệu cũ).
2. **Chặn ở phía máy chủ (Server-side enforcement):** Khi phòng đang trong khoảng bảo trì, từ chối tạo lịch đặt mới và từ chối đổi giờ / dời lịch vào khung/ngày bảo trì ngay tại tầng backend/API/service (không chỉ chặn ở giao diện).
3. **Ngoài phạm vi:** Không làm đăng nhập, đăng ký, phân quyền hay vai trò quản trị.

### Các bước cần thực hiện & đầu ra yêu cầu

#### Bước 1: Hỏi – Đáp & Chốt quy tắc nghiệp vụ
- Liệt kê các câu hỏi làm rõ nghiệp vụ và trả lời dứt khoát từng câu, trong đó bắt buộc chốt rõ 4 điểm sau:
  1. Ngày đầu và ngày cuối của đợt bảo trì có tính không? (quy ước bao hàm biên đầu/cuối hay nửa mở, cách so sánh ngày/giờ rõ ràng).
  2. Lịch đặt đã có sẵn trong khoảng bảo trì xử lý thế nào? (giữ nguyên bản ghi không xóa; gắn cờ/trạng thái cảnh báo hoặc đánh dấu bị ảnh hưởng/cần xử lý ra sao để không mất dữ liệu).
  3. Người đặt / người xem lịch biết đợt bảo trì và ảnh hưởng bằng cách nào? (hiển thị trên giao diện danh sách/chi tiết phòng, lịch đặt, badge/cảnh báo trạng thái).
  4. Hủy đợt bảo trì thì sao? (cách hủy/vô hiệu hóa đợt bảo trì không xóa lịch sử nếu cần, mở lại việc nhận đặt mới/đổi giờ, và cập nhật trạng thái hiển thị liên quan thế nào).

#### Bước 2: Viết Spec và Plan
- Tạo file đặc tả tại `docs/specs/room-maintenance.md` (nếu thư mục chưa có thì tạo mới), mô tả rõ: phạm vi, quy tắc biên ngày đầu/ngày cuối, cách xử lý lịch đặt đã có, quy tắc chặn ở máy chủ khi đặt mới/đổi giờ, hành vi khi hủy bảo trì, luồng dữ liệu/CSDL, API và tiêu chí nghiệm thu.
- Tạo file kế hoạch triển khai tương ứng (ví dụ `docs/plans/room-maintenance-plan.md` hoặc đúng chuẩn thư mục kế hoạch của repo — ghi rõ đường dẫn), chia thành các bước làm nhỏ, kiểm chứng được, bám sát dữ liệu có sẵn.

#### Bước 3: Duyệt và sửa Spec + Plan
- Tự rà soát spec và plan vừa viết để tìm chỗ hở, mâu thuẫn, thiếu edge-case hoặc rủi ro đụng vào dữ liệu cũ.
- Chỉnh sửa trực tiếp `docs/specs/room-maintenance.md` và file plan cho chặt chẽ, nhất quán, rồi tóm tắt các điểm đã sửa.

#### Bước 4: Triển khai trên dữ liệu đã có sẵn vài lịch
- Kiểm tra dữ liệu hiện có trong `starter-booking-app`; nếu chưa có sẵn vài lịch đặt mẫu (bao gồm cả lịch nằm trong khoảng bảo trì dự kiến và lịch ngoài khoảng bảo trì), hãy chuẩn bị/seed dữ liệu mẫu an toàn mà không làm hỏng CSDL hiện có.
- Triển khai code backend + frontend theo plan đã duyệt, đảm bảo chặn đặt mới và chặn đổi giờ vào ngày/khoảng bảo trì ở phía máy chủ, không làm đăng nhập/phân quyền.

#### Bước 5: Chứng minh bằng phép thử (tối thiểu 4 phép thử)
- Thực hiện kiểm thử thực tế (hoặc chạy kiểm thử tự động/API + UI kèm bằng chứng cụ thể) và lập bảng kết quả gồm ít nhất 4 phép thử sau (có thể bổ sung thêm phép thử hủy bảo trì / đặt ngoài ngày bảo trì):

| Phép thử | Trước | Sau | Đạt? |
|---|---|---|---|
| Đặt mới đúng ngày đầu bảo trì | Backend chưa có kiểm tra bảo trì; yêu cầu `2026-12-15`, `16:00–17:00` không đụng lịch ID 2 (`14:00–15:30`) | `POST /api/bookings` trả HTTP `409`, không tạo lịch mới | Đạt |
| Đặt mới đúng ngày cuối bảo trì | Backend chưa có kiểm tra bảo trì cho ngày `2026-12-16` | `POST /api/bookings` trả HTTP `409` | Đạt |
| Đổi giờ lịch trong ngày bảo trì | Lịch ID 2: `2026-12-15`, `14:00–15:30`; logic cũ không kiểm tra bảo trì | `PATCH /api/bookings/2/reschedule` gửi `16:00–17:00` trả HTTP `409`; lịch ID 2 vẫn `14:00–15:30` | Đạt |
| Lịch đã có vẫn còn trong dữ liệu | ID 1, 2, 3; cả 3 có `cancelled_at=NULL` | Vẫn đủ ID 1, 2, 3; ngày/giờ không đổi; `maintenanceAffected`: ID 1=`false`, ID 2=`true`, ID 3=`false` | Đạt |
| Tải lại trang | Lịch ID 2 hiển thị trong danh sách | Sau `page.reload()`, lịch “Demo cho khách” và cảnh báo bảo trì vẫn hiển thị | Đạt |

Kiểm thử bổ sung: ngày đầu và ngày cuối đều bị chặn; API trả lỗi tiếng Việt trên form; `npm run build` và `node --check` cho backend hoàn tất thành công.

### Phong cách trình bày
- Trình bày rõ ràng, súc tích, có cấu trúc theo từng bước; ưu tiên bảng biểu và bullet dễ đọc.
- Nêu cụ thể tên file, endpoint/hàm/bảng dữ liệu và giá trị thực tế ở cột Trước / Sau thay vì ghi chung chung.
- Cuối câu trả lời, liệt kê danh sách đầy đủ các file đã tạo hoặc chỉnh sửa.
```

## 2. Quyết định đã chốt

| Tình huống | Bạn chọn | Lý do |
|---|---|---|
| Biên ngày bảo trì | Bao gồm cả ngày đầu và ngày cuối; so sánh `YYYY-MM-DD`; bảo trì cả ngày. | Tránh nhập nhằng về biên thời gian và phù hợp dữ liệu booking lưu theo ngày. |
| Lịch đặt cũ bị ảnh hưởng | Giữ nguyên dòng; API trả `maintenanceAffected`; giao diện hiển thị cảnh báo; không tự hủy/dời. | Bảo toàn lịch sử và để người dùng chủ động xử lý. |
| Đặt mới/đổi lịch | Backend kiểm tra ngày đích; trả HTTP `409` nếu nằm trong kỳ bảo trì. | Không thể bỏ qua quy tắc bằng cách gọi API trực tiếp. |
| Hủy đợt bảo trì | Ghi `cancelled_at`, không xóa; lịch bị hủy không còn chặn đặt/đổi hoặc tạo cảnh báo. | Giữ lịch sử bảo trì và mở lại phòng mà không sửa lịch đặt cũ. |
| Kỳ mẫu để kiểm thử | Phòng Mai, `2026-12-15` đến hết `2026-12-16`. | Dữ liệu ban đầu có booking ID 2 của Phòng Mai ngày `2026-12-15`; ID 1 và 3 ở ngoài kỳ nên kiểm tra được cả hai trường hợp. |

## 3. Một chỗ agent làm lệch, làm thiếu hoặc tự đoán

- **Lệch gì:** Đề không cho ngày/kỳ bảo trì cụ thể. Agent tự chọn kỳ mẫu `2026-12-15`–`2026-12-16` cho Phòng Mai để dùng lịch ID 2 làm lịch bị ảnh hưởng và lịch ID 1/3 làm lịch ngoài kỳ.
- **Phát hiện bằng cách nào:** Đối chiếu seed trong `server/db.js` và kết quả `npm run show:bookings` trước khi thiết kế.
- **Đã xử lý và kiểm lại ra sao:** Ghi kỳ mẫu và lý do rõ trong spec/plan; seed chỉ khi bảng bảo trì rỗng và Phòng Mai tồn tại. API trả `409` cho đặt mới ở cả hai biên; đổi lịch lịch ID 2 bị từ chối, còn ba booking cũ vẫn nguyên ID/ngày/giờ/trạng thái. Đã kiểm tra cờ ảnh hưởng: ID 1=`false`, ID 2=`true`, ID 3=`false`; tải lại trang vẫn thấy lịch và cảnh báo. `npm run build` thành công.




