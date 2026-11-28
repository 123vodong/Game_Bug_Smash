# Prompt Three.js · Model (model)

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

Tạo preset nạp 3 orb. Cho Model tiến vào tầm, lần lượt thử dùng orb cho Q, W, E và R. Khi ghép hai chiêu, dùng số orb còn lại sau chiêu trước. Cho bia chạy tới tường rồi ghìm tại mép trước khi R gom.

## Idle

### Cảnh thử

Đứng ở A với 0 orb rồi lặp khi có 3 orb. Đếm quỹ đạo riêng trên sàn, giữ tay và đầu dễ đọc khi orb đi qua.

### Hoạt ảnh và các lớp hiệu ứng

Cân lại kính bằng một ngón tay, đầu nhìn theo một orb nổi. Orb đi trên quỹ đạo chậm 2 giây, mỗi orb lệch độ cao để đếm được.

1. 3 orb chạy bán kính và độ cao khác nhau.
2. Nảy đầu 2 frame lúc orb tới đỉnh.
3. Khép chu kỳ khi bảng trở lại góc ban đầu.

**Điều khiển và kiểm tra.** Chỉnh chu kỳ 1–3 giây, biên độ nhún 0–150% thiết kế và độ trễ đạo cụ 0–4 frame. Xem hai vòng nối tiếp và một lượt tắt lớp phụ. Bàn chân hoặc bánh xe phải giữ điểm tiếp xúc và cuối vòng phải khớp pose đầu.

## Đánh thường

### Cảnh thử

Bia chạy qua điểm đặt của viên đạn. So lượt trúng ở góc nhìn xa với lượt hụt, điểm va phải bám đúng bia.

### Hoạt ảnh và các lớp hiệu ứng

Giơ bảng dữ liệu, rút ra một điểm cyan rồi đẩy khỏi tay. Kéo ba điểm yếu hơn theo đuôi. Lúc bia chạm điểm chính, đồ thị gãy một nhịp rồi trở lại.

1. Khối đầu là một điểm trắng trong sáu chấm cyan.
2. Đuôi lấy 5 mẫu cách 0,02 giây.
3. Khi chạm, dải đồ thị tách thành hai đoạn dọc.

**Điều khiển và kiểm tra.** Chỉnh riêng độ dài lấy đà 0,08–0,30 giây, bề rộng vệt 50–150%, số mảnh 0–12 và độ dài chớp 1–3 frame. Thử lượt trúng và lượt hụt. Khi hụt, vệt vẫn chạy hết đường nhưng bia không giật hoặc lóe. Trả pose theo follow-through, không giật về idle.

## Q · Gradient Descent

### Cảnh thử

Đặt bia gần tâm và một bia sát mép. Lặp 0–3 orb từ cùng vị trí, kiểm tra bia mép chỉ trúng khi nằm trong bán kính của lượt đó. Theo dõi orb mất khỏi tay.

### Hoạt ảnh và các lớp hiệu ứng

Gom orb vào tâm bia theo xoắn ốc. Thử lần lượt 0/1/2/3 orb, mỗi orb nới bề rộng và vẫn chạm tâm cùng lúc. Quả cầu ép dẹt xuống sàn rồi co về một điểm trắng, bia lóe tại nhịp sập.

1. Vệt hút xuất phát từ từng orb và đến cùng frame.
2. Nén cầu nhanh 85% ở 0,12 giây cuối.
3. Bia mép trong chớp, bia ngoài đứng yên.
4. Để khối vụn lơ lửng 0,25 giây rồi bay về tâm.

**Điều khiển và kiểm tra.** Cho điều chỉnh riêng độ dày lõi/viền 50–150%, mật độ lớp phụ 0–200%, độ trễ giữa lớp 0–4 frame và đuôi tắt 0,1–0,45 giây. Đặt mốc va chạm trên timeline. Tắt toàn bộ lớp phụ để so pose, mốc tác động và đường bao. Bật lại từng lớp và chạy đủ các trường hợp mô tả ở trên trước khi duyệt.

## W · Overfit

### Cảnh thử

Nạp 1 rồi 3 orb. Đặt một bia địch bắn sau khi khiên dựng, chọn lực bắn để thấy lớp ngoài mất trước. Dùng vạch sàn so tốc độ chạy khi buff.

### Hoạt ảnh và các lớp hiệu ứng

Đưa tay sát vai, kéo 1–3 orb quanh thân. Mỗi orb dựng một lớp khiên riêng có khe nhìn thấy, quay lệch nhịp. Chạy một đòn minh họa ăn mất từng lớp, vẫn để chân rõ khi tăng tốc.

1. Mỗi lớp khiên có trục quay riêng và khe đọc độ dày.
2. Sáng dần từ dưới lên trong 0,15 giây.
3. Bị đánh thì lớp ngoài vỡ 6 ô, lớp trong vẫn giữ.

**Điều khiển và kiểm tra.** Cho điều chỉnh riêng độ dày lõi/viền 50–150%, mật độ lớp phụ 0–200%, độ trễ giữa lớp 0–4 frame và đuôi tắt 0,1–0,45 giây. Đặt mốc va chạm trên timeline. Tắt toàn bộ lớp phụ để so pose, mốc tác động và đường bao. Bật lại từng lớp và chạy đủ các trường hợp mô tả ở trên trước khi duyệt.

## E · Random Forest

### Cảnh thử

Kẻ tường cắt ngang hành lang. Bia thứ nhất đứng đè lên hàng cây lúc mọc. Bia thứ hai đi tới sau khi tường mọc và dừng tại mép, rồi đi tiếp khi tường hết 3,5 giây.

### Hoạt ảnh và các lớp hiệu ứng

Kẻ trục hàng cây, dấu mỗi gốc rung trước khi mọc. Thân khối mọc dọc hàng trong vài frame, rễ khép quanh bia đang chồng lên hàng. Hiện 0–3 orb dưới dạng độ dài hàng, giữ tường 3,5 giây rồi hạ từng khối.

1. Thân mọc trước tán 3 frame, mép chân luôn thấy.
2. Hai đầu tường đổi độ dài theo mức orb.
3. Rễ bám bia ở độ cao thấp và xả đúng thời điểm hết root.
4. Cuối vòng tán rút trước thân.

**Điều khiển và kiểm tra.** Cho điều chỉnh riêng độ dày lõi/viền 50–150%, mật độ lớp phụ 0–200%, độ trễ giữa lớp 0–4 frame và đuôi tắt 0,1–0,45 giây. Đặt mốc va chạm trên timeline. Tắt toàn bộ lớp phụ để so pose, mốc tác động và đường bao. Bật lại từng lớp và chạy đủ các trường hợp mô tả ở trên trước khi duyệt.

## R · Big Data

### Cảnh thử

Rải các bia quanh tâm, một bia ngoài phạm vi. Lặp với 1 và 3 orb, kéo bia trong về cùng tâm và so stun, bia ngoài không di chuyển.

### Hoạt ảnh và các lớp hiệu ứng

Mở lỗ lõi tối, đường sáng bẻ cong về tâm và kéo bia vào. Với 1–3 orb, tách các vòng quỹ đạo để đọc phạm vi tăng. Lõi co rồi bật sáng tại tâm, vòng stun quanh bia giữ theo mức orb.

1. Tia bị cong dùng spline 3 điểm, đuôi mờ.
2. Khối lõi không rời tâm khi trường lực hút bia.
3. Tăng số đường quỹ đạo theo orb thay vì làm trắng toàn vùng.
4. Kết bằng viền stun tách khỏi lõi đã tắt.

**Điều khiển và kiểm tra.** Cho điều chỉnh riêng độ dày lõi/viền 50–150%, mật độ lớp phụ 0–200%, độ trễ giữa lớp 0–4 frame và đuôi tắt 0,1–0,45 giây. Đặt mốc va chạm trên timeline. Tắt toàn bộ lớp phụ để so pose, mốc tác động và đường bao. Bật lại từng lớp và chạy đủ các trường hợp mô tả ở trên trước khi duyệt.
