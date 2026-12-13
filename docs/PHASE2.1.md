# Dadu Phase 2.1 — chạy thử và đối soát

## Chạy trên Mac

1. Cài Node.js 22 có npm. Giải nén gói Dadu-Phase2.1 vào **thư mục mới**. Không sao chép `.env` hay `node_modules` cũ. Không cần Docker hay tài khoản Neon. Lần đầu cần Internet để tải các gói, PostgreSQL và Prisma.
2. Mở Terminal. Gõ `cd ` (có dấu cách), kéo thư mục chứa `start-local.sh` vào Terminal rồi Enter. Chạy:

   ```bash
   bash start-local.sh
   ```

3. Khi thấy Vite ready, mở http://127.0.0.1:5173. Dùng email `local@dadu.test`. Mật khẩu ngẫu nhiên nằm ở dòng thứ hai của `.dadu-local/login.txt`. Để xem, mở tab Terminal mới ở **cùng thư mục** rồi chạy `cat .dadu-local/login.txt`. Không chia sẻ nội dung tệp.
4. Nhấn Ctrl+C ở tab đầu để dừng. Lần chạy sau dùng lại cùng lệnh và đăng nhập lại. Dữ liệu mẫu giữ trong `.dadu-local/pg16` ở máy này, không tự đồng bộ với Neon. Không xóa thư mục đó nếu còn cần dữ liệu. Tránh nhập hồ sơ thật vào bản thử.

Dùng Terminal thường, không chạy `sudo`. Ba cổng cần trống: 5173 (Vite), 5001 (Express), 55432 (PostgreSQL 16 chỉ nghe loopback). Không mở đồng thời bản cũ. Script tự tạo khóa đăng nhập riêng và chỉ seed khi chưa có tài khoản, không tự đổi mật khẩu. Dev tắt upload Cloudinary và gửi webhook. Đã kiểm tra trên Linux ARM64 với Node 22, chưa chạy trực tiếp trên macOS; lockfile hỗ trợ Mac Intel và Apple Silicon. Không sử dụng lệnh chạy cũ cho Windows để thử phiên bản này.

## Kiểm tra tính năng

- **Hóa đơn → Tạo hàng loạt → Xem hóa đơn → Thu tiền / Thu thêm**. Nhập khoản vừa nhận, không nhập tổng cộng dồn. Xem Lịch sử thu tiền. Điều chỉnh về 0 tạo dòng âm thay vì xóa lịch sử. Số thu trước nâng cấp là một dòng chuyển đổi cho mỗi hóa đơn có thu, không thể phục dựng đầy đủ từng lần cũ.
- Ví dụ 1.000.000 đ mỗi tháng: kỳ 1 đã thu 500.000 đ; kỳ 2 có thêm phí Internet 50.000 đ, tổng 1.550.000 đ. Thu nốt 500.000 đ trên kỳ 1 → kỳ 2 còn 1.050.000 đ. Hủy, sửa, thêm lùi kỳ, lưu trữ và phục hồi hóa đơn cũng tính lại số dư.
- Ví dụ 2 triệu đ mỗi tháng, thu 7 triệu đ ở kỳ 1. Số phải trả các kỳ 2, 3, 4 lần lượt là 0, 0, 1 triệu đ. Dư cuối kỳ được chuyển liên tục. Tiền ở kỳ sau bù nợ cũ trước; kỳ cũ đã được bù đủ không còn QR. Khi tổng hợp công nợ chỉ dùng số còn phải thu của **kỳ mới nhất theo từng khách và phòng**, không cộng các số lũy kế. Dashboard và CSV giữ cách tính theo kỳ hóa đơn được ghi thu, không theo ngày chuyển khoản. Không cộng tiền bù nợ vào doanh thu lần nữa.
- Đổi đại diện ảnh hưởng hóa đơn mới, không chuyển người đứng tên hóa đơn cũ. Công nợ không chuyển sang người khác. Chủ nhà cần đối chiếu riêng số dư khi đổi đại diện. Nếu khách trả phòng bình thường, dùng **Chuyển ra**.
- **Cài đặt → Mở kho lưu trữ** để phục hồi. Chỉ phòng không có khách đang ở và hóa đơn không còn khoản thu ròng mới có thể lưu trữ. Lưu trữ hóa đơn loại phát sinh khỏi chuỗi số dư; khôi phục tính lại chuỗi. Lưu trữ khách/phòng không làm mất báo cáo tài chính hay xóa tài liệu. Phục hồi theo thứ tự phòng → hồ sơ khách → tệp. Nếu đã có khách khác, có thể khôi phục hồ sơ dưới dạng đã rời đi, không tự ghép người vào phòng.

## Kiểm thử đã thực hiện

- 21 unit tests, thêm kiểm tra VietQR và thông tin liên hệ; 22 bài tích hợp gồm 21 ca API và 1 luồng Chromium → Express → PostgreSQL. 11 ca giao diện Chromium (home, workspace, phase2, login-security). Build production đạt, Prisma validate và diff không có sai lệch trên database kiểm thử.
- Chạy thử thu hai lần trên 390 px, đăng nhập local và kiểm tra phòng vẫn tồn tại sau khi dừng rồi khởi động lại. Thử cài đặt các gói từ lockfile trong thư mục sạch.
- Thử nâng cấp dữ liệu cũ có ghi chú chuyển kỳ, trả thừa và tổng bị chặn ở 0. Kiểm tra 5 ca về lựa chọn xác thực Drive, giới hạn địa chỉ và khôi phục. Đối chiếu 7 bảng trong database mới bằng dữ liệu mẫu, có cả tệp lưu trữ và các dòng tiền. Từ chối tệp sai checksum và database không trống.
- Không truy cập Neon, Cloudinary thật hay gửi webhook ngoài trong đợt 2.1. Test upload dùng mô phỏng; webhook dùng HTTP loopback. Chưa kiểm thử lưu lên Google Drive thật hoặc Mac thật. Không có xác nhận về trạng thái bản sao lưu hiện có trên Drive.

## Trước khi triển khai thật — không triển khai chỉ để thử

1. Bản này yêu cầu migration `20261213010000_ledger_archive`, chứa hàm PostgreSQL `dadu_reconcile`. **Không dùng `prisma db push` thay cho migration.** Render có bước migrate deploy tự động khi triển khai. Chưa đẩy mã, chạy migration hay thay đổi cấu hình production. Lệnh Prisma thủ công/seed cũ vẫn có thể đọc `backend/.env`; không chạy chúng trong thư mục có cấu hình production.
2. Sao lưu database bằng snapshot/nhánh Neon trước nâng cấp. Thử phục hồi sang database tách biệt, tắt các tác vụ ngoài, đối chiếu số hóa đơn và tổng thu từng chủ. Chạy migration trên bản sao đã bảo vệ, kiểm tra trước/sau từng hóa đơn có chênh lệch. Nếu không đối chiếu được thì dừng. Khi triển khai phải tạm dừng ghi, nâng cấp DB, backend và frontend tương thích trước khi mở lại. Rollback cần bản sao cả DB và mã cũ, không chỉ hạ phiên bản giao diện.
3. Migration lưu `Invoice.legacyData` và tách số chuyển kỳ dựa trên hậu tố cũ `Nợ cũ: +…` hoặc `Trừ tiền thừa: -…`. Ghi chú bị chỉnh tay, thiếu lịch sử, ghi chú trùng mẫu hoặc từng đổi đại diện cần rà soát thủ công; không thể đảm bảo tự phân loại đúng 100%. Ví dụ truy vấn chỉ đọc trên staging:

   ```sql
   SELECT id, "roomId", "tenantId", year, month, "legacyData", "otherFees", carry,
          "chargeAmount", "totalAmount", "paidAmount", closing, "dueAmount"
   FROM "Invoice" WHERE "legacyData" IS NOT NULL
   ORDER BY "roomId", "tenantId", year, month;
   ```

4. Snapshot JSON 2.1 dùng một transaction đọc nhất quán, gồm User, Settings, Room, Tenant, TenantFile, Invoice, Payment. Không sao lưu refresh token, không bao gồm nội dung nhị phân trên Cloudinary. JSON chứa dữ liệu nhạy cảm, phải giới hạn người đọc, lưu trữ bảo mật và sao lưu tài liệu gốc riêng. SHA-256 giúp phát hiện hỏng tệp, không thay thế chữ ký hay mã hóa. Trước khi có bảng Payment, job sao lưu tạo bản `pre-2.1` không dùng được với tiện ích restore 2.1.
5. Để phục hồi JSON 2.1, người quản trị chuẩn bị PostgreSQL **trống chỉ trên 127.0.0.1**, tên `dadu_restore`, đã chạy đủ migration và không seed. Cài thư viện `npm --prefix scripts/local ci`, cung cấp riêng biến `DADU_RESTORE_URL` dạng `postgresql://USER:PASSWORD@127.0.0.1:PORT/dadu_restore`, chạy `node scripts/local/restore.cjs /duong-dan/backup.json`. Tiện ích không đọc `.env`, từ chối host khác, kiểm tra hash, đối soát lại, so khớp dữ liệu và sửa sequence. Chỉ dùng bản sao đáng tin. Không dùng app dev để mở bản sao chứa dữ liệu thật.
6. Trên staging tách biệt: cấu hình tài khoản Cloudinary test và webhook nhận thử, dùng tệp giả, kiểm tra upload/đọc lại, lưu trữ và phục hồi, số thực thu trong thông báo, giới hạn quyền và kết quả job Drive. Không gửi khóa qua tin nhắn. Chưa hoàn tất các bước này.

## Kiểm thử tái lập cho người phát triển

- Dùng database riêng trống đã áp dụng migration bằng URL cục bộ rõ ràng, ví dụ `postgresql://USER:PASSWORD@127.0.0.1:PORT/dadu_test`. Đặt `DATABASE_URL` và `DADU_TEST_DATABASE_URL` cùng trỏ tới database này trước khi chạy Prisma. Trong backend, chạy `npm test` và `npm run test:integration`. Để thêm luồng trình duyệt, build frontend bằng `NODE_ENV=production VITE_API_URL=/api npm run build`, đặt `DADU_BROWSER_DIST` tới đường dẫn tuyệt đối của dist; cần Playwright Chromium.
- Khi frontend đang mở cổng 5173: trong frontend chạy `npx playwright test e2e/{home,workspace,phase2,login-security}.spec.js --project=chromium`.
- Với `dadu_test` chứa dữ liệu tổng hợp có ít nhất một Payment và `DADU_RESTORE_URL` trỏ DB phục hồi mới có schema trống, chạy `node --test scripts/backup-auth.test.js scripts/local/restore.test.cjs` từ thư mục gốc. Mỗi lần test cần database phục hồi mới.
