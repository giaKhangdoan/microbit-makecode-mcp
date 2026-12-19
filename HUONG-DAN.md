# micro:bit MakeCode MCP: hướng dẫn cài đặt cho thầy cô

Công cụ này cho phép trợ lý AI (Claude) **tự lập trình bo mạch BBC micro:bit** ngay trên trình duyệt thầy cô đang mở (makecode.microbit.org). Thầy cô chỉ cần nói bằng tiếng Việt, ví dụ: *"Làm chương trình micro:bit: bấm nút A hiện hình trái tim, bấm nút B hiện nhiệt độ, thử trên trình giả lập rồi nạp vào board"*.

Không cần biết lập trình. Chỉ cần làm theo 5 bước, mất khoảng 15 phút cho lần cài đầu tiên.

## Chuẩn bị (làm một lần)

1. **Trình duyệt Chrome hoặc Edge bản 144 trở lên.** Kiểm tra: gõ `edge://settings/help` (hoặc `chrome://settings/help`) vào thanh địa chỉ. Nếu thấp hơn, bấm cập nhật.
2. **Cài Node.js.** Vào https://nodejs.org, tải bản **LTS**, bấm Next liên tục đến khi xong.
3. **Cài Claude Desktop** (https://claude.ai/download) và đăng nhập.

## Bước 1. Tải công cụ về máy

Trên trang GitHub này, bấm nút xanh **Code**, chọn **Download ZIP**. Giải nén vào một thư mục dễ nhớ, ví dụ `C:\mcp\microbit-makecode-mcp`. (Nên đặt tên thư mục không dấu, không có khoảng trắng.)

## Bước 2. Chạy file cài đặt

Bấm đúp vào file **`cai-dat.cmd`** trong thư mục vừa giải nén. Một cửa sổ đen hiện ra và chạy 1–2 phút. Khi thấy chữ **XONG** và một đoạn văn bản có dạng `{ "mcpServers": ... }`, hãy để cửa sổ đó mở.

Nếu Windows hỏi "Windows protected your PC", bấm **More info** rồi **Run anyway**.

## Bước 3. Dán cấu hình vào Claude Desktop

1. Mở Claude Desktop, vào **Settings** (Cài đặt) → **Developer** → **Edit Config**. Một file tên `claude_desktop_config.json` được mở.
2. Nếu file đang trống hoặc chỉ có `{}`: xóa hết và dán nguyên đoạn văn bản ở cửa sổ đen (bước 2).
3. Nếu file đã có sẵn nội dung `"mcpServers": { ... }`: chỉ thêm phần `"microbit": { ... }` vào bên trong, nhớ có dấu phẩy giữa các mục.
4. Lưu file, rồi **thoát hẳn Claude Desktop và mở lại**.

## Bước 4. Cho phép trợ lý nhìn thấy trình duyệt (làm một lần)

1. Mở Chrome (hoặc Edge). Gõ vào thanh địa chỉ: `chrome://inspect/#remote-debugging` (Edge: `edge://inspect/#remote-debugging`).
2. Bật mục **Allow remote debugging for this browser instance**.
3. Lần đầu trợ lý kết nối, trình duyệt sẽ hỏi cho phép. Bấm **Allow**.

## Bước 5. Dùng thử

Mở trang makecode.microbit.org trong trình duyệt, rồi nhắn cho Claude:

- *"Làm chương trình micro:bit: bấm nút A hiện hình trái tim, bấm nút B hiện nhiệt độ, thử trên trình giả lập rồi nạp vào board"*
- *"Làm trò chơi đoán số bằng nút A và B"*

## Gặp lỗi?

| Hiện tượng | Cách xử lý |
|---|---|
| Claude nói không thấy trình duyệt | Làm lại **Bước 4**. Đảm bảo Chrome/Edge đang mở. |
| Không thấy công cụ trong Claude | Thoát hẳn Claude Desktop (kể cả biểu tượng ở khay hệ thống) rồi mở lại. Kiểm tra dấu phẩy và dấu ngoặc trong file cấu hình. |
| `cai-dat.cmd` báo lỗi | Chụp màn hình cửa sổ đen và gửi người hỗ trợ. |
| Kết nối bo mạch BBC micro:bit không được | Cắm cáp USB hoặc bật Bluetooth của robot/board. Lần đầu cần tự chọn thiết bị trong hộp thoại của trình duyệt. |

## Lưu ý an toàn

- Trợ lý chỉ điều khiển trang web trong trình duyệt thầy cô, qua cửa sổ thầy cô đang mở.
- Khi trợ lý **nạp chương trình xuống robot hoặc board**, hãy để thiết bị ở nơi trống và có người trông, vì thiết bị sẽ chạy thật.
- Tắt "remote debugging" (bước 4) khi không dùng nếu thầy cô muốn.

## Không muốn bấm "Allow" mỗi lần? (tuỳ chọn, làm 1 lần)

1. Bấm đúp `mo-edge-robot.cmd` (chỉ một lần). Nó tạo icon **Edge Robot** trên Desktop và đặt sẵn cấu hình.
2. Khởi động lại Claude.
3. Từ nay chỉ cần mở icon **Edge Robot** (không cần chạy lại file cmd). Lần đầu, đăng nhập mBlock/Vinci trong cửa sổ đó; hồ sơ được giữ lại.

Cửa sổ này tách khỏi Edge thường nên không có mật khẩu của bạn; đừng đăng nhập tài khoản quan trọng vào đó.
