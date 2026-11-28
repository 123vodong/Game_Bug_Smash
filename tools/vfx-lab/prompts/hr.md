# Prompt Three.js · Hira (hr)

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

Cho Hira vừa di chuyển vừa dùng Q để bia đổi hướng về phía cô, đặt E trên tuyến bia vừa đi rồi thử R nếu bia còn trong vùng. W nối hai đồng minh đang đi, cho họ nhận hit rồi tách xa để thấy dây thật sự ngắt.

## Idle

### Cảnh thử

Đặt Hira đối diện đồng minh đang đi ngang. Đầu gật theo đồng minh trong khi chân giữ nguyên, clipboard không xuyên thân khi đổi góc.

### Hoạt ảnh và các lớp hiệu ứng

Tay lật mép clipboard, đầu gật nhẹ như đang nghe. Mắt dõi bia rồi trở về giữa, tóc búi theo thân trễ hai frame. Vòng 1,8 giây.

1. Clipboard hơi xoay về hướng bia.
2. Tóc búi kéo trễ 2 frame và tăng tốc khi gật.
3. Tay giữ đúng mép tờ giấy.

**Điều khiển và kiểm tra.** Chỉnh chu kỳ 1–3 giây, biên độ nhún 0–150% thiết kế và độ trễ đạo cụ 0–4 frame. Xem hai vòng nối tiếp và một lượt tắt lớp phụ. Bàn chân hoặc bánh xe phải giữ điểm tiếp xúc và cuối vòng phải khớp pose đầu.

## Đánh thường

### Cảnh thử

Cho bia chạy cắt đường giấy gập. Một lượt nhận vết gấp đúng vị trí chạm, một lượt bia bước ra khiến hit bỏ qua.

### Hoạt ảnh và các lớp hiệu ứng

Búng một tờ giấy gập có viền hồng, tờ xoay một góc rồi lao thẳng, vệt hồng ngắn. Bia trúng bật dấu giấy gấp rồi tắt.

1. Gập tờ giấy thành thể tích có hai mặt tông khác.
2. Cho 5 mảnh rơi theo hướng cắt.
3. Dấu gấp nhỏ sát mặt bia, trả màu sau 0,18 giây.

**Điều khiển và kiểm tra.** Chỉnh riêng độ dài lấy đà 0,08–0,30 giây, bề rộng vệt 50–150%, số mảnh 0–12 và độ dài chớp 1–3 frame. Thử lượt trúng và lượt hụt. Khi hụt, vệt vẫn chạy hết đường nhưng bia không giật hoặc lóe. Trả pose theo follow-through, không giật về idle.

## Q · Feedback Hook

### Cảnh thử

Đặt bia ở B quay lệch khỏi Hira, bia thứ hai sau B. Khi viên chạm B, B quay và tự bước về Hira trong 1,1 giây. Bia sau không bị kéo theo.

### Hoạt ảnh và các lớp hiệu ứng

Rút thiệp từ clipboard, cho lõi sáng giữa phong bì trên đường bay. Dừng ở bia đầu, thiệp mở thành dấu charm. Bia quay và bước về Hira trong 1,1 giây, tay bia hạ xuống.

1. Mở thiệp từ hai góc lệch 2 frame.
2. Đường charm từ chân bia hướng về Hira, giữ bia tự bước.
3. Dừng vòng ở 1,1 giây và trả tư thế chiến đấu.

**Điều khiển và kiểm tra.** Cho điều chỉnh riêng độ dày lõi/viền 50–150%, mật độ lớp phụ 0–200%, độ trễ giữa lớp 0–4 frame và đuôi tắt 0,1–0,45 giây. Đặt mốc va chạm trên timeline. Tắt toàn bộ lớp phụ để so pose, mốc tác động và đường bao. Bật lại từng lớp và chạy đủ các trường hợp mô tả ở trên trước khi duyệt.

## W · Buddy System

### Cảnh thử

Đặt ba đồng minh với khoảng cách khác nhau, chọn một để xác nhận đầu dây còn lại là người gần nhất. Đánh một đầu rồi cho hai người tách quá 900 px và đánh lại để so chia sát thương.

### Hoạt ảnh và các lớp hiệu ứng

Chọn đồng minh, tìm người gần nhất của họ và nối hai đầu dây hồng, giữ 6 giây. Khi đánh một người, xung tách đôi chạy trên dây theo lượng chia. Thử kéo xa hơn 900 px để dây căng rồi đứt.

1. Spline có hai luồng chạy đối hướng khi nhận hit.
2. Độ căng tăng theo cự ly thực.
3. Ngắt dây bằng hai đầu rút ngược và giữ nguyên vị trí hai bia.

**Điều khiển và kiểm tra.** Cho điều chỉnh riêng độ dày lõi/viền 50–150%, mật độ lớp phụ 0–200%, độ trễ giữa lớp 0–4 frame và đuôi tắt 0,1–0,45 giây. Đặt mốc va chạm trên timeline. Tắt toàn bộ lớp phụ để so pose, mốc tác động và đường bao. Bật lại từng lớp và chạy đủ các trường hợp mô tả ở trên trước khi duyệt.

## E · Policy Update

### Cảnh thử

Cast vùng tại B, cho một bia vào giữa thời lượng rồi rời ra. Một bia khác đi ngoài mép, chỉ bia trong nhận nhịp và chậm.

### Hoạt ảnh và các lớp hiệu ứng

Đóng dấu trên sàn, giấy loang ra thành vùng có rìa nét và nếp ranh giới. Giữ 3 giây với nhịp cháy thấp, bia chỉ lóe khi ở trong. Mép cuộn vào khi kết thúc.

1. Vùng loang ra từ tâm theo bốn góc giấy.
2. Nhịp cháy là cạnh gập ngắn, không thành cột cao.
3. Dùng bia ở mép để canh nhịp áp dụng và hết hiệu lực.

**Điều khiển và kiểm tra.** Cho điều chỉnh riêng độ dày lõi/viền 50–150%, mật độ lớp phụ 0–200%, độ trễ giữa lớp 0–4 frame và đuôi tắt 0,1–0,45 giây. Đặt mốc va chạm trên timeline. Tắt toàn bộ lớp phụ để so pose, mốc tác động và đường bao. Bật lại từng lớp và chạy đủ các trường hợp mô tả ở trên trước khi duyệt.

## R · Mandatory Meeting

### Cảnh thử

Đặt hai bia trong vùng 0,65 giây, cho một bia chạy ra trước mốc nổ. Bia còn trong thử đánh thường và cast để so silence 2,5 giây.

### Hoạt ảnh và các lớp hiệu ứng

Kẻ vòng lịch với các đoạn đồng hồ gấp dần trong 0,65 giây. Dấu lịch rơi sát sàn tạo chớp, bia bị chậm và biểu tượng tiếng nói khóa lại 2,5 giây. Giữ rõ đòn đánh thường vẫn dùng được khi silence.

1. Đồng hồ sàn co theo 3 nấc rồi khóa ở 0,65 giây.
2. Lóe nổ giữ ở mặt đất, dấu silence giữ trên bia.
3. Cho một lượt bia đánh thường, một lượt thử cast bị khóa.

**Điều khiển và kiểm tra.** Cho điều chỉnh riêng độ dày lõi/viền 50–150%, mật độ lớp phụ 0–200%, độ trễ giữa lớp 0–4 frame và đuôi tắt 0,1–0,45 giây. Đặt mốc va chạm trên timeline. Tắt toàn bộ lớp phụ để so pose, mốc tác động và đường bao. Bật lại từng lớp và chạy đủ các trường hợp mô tả ở trên trước khi duyệt.
