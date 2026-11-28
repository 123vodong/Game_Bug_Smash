# Prompt Three.js · Brew (barista)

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

Cho Brew vừa di chuyển vừa Q/W/E để ghi thành phần thật vào cốc. Sau đó dùng R phục vụ kết quả từ chuỗi vừa pha. Đổi thứ tự và loại nguyên liệu để kiểm tra biến thể, cốc phải rỗng sau khi phục vụ.

## Idle

### Cảnh thử

Đặt Brew tại A, nghiêng cốc qua hai nhịp rồi giữ ngang. Đặt một dấu ngang miệng ly để so độ trễ và tránh nước xuyên cốc.

### Hoạt ảnh và các lớp hiệu ứng

Tay nghiêng cốc để mặt nước dâng nhẹ, đổi chân trụ, một cuộn hơi mảnh tách ra rồi tan. Vòng 1,9 giây.

1. Mặt cà phê trễ 0,07 giây so với cốc nghiêng.
2. Hơi cuộn một vòng nhỏ rồi vỡ thành hai nhánh.
3. Vòng lặp khép khi cốc về ngang.

**Điều khiển và kiểm tra.** Chỉnh chu kỳ 1–3 giây, biên độ nhún 0–150% thiết kế và độ trễ đạo cụ 0–4 frame. Xem hai vòng nối tiếp và một lượt tắt lớp phụ. Bàn chân hoặc bánh xe phải giữ điểm tiếp xúc và cuối vòng phải khớp pose đầu.

## Đánh thường

### Cảnh thử

Cho bia đi ngang điểm giao của hạt cà phê. So vết nứt của hạt khi trúng với quỹ đạo đi tiếp khi hụt.

### Hoạt ảnh và các lớp hiệu ứng

Búng một hạt cà phê từ miệng cốc, hạt nâu lõi sáng quay theo trục dài. Chạm bia nứt đôi với giọt màu hổ phách.

1. Đầu hạt kéo dài 1,6 lần và xoay nửa vòng.
2. Đuôi gồm 4 giọt nhỏ, cả hai tông hổ phách.
3. Tổn thương cho một chớp nhỏ rồi hai mảnh nâu rơi.

**Điều khiển và kiểm tra.** Chỉnh riêng độ dài lấy đà 0,08–0,30 giây, bề rộng vệt 50–150%, số mảnh 0–12 và độ dài chớp 1–3 frame. Thử lượt trúng và lượt hụt. Khi hụt, vệt vẫn chạy hết đường nhưng bia không giật hoặc lóe. Trả pose theo follow-through, không giật về idle.

## Q · Espresso Shot

### Cảnh thử

Đặt ba bia theo hướng ba luồng và một bia lệch. Cho bia trúng thử đánh trong 1 giây mù. Xác nhận thêm đúng một SHOT vào cốc.

### Hoạt ảnh và các lớp hiệu ứng

Ép cốc về trước, phun ba luồng cà phê lệch nhau 1–2 frame, lõi sáng ở gốc và giọt kéo phía sau. Bia trúng có vòng chậm và lớp mù 1 giây, thêm dấu SHOT vào ly.

1. Cả ba luồng có lõi, giọt và đuôi riêng.
2. Tia hơi ngước lúc mới ra, sau đó hạ xuống.
3. Dấu mù xuất hiện ngay lúc chạm và tắt sau 1 giây.

**Điều khiển và kiểm tra.** Cho điều chỉnh riêng độ dày lõi/viền 50–150%, mật độ lớp phụ 0–200%, độ trễ giữa lớp 0–4 frame và đuôi tắt 0,1–0,45 giây. Đặt mốc va chạm trên timeline. Tắt toàn bộ lớp phụ để so pose, mốc tác động và đường bao. Bật lại từng lớp và chạy đủ các trường hợp mô tả ở trên trước khi duyệt.

## W · Steamed Milk

### Cảnh thử

Đặt hai đồng minh thiếu HP trong vùng và một ngoài. Sau xung hồi cho họ chạy tới vạch để thấy tăng tốc. Thêm một MILK đúng lúc hơi được phát.

### Hoạt ảnh và các lớp hiệu ứng

Nâng tay tạo xoáy hơi trắng kem trên đầu cốc. Gửi các dải nhỏ tới đồng minh trong vùng, tới nơi bung nhịp hồi và vệt gót. Thêm dấu MILK, giữ hơi dưới đường nhìn.

1. Hơi làm bằng 3 ribbon cuộn, tắt từ ngọn về gốc.
2. Hạt hồi bay tới từng đồng minh chứ không bùng toàn bản đồ.
3. Dấu MILK tăng một nấc đúng nhịp phục vụ.

**Điều khiển và kiểm tra.** Cho điều chỉnh riêng độ dày lõi/viền 50–150%, mật độ lớp phụ 0–200%, độ trễ giữa lớp 0–4 frame và đuôi tắt 0,1–0,45 giây. Đặt mốc va chạm trên timeline. Tắt toàn bộ lớp phụ để so pose, mốc tác động và đường bao. Bật lại từng lớp và chạy đủ các trường hợp mô tả ở trên trước khi duyệt.

## E · Syrup Spill

### Cảnh thử

Đặt vòng tại B, cho một bia bước vào trước va và một bia bước ra khỏi mép. So dấu chậm và số thành phần SYRUP.

### Hoạt ảnh và các lớp hiệu ứng

Đổ xi-rô thành cung dày đứt giọt, chạm đất gom thành mảng hổ phách và đường rìa nhớt. Bia trong điểm nổ có vệt chậm 50%, thêm dấu SYRUP.

1. Giọt nhớt kéo đuôi, vỡ thành 5 giọt sắc ở rìa.
2. Mảng dưới đất co theo lực căng bề mặt.
3. Nhịp phản hồi chậm chỉ nằm ở đế bia.

**Điều khiển và kiểm tra.** Cho điều chỉnh riêng độ dày lõi/viền 50–150%, mật độ lớp phụ 0–200%, độ trễ giữa lớp 0–4 frame và đuôi tắt 0,1–0,45 giây. Đặt mốc va chạm trên timeline. Tắt toàn bộ lớp phụ để so pose, mốc tác động và đường bao. Bật lại từng lớp và chạy đủ các trường hợp mô tả ở trên trước khi duyệt.

## R · Serve

### Cảnh thử

Chuẩn bị từng công thức bằng Q/W/E, rồi R với SHOT, MILK, SYRUP, Mocha và ly trống. Đổi bia địch hoặc đồng minh theo công thức. Lặp một và ba thành phần để so cường độ và thấy cốc rỗng sau Serve.

### Hoạt ảnh và các lớp hiệu ứng

Trộn 0–3 dấu rồi nghiêng ly, lặp 5 lượt: SHOT nổ giật và stun. MILK phủ vòng hồi và khiên. SYRUP kéo vệt nhanh quanh chân đồng minh. Hòa hoặc ba loại mở vùng Mocha nhiều lớp. Ly trống chỉ nhỏ một giọt. Độ dày tăng theo số thành phần.

1. SHOT: lõi đỏ nén, nổ tia ngắn và dấu stun.
2. MILK: màng kem khép lên quanh đồng minh, xung hồi chạy vào giữa.
3. SYRUP: hai dây vàng bám gót chạy, vệt mảnh dọc hướng đi.
4. Mocha: vòng loang hai màu xen kẽ, ly trống chỉ có giọt nhỏ tắt nhanh.

**Điều khiển và kiểm tra.** Cho điều chỉnh riêng độ dày lõi/viền 50–150%, mật độ lớp phụ 0–200%, độ trễ giữa lớp 0–4 frame và đuôi tắt 0,1–0,45 giây. Đặt mốc va chạm trên timeline. Tắt toàn bộ lớp phụ để so pose, mốc tác động và đường bao. Bật lại từng lớp và chạy đủ các trường hợp mô tả ở trên trước khi duyệt.
