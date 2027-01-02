# Web Chuyện Quê 199x

Web tĩnh, mã nguồn mở (giấy phép MIT), chạy miễn phí trên GitHub Pages.

- Trang cho khán giả: `index.html`
- Trang chủ quán để đăng hàng: `quan-tri.html`
- Phim mới: GitHub tự lấy, nhưng có khi chậm vài giờ. Muốn lên ngay thì vào trang Chủ quán, bấm **Lấy phim mới ngay**

## Thử trên máy

Bấm đúp `Chay-thu.bat`. Trang chủ quán mở ở http://localhost:1990/quan-tri.html, trang khán giả ở http://localhost:1990.
Hàng mẫu chỉ hiện khi thử trên máy, khách vào web thật không thấy.

## Đưa lên mạng (làm một lần)

1. Tạo tài khoản miễn phí tại https://github.com. Tên tài khoản sẽ nằm trong địa chỉ web, nên chọn tên đẹp, ví dụ `chuyenque199x`.
2. Tạo kho mới tại https://github.com/new, chọn **Public**, để trống, không thêm README. Muốn địa chỉ ngắn nhất thì đặt tên kho là `ten-tai-khoan.github.io`.
3. Trong kho: **Settings → Pages → Source**, chọn **GitHub Actions**.
4. Đưa cả thư mục này lên nhánh `main`. Chạy lần lượt trong thư mục web:

   ```powershell
   git init -b main
   git add .
   git commit -m "Mở quán"
   git remote add origin https://github.com/TEN-TAI-KHOAN/TEN-KHO.git
   git push -u origin main
   ```

   Lần đầu `git` hỏi tên và email. Email này hiện công khai, nên dùng email ẩn danh GitHub cấp ở **Settings → Emails**.
5. Mở tab **Actions**, chờ dấu xanh. Web nằm ở `https://ten-tai-khoan.github.io` (hoặc `https://ten-tai-khoan.github.io/ten-kho`).

## Lấy mã để đăng hàng (làm một lần)

1. Vào https://github.com/settings/personal-access-tokens/new
2. **Repository access**: chọn *Only select repositories*, rồi chọn đúng kho web.
3. **Permissions → Repository permissions → Contents**: chọn *Read and write*.
4. Bấm **Generate token** và chép mã.
5. Mở `quan-tri.html` trên web của bạn, dán mã vào. Làm được trên cả điện thoại.

Ai có mã này sửa được web, nên đừng gửi cho người khác. Lỡ lộ thì vào lại trang trên, xóa mã và tạo mã mới.

## Đăng hàng

Dán link Shopee, đặt tên, chọn ảnh (tối đa 10, chọn nhiều ảnh một lần được) và một video nếu có, bấm **Đăng lên quầy**. Web cập nhật sau một, hai phút.

- Video tối đa 25 MB, nên dùng MP4. Kho GitHub nên giữ dưới 1 GB. Xóa món hàng không giảm dung lượng kho, vì GitHub giữ lại lịch sử, nên dùng video ngắn.
- Link đặt dưới mô tả video YouTube nên là `https://dia-chi-web/#quay` để người xem vào thẳng quầy hàng.

## Page Facebook

Vào trang chủ quán, mục **Lời mời và Page Facebook**, dán link Page của từng kênh. Web sẽ hiện link **Facebook** cạnh tên kênh. Để trống ô nào thì link đó không hiện.

Muốn **bài mới trên Page tự hiện** thì cần thêm mã truy cập (miễn phí, làm một lần cho mỗi Page):

1. Vào https://developers.facebook.com/apps bằng tài khoản quản lý Page, tạo một ứng dụng loại Business. Không cần gửi duyệt vì chỉ đọc Page của chính mình.
2. Mở https://developers.facebook.com/tools/explorer, chọn ứng dụng vừa tạo, thêm quyền `pages_show_list` và `pages_read_engagement`, bấm **Generate Access Token**.
3. Dán mã vào https://developers.facebook.com/tools/debug/accesstoken, bấm **Extend Access Token** để được mã dài hạn.
4. Quay lại Explorer, dán mã dài hạn vào ô mã, gọi `me/accounts`. Mỗi Page có một `access_token` riêng, đó là mã cần dùng.
5. Trong kho GitHub: **Settings → Secrets and variables → Actions → New repository secret**. Đặt tên `FB_TOKEN_CHUYEN_QUE` cho Page Chuyện Quê 199x, `FB_TOKEN_NHUNG_NAM` cho Page Chuyện Những Năm 199x.

Tuyệt đối không dán các mã này vào file trong kho, vì kho công khai. Đổi mật khẩu Facebook thì mã mất tác dụng, phải lấy lại.

## Khi phim mới không hiện

- Vào tab **Actions → Cập nhật web → Run workflow** để chạy ngay.
- GitHub tự tắt lịch chạy nếu kho không có thay đổi nào trong 60 ngày. Bấm **Enable workflow** để bật lại.
- Nếu YouTube chặn máy của GitHub: tạo khóa **YouTube Data API v3** miễn phí ở https://console.cloud.google.com, rồi thêm vào **Settings → Secrets and variables → Actions** với tên `YT_API_KEY`.

Mã nguồn theo giấy phép MIT. Tranh trong `anh/` và `tai-len/` thuộc về kênh, không nằm trong giấy phép này.
