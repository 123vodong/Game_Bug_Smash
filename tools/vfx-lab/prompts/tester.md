# Prompt Three.js · Tester (tester)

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

Cho Tester đi tới chỗ bắn và đặt W để drone đánh dấu mục tiêu di động. Sau đó Q hoặc R bắn vào đúng mục tiêu đã đánh dấu. Chạy lượt E né trước khi ngắm lại để thấy điểm bắn xuất phát từ vị trí mới.

## Idle

### Cảnh thử

Đứng sau vạch ngắm, cho bia đi ngang. Đầu và kính theo bia trong một nhịp rồi về nghỉ, chân không trượt.

### Hoạt ảnh và các lớp hiệu ứng

Gót chân sau khẽ nhấc, nghiêng kính về phía kính lúp. Xoay cổ tay một nhịp, điểm phản quang chạy qua kính rồi mất. Vòng 1,5 giây.

1. Dịch trọng lượng theo nhịp 1–2–nghỉ.
2. Mặt kính giật một góc rất nhỏ khi nâng kính lúp.
3. Giữ hướng nhìn khác hướng cổ tay 2 frame.

**Điều khiển và kiểm tra.** Chỉnh chu kỳ 1–3 giây, biên độ nhún 0–150% thiết kế và độ trễ đạo cụ 0–4 frame. Xem hai vòng nối tiếp và một lượt tắt lớp phụ. Bàn chân hoặc bánh xe phải giữ điểm tiếp xúc và cuối vòng phải khớp pose đầu.

## Đánh thường

### Cảnh thử

Cho hai bia đi ngang hai đường riêng. Bắn vào điểm giao đầu tiên để xem chớp va chạm, rồi cho bia đổi nhịp để thử hụt.

### Hoạt ảnh và các lớp hiệu ứng

Kê kính như ống ngắm, vai giật nhẹ khi nhả. Viên nhỏ trắng cam có đuôi mảnh hình chữ V, để lại nếp nứt màu cam trên bia trong 0,15 giây.

1. Viên đầu nhọn sáng hơn đuôi.
2. Vỏ tụt lùi ở tay trong 3 frame đầu.
3. Dập nhỏ ở bia và giãn một tia bên hông.

**Điều khiển và kiểm tra.** Chỉnh riêng độ dài lấy đà 0,08–0,30 giây, bề rộng vệt 50–150%, số mảnh 0–12 và độ dài chớp 1–3 frame. Thử lượt trúng và lượt hụt. Khi hụt, vệt vẫn chạy hết đường nhưng bia không giật hoặc lóe. Trả pose theo follow-through, không giật về idle.

## Q · Unit Test

### Cảnh thử

Đặt hai bia thẳng hàng gần và một bia xa. Thử nhả sớm, rồi giữ đủ 1,4 giây để kiểm tra tầm và các hit xuyên. Cho drone đánh dấu một bia trước lượt cuối.

### Hoạt ảnh và các lớp hiệu ứng

Giữ vai cố định và thu các vạch sáng vào nòng. Thử nhả sớm và giữ đủ 1,4 giây, dải ngắm dài dần. Viên xuyên qua các bia theo thứ tự, mỗi bia có chớp riêng, bia Spotted bật thêm vòng cam.

1. Dùng ba nấc tích với vạch thước ngoài nòng.
2. Vệt ngắm kéo về phía trước chứ không nở ngang.
3. Các lỗ xuyên cách nhau theo vị trí trúng.
4. Lõi sáng giảm nhanh sau khi viên ra khỏi màn.

**Điều khiển và kiểm tra.** Cho điều chỉnh riêng độ dày lõi/viền 50–150%, mật độ lớp phụ 0–200%, độ trễ giữa lớp 0–4 frame và đuôi tắt 0,1–0,45 giây. Đặt mốc va chạm trên timeline. Tắt toàn bộ lớp phụ để so pose, mốc tác động và đường bao. Bật lại từng lớp và chạy đủ các trường hợp mô tả ở trên trước khi duyệt.

## W · Scout Drone

### Cảnh thử

Đặt bụi che một bia. Cho drone bay vào từ ngoài bụi, bật tầm nhìn và đánh dấu bia khi quét tới. Di chuyển bia ra khỏi vùng quét và theo dõi thời gian đánh dấu.

### Hoạt ảnh và các lớp hiệu ứng

Tung drone từ lòng bàn tay, mở cánh và bay tới điểm ngắm. Trong 7 giây quay mắt quét qua bụi. Làm bia trong bụi hiện ra cùng dấu Spotted 3 giây, cho tách riêng vòng quét và dấu.

1. Drone có 4 cánh mở lệch frame.
2. Đường bay cong nhẹ rồi dừng giật một nhịp.
3. Cone scan quay theo mắt, đánh dấu bia sau vùng bụi.
4. Khi hết thời gian gập rotor và hạ xuống.

**Điều khiển và kiểm tra.** Cho điều chỉnh riêng độ dày lõi/viền 50–150%, mật độ lớp phụ 0–200%, độ trễ giữa lớp 0–4 frame và đuôi tắt 0,1–0,45 giây. Đặt mốc va chạm trên timeline. Tắt toàn bộ lớp phụ để so pose, mốc tác động và đường bao. Bật lại từng lớp và chạy đủ các trường hợp mô tả ở trên trước khi duyệt.

## E · Edge Case

### Cảnh thử

Đặt hai bia dọc đường lùi, một bia lệch bên. Đưa Tester từ A qua hai bia đến B, lưới phải nằm trên tuyến thực. Chỉ bia trên tuyến có chớp và chậm.

### Hoạt ảnh và các lớp hiệu ứng

Lùi bằng cú chống một tay, chân thu trong khi bay. Bung lưới hình thoi trên đường đi và kéo căng từng sợi. Mục tiêu trên đường bị chậm với vệt lưới đọng thấp, chân Tester chạm sàn rồi mới đứng thẳng.

1. Đặt điểm rời đất và điểm đáp bằng hai chấm thấp.
2. Trong không trung, lưới mở từ đường chéo trước.
3. Khi chạm bia giữ lưới quấn thấp rồi rút sợi theo cạnh.

**Điều khiển và kiểm tra.** Cho điều chỉnh riêng độ dày lõi/viền 50–150%, mật độ lớp phụ 0–200%, độ trễ giữa lớp 0–4 frame và đuôi tắt 0,1–0,45 giây. Đặt mốc va chạm trên timeline. Tắt toàn bộ lớp phụ để so pose, mốc tác động và đường bao. Bật lại từng lớp và chạy đủ các trường hợp mô tả ở trên trước khi duyệt.

## R · Regression Barrage

### Cảnh thử

Dựng vạch từ xa, đặt hai tướng địch cùng tuyến. Cho bia trước bước vào trong 0,45 giây báo chiêu. Viên chạm bia trước và dừng. Sau đó cho bia trước bước ra để so hit lên bia sau đã Spotted.

### Hoạt ảnh và các lớp hiệu ứng

Kê một gối, vẽ đường cảnh báo nối xa và khóa nòng 0,45 giây. Rời nòng bằng tia trắng lõi hẹp có vỏ cam. Dừng ở tướng đầu tiên như camera bám viên, chỉ bia Spotted có lớp lóe trắng tăng thêm.

1. Tách đèn báo đường và đèn cò.
2. Giữ đầu viên thon với viền cam, không đẩy sáng hết lane.
3. Thử hai bia trên đường, bia sau không nhận chớp nếu bia trước đã chặn.

**Điều khiển và kiểm tra.** Cho điều chỉnh riêng độ dày lõi/viền 50–150%, mật độ lớp phụ 0–200%, độ trễ giữa lớp 0–4 frame và đuôi tắt 0,1–0,45 giây. Đặt mốc va chạm trên timeline. Tắt toàn bộ lớp phụ để so pose, mốc tác động và đường bao. Bật lại từng lớp và chạy đủ các trường hợp mô tả ở trên trước khi duyệt.
