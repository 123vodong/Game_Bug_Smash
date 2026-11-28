# Prompt Three.js · Sprint (sprint)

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

Cho Sprint chạy vào tầm, bắt đầu W rồi dùng Q và E trên cùng tuyến di chuyển. Khi W hết, đồng hồ hồi về đúng Q/E đã dùng. Có lượt dùng R cho một đồng minh đang chạy theo phía sau, cùng tiến vào đánh sau buff.

## Idle

### Cảnh thử

Giữ Sprint sau vạch xuất phát, bia chạy phía xa. Phát hai chu kỳ và theo dõi gót không đổi điểm trụ.

### Hoạt ảnh và các lớp hiệu ứng

Nhón gót hai nhịp nhỏ và nhìn đồng hồ ở nhịp thứ hai, băng đô nảy nhẹ trễ. Thân giữ tư thế sẵn sàng, vòng 1,25 giây.

1. Đồng hồ lắc ngược với nhịp gót.
2. Băng đô lắc trễ, gót luôn quay trên một trục.
3. Vạch kim sáng khi chạm mốc nghỉ.

**Điều khiển và kiểm tra.** Chỉnh chu kỳ 1–3 giây, biên độ nhún 0–150% thiết kế và độ trễ đạo cụ 0–4 frame. Xem hai vòng nối tiếp và một lượt tắt lớp phụ. Bàn chân hoặc bánh xe phải giữ điểm tiếp xúc và cuối vòng phải khớp pose đầu.

## Đánh thường

### Cảnh thử

Cho Sprint bước vào tầm rồi vụt đồng hồ. Ở lượt hụt, bia lùi trước giờ chạm và Sprint kết thúc động tác tại cùng vị trí.

### Hoạt ảnh và các lớp hiệu ứng

Khoát đồng hồ ngang từ vai sang bia, cung cam ngắn tái hiện đường tay. Bật mạt trắng khi chạm rồi hạ khuỷu.

1. Cố định chân gần bia, xoay hông trước vai.
2. Cho cung cam đậm ở rìa ngoài, đuôi mỏng.
3. Mảnh trắng nảy một lần rồi chìm.

**Điều khiển và kiểm tra.** Chỉnh riêng độ dài lấy đà 0,08–0,30 giây, bề rộng vệt 50–150%, số mảnh 0–12 và độ dài chớp 1–3 frame. Thử lượt trúng và lượt hụt. Khi hụt, vệt vẫn chạy hết đường nhưng bia không giật hoặc lóe. Trả pose theo follow-through, không giật về idle.

## Q · Daily Stand-up

### Cảnh thử

Đặt một bia cạnh Sprint, một ngoài vòng. Dậm rồi cho hai bia cùng chạy, chỉ bia trong có chớp và tốc độ giảm.

### Hoạt ảnh và các lớp hiệu ứng

Nâng đồng hồ qua đầu và dậm xuống. Vòng cam bẹt xuất phát từ chân, các vạch giờ xòe ra quanh vùng. Bia nhún xuống ở điểm vòng chạm rồi có vòng chậm thấp.

1. Chia vòng thành 12 vạch, xung đi dọc sàn.
2. Lõi trắng chỉ giữ 1 frame lúc dậm.
3. Vạch dưới bia gãy ra ngoài và để vòng chậm.

**Điều khiển và kiểm tra.** Cho điều chỉnh riêng độ dày lõi/viền 50–150%, mật độ lớp phụ 0–200%, độ trễ giữa lớp 0–4 frame và đuôi tắt 0,1–0,45 giây. Đặt mốc va chạm trên timeline. Tắt toàn bộ lớp phụ để so pose, mốc tác động và đường bao. Bật lại từng lớp và chạy đủ các trường hợp mô tả ở trên trước khi duyệt.

## W · Sprint Planning

### Cảnh thử

Mở W, dùng Q và E trong 4 giây với mục tiêu hợp lệ. So trước và sau lúc đồng hồ đóng. Chạy lượt dùng Q sau khi W hết để xác nhận không nhận hoàn.

### Hoạt ảnh và các lớp hiệu ứng

Bấm đồng hồ và dựng vòng thời gian 4 giây chia lát. Mỗi Q/E trong vòng để lại một dấu trên mặt. Khi hết, dấu chạy ngược về biểu tượng Q/E để minh họa hoàn 60% hồi chiêu tương ứng.

1. Vòng có 4 phần tắt theo thời gian.
2. Ghi dấu Q/E ở thời điểm cast thật rồi cho nhịp hồi chạy ngược.
3. Lượt không dùng chiêu chỉ đóng đồng hồ, không tạo hoàn giả.

**Điều khiển và kiểm tra.** Cho điều chỉnh riêng độ dày lõi/viền 50–150%, mật độ lớp phụ 0–200%, độ trễ giữa lớp 0–4 frame và đuôi tắt 0,1–0,45 giây. Đặt mốc va chạm trên timeline. Tắt toàn bộ lớp phụ để so pose, mốc tác động và đường bao. Bật lại từng lớp và chạy đủ các trường hợp mô tả ở trên trước khi duyệt.

## E · Story Points

### Cảnh thử

Đặt bia ở B, cho Sprint nhảy từ A. Bia phụ thử đánh giữa lúc Sprint trên không rồi thử sau khi đáp. Lượt kết liễu tướng cho thấy E sẵn sàng lại.

### Hoạt ảnh và các lớp hiệu ứng

Khụy gối rồi nhảy tới bia theo cung parabol. Vòng đất ở điểm đến đặt từ đầu, silhouette nhạt trong pha không thể chọn. Lúc rơi chớp, sóng và dấu stun 0,7 giây. Nếu hạ tướng, bật lại dấu E.

1. Thử nhảy hai cự ly với cùng pose đỉnh.
2. Tạo vệt quỹ đạo hẹp và hạt đất chạy riêng.
3. Dấu stun bám bia, nhịp hoàn E chỉ khi đủ điều kiện.

**Điều khiển và kiểm tra.** Cho điều chỉnh riêng độ dày lõi/viền 50–150%, mật độ lớp phụ 0–200%, độ trễ giữa lớp 0–4 frame và đuôi tắt 0,1–0,45 giây. Đặt mốc va chạm trên timeline. Tắt toàn bộ lớp phụ để so pose, mốc tác động và đường bao. Bật lại từng lớp và chạy đủ các trường hợp mô tả ở trên trước khi duyệt.

## R · All Hands Sprint

### Cảnh thử

Xếp một đồng minh trong và một ngoài vùng. Sau cast, cả hai chạy cùng một đoạn và đánh bia để thấy buff chạy, AD và AS trong 5 giây.

### Hoạt ảnh và các lớp hiệu ứng

Dơ còi, xung cam tách thành nhánh tới đồng minh trong vùng. Từng người có vệt gót và vòng tay riêng đọc được tăng chạy/đánh, giữ 5 giây. Thêm bia ngoài biên để so sánh.

1. Chia dải chạy thành gót cam, tay vàng.
2. Mỗi đồng minh được phát từ vị trí của họ, không đổ đầy vùng.
3. Nhịp cuối thu vệt từ đuôi rồi xóa dấu.

**Điều khiển và kiểm tra.** Cho điều chỉnh riêng độ dày lõi/viền 50–150%, mật độ lớp phụ 0–200%, độ trễ giữa lớp 0–4 frame và đuôi tắt 0,1–0,45 giây. Đặt mốc va chạm trên timeline. Tắt toàn bộ lớp phụ để so pose, mốc tác động và đường bao. Bật lại từng lớp và chạy đủ các trường hợp mô tả ở trên trước khi duyệt.
