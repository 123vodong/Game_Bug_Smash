# Prompt Three.js · Lint (lint)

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

Cho Lint đi qua ba điểm để lần lượt đặt Q, W, E. Cho từng phe tương tác với một ghim, giữ các ghim chưa kích hoạt. Sau đó R nổ chính các ghim còn lại và so phản hồi của bia đã có Nit.

## Idle

### Cảnh thử

Đứng cạnh điểm đặt ghim với bia đi ngang. Theo dõi bút gõ vào một mốc cố định và kính đổi góc qua hai vòng.

### Hoạt ảnh và các lớp hiệu ứng

Một tay giữ bút đỏ, tay kia chỉnh kính một mắt. Bút chấm hai nhịp như đọc diff, thân nghiêng rồi về giữa trong 1,7 giây.

1. Xoay bút qua ngón tay trong 0,3 giây.
2. Kính lóe 1 nhịp khi nghiêng đọc.
3. Mực chỉ hiện ở đầu bút khi hạ tay.

**Điều khiển và kiểm tra.** Chỉnh chu kỳ 1–3 giây, biên độ nhún 0–150% thiết kế và độ trễ đạo cụ 0–4 frame. Xem hai vòng nối tiếp và một lượt tắt lớp phụ. Bàn chân hoặc bánh xe phải giữ điểm tiếp xúc và cuối vòng phải khớp pose đầu.

## Đánh thường

### Cảnh thử

Cho bia chạy ngang trước nét bút. Thử hụt và trúng, tâm vòng mực phải là điểm va thật.

### Hoạt ảnh và các lớp hiệu ứng

Vạch bút như ký tên, nét đỏ bay đầu đậm đuôi thon. Khoanh điểm chạm bia rồi nét vỡ thành ba giọt mực.

1. Nét bút xòe đầu chạm rồi kéo đuôi mảnh.
2. Vòng điểm va cố định ở bia trước khi vỡ.
3. 3 giọt có hai cỡ và độ rơi lệch.

**Điều khiển và kiểm tra.** Chỉnh riêng độ dài lấy đà 0,08–0,30 giây, bề rộng vệt 50–150%, số mảnh 0–12 và độ dài chớp 1–3 frame. Thử lượt trúng và lượt hụt. Khi hụt, vệt vẫn chạy hết đường nhưng bia không giật hoặc lóe. Trả pose theo follow-through, không giật về idle.

## Q · Nit Pin

### Cảnh thử

Rải ghim theo đường bia đi. Bia địch bước lên một ghim, ghim nổ và mất khỏi sàn. Thử đồng minh đi qua một ghim khác và kiểm tra giới hạn 5 ghim.

### Hoạt ảnh và các lớp hiệu ứng

Ném ghim đầu đỏ vào đất, phần đầu nảy lại một lần, báo footprint gọn. Thử một bia dẫm phải để nổ nét kiểm tra, nhận chậm và một lớp Nit. Giữ ghim chưa kích hoạt theo giới hạn 5 ghim/30 giây.

1. Ghim rơi đầu nhọn, rung 2 nhịp khi chạm đất.
2. Footprint giữ nhỏ và ổn định khi chưa bị giẫm.
3. Bia nhận dấu Nit theo tầng và giảm tốc ngay frame nổ.

**Điều khiển và kiểm tra.** Cho điều chỉnh riêng độ dày lõi/viền 50–150%, mật độ lớp phụ 0–200%, độ trễ giữa lớp 0–4 frame và đuôi tắt 0,1–0,45 giây. Đặt mốc va chạm trên timeline. Tắt toàn bộ lớp phụ để so pose, mốc tác động và đường bao. Bật lại từng lớp và chạy đủ các trường hợp mô tả ở trên trước khi duyệt.

## W · Blocker Pin

### Cảnh thử

Dẫn địch vào ghim W, thử ngay đánh thường và một kỹ năng riêng. Chỉ đòn đánh thường bị khóa trong 1,8 giây. Đọc thêm một tầng Nit.

### Hoạt ảnh và các lớp hiệu ứng

Cắm ghim cao hơn Nit với viền chữ thập màu cam. Khi bia dẫm, dấu vũ khí bị gạch trong 1,8 giây và thêm Nit. Cho bia vẫn tung một animation cast để thấy khác stun.

1. Ghim cam có hai vạch đứng cứng.
2. Dấu disarm là vòng sát tay vũ khí, tách khỏi viền Nit.
3. Chạy bia cast thành công trong khi dấu disarm còn.

**Điều khiển và kiểm tra.** Cho điều chỉnh riêng độ dày lõi/viền 50–150%, mật độ lớp phụ 0–200%, độ trễ giữa lớp 0–4 frame và đuôi tắt 0,1–0,45 giây. Đặt mốc va chạm trên timeline. Tắt toàn bộ lớp phụ để so pose, mốc tác động và đường bao. Bật lại từng lớp và chạy đủ các trường hợp mô tả ở trên trước khi duyệt.

## E · Suggestion Pin

### Cảnh thử

Cho địch bước qua ghim E trước, sau đó đồng minh thiếu HP chạy cùng tuyến. Chỉ đồng minh kích hoạt, hồi và tăng tốc so với một đồng minh ngoài tuyến.

### Hoạt ảnh và các lớp hiệu ứng

Chấm ghim lục nhạt, tín hiệu chờ dạng dấu móc. Cho kẻ địch đi qua để thấy ghim vẫn còn, rồi đồng minh chạm thì phát hai nhịp hồi và vệt chạy +25%.

1. Ghim lục đặt trên đế tròn thay vì đế chóp.
2. Vòng hồi hướng tâm rồi dấu gót đi ra ngoài.
3. Cho hai loại bia cùng đụng để xác nhận chỉ đồng minh kích hoạt.

**Điều khiển và kiểm tra.** Cho điều chỉnh riêng độ dày lõi/viền 50–150%, mật độ lớp phụ 0–200%, độ trễ giữa lớp 0–4 frame và đuôi tắt 0,1–0,45 giây. Đặt mốc va chạm trên timeline. Tắt toàn bộ lớp phụ để so pose, mốc tác động và đường bao. Bật lại từng lớp và chạy đủ các trường hợp mô tả ở trên trước khi duyệt.

## R · Merge When Resolved

### Cảnh thử

Đặt đủ ba loại ghim và làm một bia có Nit trước khi bấm R. Cho địch và đồng minh đứng tại đúng các vòng tương ứng. Sau nổ kiểm tra không còn ghim và thử R khi sân trống.

### Hoạt ảnh và các lớp hiệu ứng

Bắt đầu với ba loại ghim, kéo tín hiệu từ bút đến từng ghim trong 2 frame. Nổ tất cả cùng nhịp với vòng 1,5 lần phạm vi, giữ phân biệt đỏ/cam/lục. Bia có Nit nổ thêm vệt trắng theo số lớp.

1. Tín hiệu kích hoạt ít sáng hơn nổ thật.
2. Dùng 3 tâm nổ riêng, vòng nhân 1,5 quanh từng ghim.
3. Dấu Nit vỡ từng tầng khi kết thúc, ghim đã nổ biến mất.

**Điều khiển và kiểm tra.** Cho điều chỉnh riêng độ dày lõi/viền 50–150%, mật độ lớp phụ 0–200%, độ trễ giữa lớp 0–4 frame và đuôi tắt 0,1–0,45 giây. Đặt mốc va chạm trên timeline. Tắt toàn bộ lớp phụ để so pose, mốc tác động và đường bao. Bật lại từng lớp và chạy đủ các trường hợp mô tả ở trên trước khi duyệt.
