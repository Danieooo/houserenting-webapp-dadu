# Dadu Phase 3 — lập hóa đơn và thu tiền

## Cập nhật thư mục Phase 2.1 trên Mac (không cần đổi tài khoản)

Nếu đã giải nén bản đầy đủ Phase 2.1, tải `dadu-update-3.cjs` vào Downloads. Dừng Dadu bằng Control+C, đợi PostgreSQL dừng. Sao lưu thư mục nếu có dữ liệu cần giữ. Tại Terminal trong thư mục **Phase 2.1 cũ** có `start-local.sh`, chạy:

```bash
node ~/Downloads/dadu-update-3.cjs
```

Nếu thấy “Đã cập nhật Phase 3” hoặc “Đã có Phase 3”, chạy `bash start-local.sh`. Mở http://127.0.0.1:5173/invoices, tải lại trang và đăng nhập lại với tài khoản local cũ. Không chạy bằng sudo. Nếu tên tệp tải khác, gõ `node ` rồi kéo tệp vào Terminal.

Công cụ không cần Internet, kiểm tra nội dung tệp trước khi ghi, lưu bản gốc các tệp thay đổi trong `.dadu-before-3-*`, không cập nhật database, thư viện, mật khẩu hoặc cấu hình. Đây là sao lưu mã, không phải sao lưu database. Nếu báo sai phiên bản hoặc tệp khác bản gốc, không ép ghi đè. Giữ nguyên thư mục cũ và thử bản đầy đủ trong thư mục mới. Nếu tải từ giao diện tự mở tệp văn bản, dùng Save As và giữ đuôi .cjs.

## Cài mới từ Dadu-Phase3.zip

Giải nén vào thư mục riêng, không chép `.env`, `.dadu-local` hoặc `node_modules` từ bản khác. Dùng Node.js 22, npm, có mạng khi cài lần đầu. Trong Terminal gõ `cd `, kéo thư mục chứa `start-local.sh` vào và Enter. Chạy `bash start-local.sh`. Không chạy hai bản cùng lúc. Dùng http://127.0.0.1:5173, `local@dadu.test`, mật khẩu dòng thứ hai của `.dadu-local/login.txt` trong thư mục **mới**. Trên Mac, tab mới cùng thư mục: `sed -n '2p' .dadu-local/login.txt | tr -d '\r\n' | pbcopy` rồi dán mật khẩu, không chia sẻ tệp. Dừng bằng Ctrl+C. Cài mới tạo dữ liệu mẫu và mật khẩu riêng.

## Review

- Bản HTML mẫu riêng: mở bằng Chrome. Dữ liệu chỉ nằm trong bộ nhớ, không đồng bộ. Tháng 6/2026, chọn Tạo hàng loạt. Nhập chỉ số mới phòng 102: điện 700, nước 55; phòng 104: điện 580, nước 46. Xem trước: tổng 7.835.000 ₫; phòng 102 có cảnh báo. Sửa lại hoặc tạo. Thu thêm 400.000 ₫ ở phòng 101, còn thu 1.120.000 ₫. Tải lại để đặt lại. Chỉ mô phỏng chức năng chính; dùng bản local để kiểm tra lưu dữ liệu và đối soát giữa các tab.
- Dữ liệu local phụ thuộc từng máy, không nhất thiết giống HTML. Chọn kỳ, bỏ chọn phòng chưa ghi số; phòng đã có hóa đơn hoặc cần khôi phục được báo riêng. Nếu không phát sinh, dùng “Giữ chỉ số cũ cho ô trống” cho từng phòng. Nháp theo kỳ chỉ còn khi chưa đóng hộp thoại. Chi phí trong kỳ khác số còn thu vì có đối soát công nợ. Nếu dữ liệu thay đổi sau xem trước, kiểm tra lại rồi xác nhận. Không cộng số còn thu giữa nhiều kỳ của cùng khách.
- Cảnh báo khi mức dùng ít nhất gấp đôi và tăng ít nhất 10 kWh hoặc 2 m³ so với tháng liền trước, chỉ khi cùng khách đứng tên, kỳ trước đủ số ngày trong tháng và mức dùng trước lớn hơn 0. Cảnh báo không chặn tạo. Hóa đơn hàng loạt vẫn tính cả tháng; kỳ lẻ cần kiểm tra và điều chỉnh trên chi tiết.
- Tìm phòng hoặc tên khách không dấu. Thu tiền / Thu thêm ở danh sách dùng cùng cơ chế với chi tiết; nhập số thu lần này. Thu trước, điều chỉnh và lịch sử ở trang chi tiết. Từ Phòng → Chi tiết → Thêm khách ở ghép, kiểm tra phòng đã chọn và người đại diện cũ.

## Xác minh và phạm vi

Không có migration mới so với 2.1. Frontend và backend nên cập nhật cùng nhau. `POST /api/invoices/bulk-preview` trả về kế hoạch; `/bulk-create` nhận lại dữ liệu, roomIds và version để tính và kiểm tra trước khi ghi. API cũ không có roomIds/version vẫn hỗ trợ ứng dụng 2.1, không áp dụng bước xem trước bắt buộc cho client cũ.

Kiểm thử Linux ARM64, Node 22: production build, 21 ca unit và kiểm tra QR/liên hệ, 25 ca API + 2 luồng Chromium/Express/PostgreSQL riêng, 11 ca giao diện Chromium với API giả lập. HTML đã thử ở 320, 390, 768, 1024, 1440 px. Không triển khai production, không chạy trực tiếp macOS, không kiểm thử dịch vụ thật. Xem thêm docs/PHASE2.1.md về sao lưu, giới hạn và chuẩn bị staging.
