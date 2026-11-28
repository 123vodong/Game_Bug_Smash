# Prompt Three.js · Cache (cache)

Dựng sân thử Three.js với camera chéo trên cao, sàn lưới và bia địch. Thêm đồng minh hoặc vật cản khi kịch bản cần. Dùng tỉ lệ và palette trong dữ liệu game. Nút Idle, Đánh thường và Q/W/E/R lặp động tác đang chọn. Nếu có biến thể thì phát lần lượt, ghi trạng thái dưới sân.

Tách công tắc pose, telegraph, lõi, vệt/tia/giọt, sóng và phản hồi trúng. Cho chỉnh tốc độ 0,25–2×, mật độ và cỡ VFX. Giữ dấu báo theo phạm vi thật và căn chớp trúng vào khung tác động. Các mốc tạo dáng và số mảnh dưới đây là thông số mỹ thuật cho lab.

## Cách dựng và xem thử

- Mỗi lượt có ba pha Chuẩn bị → Cast → Kết quả. Tự chạy pha chuẩn bị khi chọn động tác. Dừng hoặc tua được ở bất cứ pha nào. Lặp lại thì trả vị trí, hướng mặt, HP, trạng thái, tài nguyên, vật thể và lịch sử di chuyển về đúng preset.
- Dùng ít nhất một đối tượng thật trong cảnh khi chiêu tác động lên đối tượng, chẳng hạn bia địch, đồng minh, cổng, trụ hoặc vật cản. Tạo track riêng cho vị trí, pose, HP và trạng thái của từng đối tượng. Dấu va chạm và VFX bám theo đối tượng đang di chuyển.
- Hiện mốc A/B/C và loại đối tượng khi cần kiểm tra không gian. Dùng timeline ghi frame cast, chạm, dịch chuyển và hết trạng thái. Với teleport hoặc rewind, kiểm vị trí trước và sau trên hai frame liền nhau.
- Đối chiếu vị trí và điều kiện bằng dữ liệu hoặc luật game. Tắt từng lớp mỹ thuật để kiểm hành vi, rồi bật lại để căn hiệu ứng vào đúng sự kiện. Nếu chiêu có điều kiện, chạy cả lượt thỏa và lượt không thỏa.

- Dựng hình lõi, pose và điểm tác động của một lượt trước. Sau đó mới thêm vệt, lớp phụ và biến thể. Dùng cùng một timeline tính bằng giây để scrub chính xác ở mọi tốc độ phát.
- Mỗi bước đánh số dưới đây có một công tắc riêng. Tắt lớp nào thì ẩn lớp đó, đồng hồ chiêu vẫn chạy và các lớp khác vẫn đồng bộ.
- Cho chỉnh hướng camera, tốc độ phát, dừng hình và từng bước 1/60 giây. Giữ camera một góc khi so hai biến thể. Phát lại từ cùng seed khi đổi thông số.
- Mốc cảnh báo, va chạm, CC và phạm vi lấy từ kit. Nếu một thông số được chỉnh chỉ để xem VFX thì vẫn vẽ đường bao gameplay gốc để so sánh.

## Chuỗi di chuyển và phối hợp chiêu

Cho Cache chạy đến mốc A và bật W, tiếp tục đi sang B rồi Q hoặc E để tạo echo 1,2 giây sau. Sau vài Q vào cùng bia, dùng R đọc Stale tích trước đó. Giữ dấu và lịch phát echo xuyên qua các pha.

## Idle

### Cảnh thử

Giữ Cache ở A và cho một bia xa đi ngang. So ảnh gương trễ với tay thật trong hai vòng, cả hai khớp lại trước khi lặp.

### Hoạt ảnh và các lớp hiệu ứng

Giữ USB gần ngực, xoay giữa hai ngón. Một ảnh phản chiếu lệch nửa nhịp rồi nhập lại, thân nhún 1,8 giây.

1. USB xoay 18° giữa hai ngón.
2. Ảnh phản chiếu chậm hơn 0,12 giây và lệch vai.
3. Lớp phản chiếu co về cạnh USB ở cuối.

**Điều khiển và kiểm tra.** Chỉnh chu kỳ 1–3 giây, biên độ nhún 0–150% thiết kế và độ trễ đạo cụ 0–4 frame. Xem hai vòng nối tiếp và một lượt tắt lớp phụ. Bàn chân hoặc bánh xe phải giữ điểm tiếp xúc và cuối vòng phải khớp pose đầu.

## Đánh thường

### Cảnh thử

Đặt bia cắt qua ray của khối đạn ở hai thời điểm. Chỉ lượt trúng có vạch scan bám bia.

### Hoạt ảnh và các lớp hiệu ứng

Đẩy USB như chìa khóa, bắn một khối xanh lá lõi tím. Đuôi có sọc scan mờ, bia lóe bằng vạch dọc trong một frame.

1. Ba mặt khối đầu có vạch tím khác nhau.
2. Vệt scan thuôn, lan chiều dọc chứ không xòe.
3. Bia bị scan theo đúng hướng bay.

**Điều khiển và kiểm tra.** Chỉnh riêng độ dài lấy đà 0,08–0,30 giây, bề rộng vệt 50–150%, số mảnh 0–12 và độ dài chớp 1–3 frame. Thử lượt trúng và lượt hụt. Khi hụt, vệt vẫn chạy hết đường nhưng bia không giật hoặc lóe. Trả pose theo follow-through, không giật về idle.

## Q · Batch Job

### Cảnh thử

Đặt hai địch thẳng hàng và một lệch tuyến. Bắn nhiều lượt để thấy đạn xuyên, Stale tích đến ba và hồi chiêu đổi theo từng hit hợp lệ.

### Hoạt ảnh và các lớp hiệu ứng

Giàn khối chữ nhật xếp thành viên xuyên, bật khỏi tay theo một đường thẳng. Từng bia trúng nhận dấu Stale tách lớp tối đa ba, giữ 6 giây. Một tia nhỏ chạy ngược về Cache báo hoàn 1 giây hồi chiêu.

1. Xếp 5 block cách đều rồi thu khe khi bắn.
2. Mỗi bia xuyên qua phát sáng một lần.
3. Ba dấu Stale có thứ tự độ cao, mỗi dấu tắt riêng.

**Điều khiển và kiểm tra.** Cho điều chỉnh riêng độ dày lõi/viền 50–150%, mật độ lớp phụ 0–200%, độ trễ giữa lớp 0–4 frame và đuôi tắt 0,1–0,45 giây. Đặt mốc va chạm trên timeline. Tắt toàn bộ lớp phụ để so pose, mốc tác động và đường bao. Bật lại từng lớp và chạy đủ các trường hợp mô tả ở trên trước khi duyệt.

## W · Cache Line

### Cảnh thử

Đặt W tại A, chạy sang B rồi bắn Q về bia để echo phát đúng hướng, đúng mốc 1,2 giây. Lượt khác dùng E thay Q. Thử W chờ hết 5 giây để không phát echo.

### Hoạt ảnh và các lớp hiệu ứng

Dựng mặt gương và chụp pose khi Q/E được dùng trong 5 giây. Sau đúng 1,2 giây phát bản sao cùng hướng với lõi nhỏ và cường độ 60%. Diễn riêng bản Q bắn và bản E chớp.

1. Mặt gương chỉ hiện lúc W đang chờ.
2. Echo dùng màu lạnh hơn và silhouette ngắn hơn 40%.
3. Ghi lại pose tại frame cast để nhả cùng hướng.
4. Thử W hết hạn mà không cast để gương đóng.

**Điều khiển và kiểm tra.** Cho điều chỉnh riêng độ dày lõi/viền 50–150%, mật độ lớp phụ 0–200%, độ trễ giữa lớp 0–4 frame và đuôi tắt 0,1–0,45 giây. Đặt mốc va chạm trên timeline. Tắt toàn bộ lớp phụ để so pose, mốc tác động và đường bao. Bật lại từng lớp và chạy đủ các trường hợp mô tả ở trên trước khi duyệt.

## E · Failover

### Cảnh thử

Đặt mốc standby B. Blink A→B và cho bia thử đánh trong và sau 0,6 giây. Lượt có W chạy bản echo theo luật vị trí riêng của nó, tách màu với Cache thật.

### Hoạt ảnh và các lớp hiệu ứng

Dựng mốc standby, phân nhỏ thân ở nguồn rồi ráp tức thời ở đích. Trong 0,6 giây, viền sọc báo không thể chọn. Nếu có W, phát bản sao tại vị trí echo theo nhịp trễ.

1. Hai điểm đều có hạt theo lưới vuông riêng.
2. Bản chính hiện tức thì, echo có viền lệch nhịp.
3. Viền không thể chọn tắt theo cửa sổ 0,6 giây.

**Điều khiển và kiểm tra.** Cho điều chỉnh riêng độ dày lõi/viền 50–150%, mật độ lớp phụ 0–200%, độ trễ giữa lớp 0–4 frame và đuôi tắt 0,1–0,45 giây. Đặt mốc va chạm trên timeline. Tắt toàn bộ lớp phụ để so pose, mốc tác động và đường bao. Bật lại từng lớp và chạy đủ các trường hợp mô tả ở trên trước khi duyệt.

## R · Full Table Scan

### Cảnh thử

Đặt ba bia thẳng hàng, nạp Stale 0/1/3 bằng Q trước. Bấm R và so phản hồi của từng bia tại lúc tia đi qua, thêm bia ngoài lane làm đối chứng.

### Hoạt ảnh và các lớp hiệu ứng

Kéo thước laser ngang lane để báo mép, nạp lõi trắng trước khi quét. Tia xuyên tất cả bia cùng đường, từng dấu Stale lóe trắng theo số lớp và tạo thêm vạch sát thương đọc được.

1. Thanh ngắm có đầu và hai mép sắc.
2. Tia scan xuất phát hẹp rồi kéo hết lane trong 2 frame.
3. Ba bia có 0/1/3 Stale để đọc độ mạnh từng chớp.

**Điều khiển và kiểm tra.** Cho điều chỉnh riêng độ dày lõi/viền 50–150%, mật độ lớp phụ 0–200%, độ trễ giữa lớp 0–4 frame và đuôi tắt 0,1–0,45 giây. Đặt mốc va chạm trên timeline. Tắt toàn bộ lớp phụ để so pose, mốc tác động và đường bao. Bật lại từng lớp và chạy đủ các trường hợp mô tả ở trên trước khi duyệt.
