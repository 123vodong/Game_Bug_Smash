# Prompt Three.js · Rush (courier)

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

Cho Rush nhặt kiện bằng W, chạy qua vài mốc và dùng Q để nối quãng, rồi E giao cho đồng minh hoặc trụ. Dùng cùng đường chạy để so giao thường và giao sau R. Kiện, quãng đường và tip phải thuộc cùng lượt.

## Idle

### Cảnh thử

Dừng scooter ở vạch A với một chân chạm đất. Quay bánh trước nhẹ trong hai nhịp, sau đó dựng preset có kiện để đọc chuyển động dây.

### Hoạt ảnh và các lớp hiệu ứng

Một chân chống, tay vặn ga nửa nhịp. Thân xe nảy trên phuộc và bánh quay rất nhẹ, thùng sau rung trễ hai frame.

1. Xe nén xuống 4% khi vặn ga.
2. Bánh sau quay nhẹ giữa nhịp còn bánh trước bẻ lái 6°.
3. Sợi dây trên hộp trễ theo phuộc rồi căng lại.

**Điều khiển và kiểm tra.** Chỉnh chu kỳ 1–3 giây, biên độ nhún 0–150% thiết kế và độ trễ đạo cụ 0–4 frame. Xem hai vòng nối tiếp và một lượt tắt lớp phụ. Bàn chân hoặc bánh xe phải giữ điểm tiếp xúc và cuối vòng phải khớp pose đầu.

## Đánh thường

### Cảnh thử

Chạy xe vào tầm cận chiến rồi hãm trước bia. Hộp đi qua đúng mép bia khi trúng. Thử bia lùi trước lúc va để kiểm tra hụt.

### Hoạt ảnh và các lớp hiệu ứng

Nghiêng xe sát bia, tay vung hộp thấp theo chiều chạy. Bật cú lóe vàng hình băng keo ở chỗ va. Thùng giật ngược rồi cân lại.

1. Bẻ xe, vung hộp và giữ một frame ngay lúc chạm.
2. Vệt băng keo sáng ở đầu, cong theo tay.
3. Ba mảnh giấy bay xuống theo góc va.

**Điều khiển và kiểm tra.** Chỉnh riêng độ dài lấy đà 0,08–0,30 giây, bề rộng vệt 50–150%, số mảnh 0–12 và độ dài chớp 1–3 frame. Thử lượt trúng và lượt hụt. Khi hụt, vệt vẫn chạy hết đường nhưng bia không giật hoặc lóe. Trả pose theo follow-through, không giật về idle.

## Q · Express Delivery

### Cảnh thử

Đặt hai địch cùng tuyến, giữa chúng là tường mỏng. Lướt từ A qua cả hai, kiểm tra chớp và hoàn hồi theo từng địch. Lượt hai dựng tường dày quá giới hạn để so điểm dừng.

### Hoạt ảnh và các lớp hiệu ứng

Xe nén phuộc, bánh phun hai vệt đường. Tăng tốc xuyên đường thẳng và qua tường mỏng không quá 200 px, giữ hai mốc vào/ra. Mỗi bia trên đường lóe một nhịp và đồng hồ hoàn hồi chiêu nháy theo từng tướng.

1. Thân xe chúi 12°, vệt dài dần theo tốc độ.
2. Ở tường mỏng, tách tia ở hai mép và không dừng xe.
3. Bia nháy từng frame tiếp xúc, tem tip chỉ tích theo quãng thực.

**Điều khiển và kiểm tra.** Cho điều chỉnh riêng độ dày lõi/viền 50–150%, mật độ lớp phụ 0–200%, độ trễ giữa lớp 0–4 frame và đuôi tắt 0,1–0,45 giây. Đặt mốc va chạm trên timeline. Tắt toàn bộ lớp phụ để so pose, mốc tác động và đường bao. Bật lại từng lớp và chạy đủ các trường hợp mô tả ở trên trước khi duyệt.

## W · Pick Up Order

### Cảnh thử

Nhặt kiện tại A, chạy qua hai mốc để thấy tip tích theo đường đã đi. Chờ tới 25 giây ở lượt hết hạn. Thử nhận kiện mới để quãng tip về mức đầu.

### Hoạt ảnh và các lớp hiệu ứng

Thắng nhẹ, cúi người chụp kiện vào giỏ. Dây băng khóa xong mới hiện đóng gói, tem tích sáng theo quãng đường. Thử hết hạn 25 giây để tem tắt và thùng biến mất.

1. Hộp rơi vào giỏ từ cao 0,4 đơn vị, nảy nhẹ rồi lún dây.
2. Tem đếm không che người lái.
3. Hết hạn thử thu tem và hộp về điểm móc.

**Điều khiển và kiểm tra.** Cho điều chỉnh riêng độ dày lõi/viền 50–150%, mật độ lớp phụ 0–200%, độ trễ giữa lớp 0–4 frame và đuôi tắt 0,1–0,45 giây. Đặt mốc va chạm trên timeline. Tắt toàn bộ lớp phụ để so pose, mốc tác động và đường bao. Bật lại từng lớp và chạy đủ các trường hợp mô tả ở trên trước khi duyệt.

## E · Deliver

### Cảnh thử

Bắt đầu với kiện đã nhặt, đi vòng A→B→C rồi giao cho đồng minh. Lượt hai giao cho trụ thiếu HP. Thêm lượt không kiện để thấy không xuất hiện hành động giao hay phần thưởng.

### Hoạt ảnh và các lớp hiệu ứng

Hiện kiện trước khi chạy, kẻ tuyến tới đồng minh hoặc trụ. Xe dừng sát đích, kiện bay một đoạn ngắn vào người nhận. Đồng minh mở khiên và vệt tốc, trụ mở xung hồi xanh. Dùng hai quãng đường để so sánh độ đầy tem tip.

1. Cho chân xe hạ phanh rồi hộp mới rời giỏ.
2. Tại đồng minh, khiên dựng từ tay nhận, tại trụ xung đi lên thân.
3. Cho tem tip sáng theo quãng đường thử 2 mức.

**Điều khiển và kiểm tra.** Cho điều chỉnh riêng độ dày lõi/viền 50–150%, mật độ lớp phụ 0–200%, độ trễ giữa lớp 0–4 frame và đuôi tắt 0,1–0,45 giây. Đặt mốc va chạm trên timeline. Tắt toàn bộ lớp phụ để so pose, mốc tác động và đường bao. Bật lại từng lớp và chạy đủ các trường hợp mô tả ở trên trước khi duyệt.

## R · Peak Hours

### Cảnh thử

Bắt đầu khi W đã dùng. Cast R, nhặt kiện mới rồi giao trong 6 giây. Thử cùng quãng đường giao sau khi buff hết để so tip và tốc độ.

### Hoạt ảnh và các lớp hiệu ứng

Tay lật bảng giá, hình tem đôi bật trên xe và tem W sáng lại. Bánh xoay nhanh, để hai vệt dài trong 6 giây. Khi giao trong cửa sổ này tách hai nhịp tip đồng thời với va chạm hộp.

1. Hai vệt bánh có màu và độ dài lệch nhau.
2. Bảng tăng giá bung như biển gập giữa mũ và hộp.
3. Khi giao, chạy 2 nấc dấu tip lệch 2 frame rồi tắt.

**Điều khiển và kiểm tra.** Cho điều chỉnh riêng độ dày lõi/viền 50–150%, mật độ lớp phụ 0–200%, độ trễ giữa lớp 0–4 frame và đuôi tắt 0,1–0,45 giây. Đặt mốc va chạm trên timeline. Tắt toàn bộ lớp phụ để so pose, mốc tác động và đường bao. Bật lại từng lớp và chạy đủ các trường hợp mô tả ở trên trước khi duyệt.
