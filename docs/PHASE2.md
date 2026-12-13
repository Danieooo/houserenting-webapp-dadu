# Dadu · Phase 2 — Báo cáo kiểm thử và sửa lỗi

Bản này cập nhật mã nguồn sau khi duyệt giao diện. Không phải bản triển khai production. Không sửa số liệu của các hóa đơn đã phát hành.

## Đã kiểm tra

- **Thanh toán:** số nhập là tổng khách đã trả cho hóa đơn, không phải số cộng thêm. Nhập 0 để hủy. Doanh thu tính theo tháng hóa đơn, bao gồm cả thu một phần; không phải báo cáo dòng tiền theo ngày thu.
- **Kỳ sau:** lấy chỉ số từ kỳ trước gần nhất của phòng. Chỉ tính số dư nếu khách đứng tên hóa đơn trước vẫn là khách đang được lập hóa đơn. Không lấy kỳ tương lai. Chọn kỳ khác sẽ xóa chỉ số chưa gửi trong hộp thoại. Thay đổi người đại diện không chuyển nợ của người đã rời đi.
- **Tiền thuê:** kỳ lẻ ngày tính cả ngày đầu và ngày cuối. Đơn giá điện, nước, rác bằng 0 được giữ nguyên. Chỉ số giảm và số tiền thu âm bị từ chối. Tạo hàng loạt ghi một lần và bỏ qua hóa đơn trùng.
- **Biên nhận:** VietQR động dùng số tiền còn thiếu. Khi đã thu đủ không hiện mã; nếu cấu hình QR cố định không thể điều chỉnh an toàn, không hiện mã đó sau khi đã thu một phần. Kiểm tra ảnh PNG, PDF tiếng Việt, CSV có dấu phẩy và dấu nháy.
- **Phiên và dữ liệu:** tách phiên đăng nhập cùng giây, làm mới một lần khi tải lại, xử lý hết phiên. Làm mới các màn hình liên quan sau khi thay đổi phòng, khách, hóa đơn và thông tin thanh toán.
- **Kiểm thử trọn luồng:** Chromium → Express → PostgreSQL 16 tạm, tạo phòng 980.000 ₫, thêm khách, 10 kWh × 3.500 ₫, 2 m³ × 15.000 ₫ và rác 20.000 ₫. Tổng 1.065.000 ₫, thu 400.000 ₫, còn 665.000 ₫. Kiểm tra Dashboard, tải CSV, trả phòng và đăng xuất.

## Kết quả

- Backend `npm test`: 21/21, cộng các kiểm tra VietQR và liên hệ khách thuê.
- `npm run test:integration`: 13 ca API và 1 ca trình duyệt nối thẳng backend khi chỉ định `DADU_BROWSER_DIST`. Có kiểm tra hai lần tạo hàng loạt đồng thời.
- Playwright: 11/11 trong `home`, `workspace`, `login-security`, `phase2` với API chặn tại trình duyệt hoặc dữ liệu mẫu. Không chạy bộ cũ ghi vào máy chủ thật.
- Frontend `npm run build`: thành công. Migration cũ thiếu `Settings.webhookUrl` và `Tenant.isRepresentative`; đã thêm migration dùng `IF NOT EXISTS`. Thử trên PostgreSQL trống, kết quả so sánh schema không còn chênh lệch.
- Upload: thử multipart, lưu/xóa metadata và từ chối loại tệp sai, mô phỏng Cloudinary. Webhook: nhận ở máy chủ HTTP cục bộ và kiểm tra thiếu cấu hình. Chưa xác minh bên cung cấp thật hay thanh toán trên ứng dụng ngân hàng. Nút PDF và thông báo vẫn ẩn theo quyết định UAT.

## Lưu ý trước khi triển khai

1. Lần chuẩn bị đầu tiên đã kết nối nhầm Neon bằng `prisma db push --skip-generate` do không nạp được tệp biến môi trường tạm. Prisma báo schema đã khớp, không áp dụng thay đổi. Các kiểm thử ghi dữ liệu sau đó chạy trên PostgreSQL riêng tại 127.0.0.1. Không tự chạy lệnh migration trên cấu hình mặc định trong `backend/.env`.
2. Không tự sửa lịch sử. Số dư là ảnh chụp khi lập hóa đơn. Khi thu bổ sung hoặc sửa kỳ trước sau khi đã lập kỳ sau, cần đối chiếu thủ công để tránh thu hai lần. Nếu tiền trả thừa lớn hơn toàn bộ kỳ tiếp theo, hệ thống vẫn chặn tổng âm ở 0; phần dư nhiều kỳ cần theo dõi riêng. Chưa có sổ giao dịch để tự phân bổ lại.
3. Thao tác **Xóa vĩnh viễn** vẫn xóa lịch sử liên quan. Dùng **Chuyển ra** để giữ lịch sử. Kiểm tra bản sao lưu và lịch sử migration trên staging trước khi triển khai. Không coi việc chạy localhost là cách ly database.

## Chạy lại trong môi trường riêng

Dùng Node 22, các gói đã cài từ lockfile, Prisma Client đã tạo, Chromium của Playwright và PostgreSQL tạm **chỉ dùng để test**. Chuẩn bị một database trống `dadu_test` trên 127.0.0.1 theo schema hiện hành (gồm 4 migration). Không dùng dữ liệu thật. Test không đọc URL dự phòng từ `.env`: phải truyền rõ `DADU_TEST_DATABASE_URL` dạng `postgresql://USER:PASSWORD@127.0.0.1:PORT/dadu_test`, không có query string. Test từ chối URL trống hoặc máy chủ khác. Chạy ở thư mục gốc khi đã đặt biến này và xác nhận đúng đích:

```sh
(cd backend && npm test)
DIST=$(mktemp -d)
(cd frontend && VITE_API_URL=/api npm run build -- --outDir "$DIST")
(cd backend && DADU_BROWSER_DIST="$DIST" npm run test:integration)
```

Để kiểm tra riêng giao diện, chạy Vite tại localhost:5173, sau đó trong frontend:

```sh
npm run test:e2e -- e2e/home.spec.js e2e/login-security.spec.js e2e/workspace.spec.js e2e/phase2.spec.js
```
