# Prompt Three.js · Swipe (appdev)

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

Cho Swipe di chuyển ngang bia, Q/W tiêu đạn từ cùng băng. Sau đó E lùi và nạp rồi R xả băng mới. Dựng lượt E đúng và sai cửa để thay đổi kết quả bước sau. Theo dõi băng liên tục trong cả lượt.

## Idle

### Cảnh thử

Đứng sau mốc, quay điện thoại để nhìn thấy băng sáu. Lặp với sáu và hai viên, cột đạn đi cùng điện thoại chứ không trôi trong không gian.

### Hoạt ảnh và các lớp hiệu ứng

Tựa một chân, tay vuốt điện thoại lên rồi úp xuống nghỉ. Màn hình sáng trễ một nhịp, sáu vạch đạn bám cạnh điện thoại. Vòng 1,4 giây.

1. Ngón đi trước điện thoại một nhịp.
2. Một lần ngó ngang trong chu kỳ, màn hình tắt bớt khi tay quay đi.
3. Vạch đạn giữ điểm neo và đọc được khi xoay.

**Điều khiển và kiểm tra.** Chỉnh chu kỳ 1–3 giây, biên độ nhún 0–150% thiết kế và độ trễ đạo cụ 0–4 frame. Xem hai vòng nối tiếp và một lượt tắt lớp phụ. Bàn chân hoặc bánh xe phải giữ điểm tiếp xúc và cuối vòng phải khớp pose đầu.

## Đánh thường

### Cảnh thử

Bia chạy ngang đường thẻ. Cho Swipe bắn tại cùng mốc hai lần, thay nhịp bia để tách lượt trúng và lượt hụt.

### Hoạt ảnh và các lớp hiệu ứng

Hất cổ tay nhanh, bắn một vệt sáng hình thẻ mỏng với đường đuôi gọn. Khi chạm bia có lóe nhỏ và một phản sáng trên màn hình.

1. Khi tay giật, xếp 5 thanh mảnh dọc vệt.
2. Nắp kính bật một nhịp phản sáng ngắn.
3. Va chạm tạo vết nứt dạng sao và tắt sau 0,18 giây.

**Điều khiển và kiểm tra.** Chỉnh riêng độ dài lấy đà 0,08–0,30 giây, bề rộng vệt 50–150%, số mảnh 0–12 và độ dài chớp 1–3 frame. Thử lượt trúng và lượt hụt. Khi hụt, vệt vẫn chạy hết đường nhưng bia không giật hoặc lóe. Trả pose theo follow-through, không giật về idle.

## Q · Push Notification

### Cảnh thử

Bắt đầu sáu đạn, đặt bia ở đường chính và một bia lệch. Bắn đến cạn để thấy mỗi Q giảm đúng một viên và lượt thứ bảy không có viên bay.

### Hoạt ảnh và các lớp hiệu ứng

Kéo ngón trên màn hình, bắn đúng một điện thoại xoay theo đường thẳng. Giảm một vạch đạn từ băng sáu, kết thúc bằng rung nhỏ ở bia và icon màng kính vỡ.

1. Điện thoại nghiêng 15° quanh trục bay.
2. Vệt dọc 4 đoạn có đỉnh trắng.
3. Sáu lần thử liên tiếp, vạch giảm đúng từng viên rồi thử hết đạn.

**Điều khiển và kiểm tra.** Cho điều chỉnh riêng độ dày lõi/viền 50–150%, mật độ lớp phụ 0–200%, độ trễ giữa lớp 0–4 frame và đuôi tắt 0,1–0,45 giây. Đặt mốc va chạm trên timeline. Tắt toàn bộ lớp phụ để so pose, mốc tác động và đường bao. Bật lại từng lớp và chạy đủ các trường hợp mô tả ở trên trước khi duyệt.

## W · Burst Update

### Cảnh thử

Đặt ba bia theo quạt, một bia phía ngoài. Thử còn ba đạn rồi còn hai đạn. Theo dõi đường viên, dấu chậm trên bia trúng và đạn còn lại theo kit.

### Hoạt ảnh và các lớp hiệu ứng

Tách tay thành quạt ba hướng, phóng ba điện thoại lệch nhau 1–2 frame. Luôn đọc rõ ba đường, băng giảm theo số đạn game tiêu. Khi trúng, dải xanh hạ thấp gợi làm chậm.

1. Ba đầu có độ xoay khác nhau.
2. Giữ khe giữa ba đường bay cả lúc vệt dày nhất.
3. Đóng dấu chậm thấp sát bia, tách chớp mỗi viên.

**Điều khiển và kiểm tra.** Cho điều chỉnh riêng độ dày lõi/viền 50–150%, mật độ lớp phụ 0–200%, độ trễ giữa lớp 0–4 frame và đuôi tắt 0,1–0,45 giây. Đặt mốc va chạm trên timeline. Tắt toàn bộ lớp phụ để so pose, mốc tác động và đường bao. Bật lại từng lớp và chạy đủ các trường hợp mô tả ở trên trước khi duyệt.

## E · Swipe Left

### Cảnh thử

Bắt đầu tại A với băng vơi, cho Swipe lùi tới B cách 220 px. Thử bấm lại đúng cửa vàng, bỏ qua và bấm sai cửa để so nhịp nạp, buff hoặc kẹt.

### Hoạt ảnh và các lớp hiệu ứng

Lùi 220 px kèm vệt hình thao tác vuốt. Thanh nạp 1,7 giây có cửa sổ vàng, thử bấm lại đúng để sáng đầy tức thì và sai để kẹt. Khi đúng có vệt tăng tốc 3 giây.

1. Vệt ngón vuốt kéo từ đầu cũ tới chân mới.
2. Nấc vàng có đường viền khác độ sáng của thanh nạp.
3. Nạp đúng bật hai tia nhanh, nạp sai phát 2 nhịp chớp đỏ và dừng chuyển động cò.

**Điều khiển và kiểm tra.** Cho điều chỉnh riêng độ dày lõi/viền 50–150%, mật độ lớp phụ 0–200%, độ trễ giữa lớp 0–4 frame và đuôi tắt 0,1–0,45 giây. Đặt mốc va chạm trên timeline. Tắt toàn bộ lớp phụ để so pose, mốc tác động và đường bao. Bật lại từng lớp và chạy đủ các trường hợp mô tả ở trên trước khi duyệt.

## R · App Store Launch

### Cảnh thử

Xếp bia theo tuyến bảy viên. Lặp băng một và sáu đạn, rồi lặp bia nhiều và ít HP. Sau khi xả, thử Q để thấy băng trống.

### Hoạt ảnh và các lớp hiệu ứng

Nghiêng điện thoại như bệ phóng, xả bảy viên lệch nhịp và xóa băng. Thay độ sáng theo đạn tiêu và độ mạnh hit theo HP thiếu, cho thử băng một và sáu viên. Từng chớp trúng có đầu sáng tách nhau.

1. Xếp bảy viên cách nhau 0,04 giây để vẫn đếm được.
2. Độ đầy băng làm dày lõi theo đúng preset thử.
3. Bia HP thấp tăng độ lóe và hạt va chạm, kết thúc vẫn để băng trống.

**Điều khiển và kiểm tra.** Cho điều chỉnh riêng độ dày lõi/viền 50–150%, mật độ lớp phụ 0–200%, độ trễ giữa lớp 0–4 frame và đuôi tắt 0,1–0,45 giây. Đặt mốc va chạm trên timeline. Tắt toàn bộ lớp phụ để so pose, mốc tác động và đường bao. Bật lại từng lớp và chạy đủ các trường hợp mô tả ở trên trước khi duyệt.
