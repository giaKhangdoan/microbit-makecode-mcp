# micro:bit MakeCode MCP: hướng dẫn cài đặt cho thầy cô

Công cụ này cho phép trợ lý AI (Claude) **tự lập trình bo mạch BBC micro:bit** ngay trên trình duyệt thầy cô đang mở (makecode.microbit.org). Thầy cô chỉ cần nói bằng tiếng Việt, ví dụ: *"Làm chương trình micro:bit: bấm nút A hiện hình trái tim, bấm nút B hiện nhiệt độ, thử trên trình giả lập rồi nạp vào board"*.

Không cần biết lập trình. Chỉ cần làm theo 4 bước, mất khoảng 10 phút cho lần cài đầu tiên.

## Chuẩn bị (làm một lần)

1. **Cài Node.js.** Vào https://nodejs.org, tải bản **LTS**, bấm Next liên tục đến khi xong.
2. **Cài Microsoft Edge** (máy Windows thường có sẵn) và **Claude Desktop** (https://claude.ai/download), đăng nhập Claude.

## Bước 1. Tải công cụ về máy

Trên trang GitHub này, bấm nút xanh **Code**, chọn **Download ZIP**. Giải nén vào một thư mục dễ nhớ, không dấu, không khoảng trắng, ví dụ `C:\mcp`.

## Bước 2. Chạy file cài đặt (chỉ một lần)

Bấm đúp **`cai-dat.cmd`**. Cửa sổ đen chạy 1–2 phút rồi báo **XONG**. File này tự làm hết: cài thư viện, tạo icon **Edge Robot** trên Desktop, và khai báo công cụ với Claude Desktop (không phải sửa file nào bằng tay).

Nếu Windows hỏi "Windows protected your PC", bấm **More info** rồi **Run anyway**.

## Bước 3. Khởi động lại Claude Desktop

Thoát hẳn Claude Desktop (kể cả biểu tượng ở khay hệ thống) rồi mở lại.

## Bước 4. Dùng hằng ngày

1. Mở icon **Edge Robot** trên Desktop (không phải Edge thường). Lần đầu, đăng nhập trang robot trong cửa sổ đó; lần sau nó nhớ.
2. Mở Claude Desktop và chat bằng tiếng Việt. Không phải bấm Allow, không phải chạy lại file cmd.

Chỉ dùng được với **Claude Desktop** hoặc **Claude Code** cài trên máy; Claude mở bằng trang web (claude.ai) không điều khiển được robot.

## Gặp lỗi?

| Hiện tượng | Cách xử lý |
|---|---|
| Claude nói không thấy trình duyệt | Đảm bảo đã mở icon **Edge Robot** (không phải Edge thường). |
| Không thấy công cụ trong Claude | Thoát hẳn Claude Desktop rồi mở lại. Nếu vẫn không thấy, chạy lại `cai-dat.cmd`. |
| `cai-dat.cmd` báo lỗi | Chụp màn hình cửa sổ đen và gửi người hỗ trợ. |
| Kết nối robot không được | Cắm cáp USB hoặc bật Bluetooth. Lần đầu cần tự chọn thiết bị trong hộp thoại của trình duyệt (không tự động hoá được). |

## Lưu ý an toàn

- Cửa sổ Edge Robot có hồ sơ riêng, không có mật khẩu của Edge thường. Đừng đăng nhập tài khoản quan trọng vào đó.
- Khi trợ lý **nạp chương trình xuống robot hoặc board**, hãy để thiết bị ở nơi trống và có người trông, vì thiết bị sẽ chạy thật.
