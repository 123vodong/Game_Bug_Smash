# Prompt Three.js · Pixel (pixel)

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

Đi theo tuyến tuần tra mới mỗi vòng. Ghi live các mẫu vị trí ít nhất 3,25 giây, rồi bấm E tại vị trí đang đi tới. Đọc mẫu cách đúng 3 giây để dịch về. Cảnh phối hợp đặt Q cắt ngang tuyến bia, cho bia dính Glitch rồi mới W hoặc R lên cùng bia.

## Idle

### Cảnh thử

Đứng tại A cạnh hai vạch sàn, quay về bia và phát hai vòng. Đặt dấu ở gót để thấy chân trụ không trôi khi đầu và bút chuyển động.

### Hoạt ảnh và các lớp hiệu ứng

Giữ chân trụ, nghiêng đầu soi layout. Đầu bút gõ hai nhịp rồi trượt vào tư thế nghỉ. Một con trỏ vuông bám đầu bút và tắt giữa hai nhịp. Vòng 1,7 giây.

1. 4 nhịp 0,4 giây: nhìn bia, gõ, kiểm tra nét, nghỉ.
2. Con trỏ trễ 2 frame so với bút.
3. Khi ngẩng lên, con trỏ khóa rồi thu về cổ tay.

**Điều khiển và kiểm tra.** Chỉnh chu kỳ 1–3 giây, biên độ nhún 0–150% thiết kế và độ trễ đạo cụ 0–4 frame. Xem hai vòng nối tiếp và một lượt tắt lớp phụ. Bàn chân hoặc bánh xe phải giữ điểm tiếp xúc và cuối vòng phải khớp pose đầu.

## Đánh thường

### Cảnh thử

Đặt bia ở tầm đánh xa, cho bia bước ngang trước khi bắn. Lượt sau bỏ bia khỏi điểm giao để so viên bay và phản hồi khi trúng/hụt.

### Hoạt ảnh và các lớp hiệu ứng

Rút cổ tay 0,12 giây. Búng một pixel trắng viền hồng, đuôi khối vuông nhỏ dần. Bia nháy đúng lúc chạm rồi rơi ba mảnh pixel.

1. Rút bút -25° rồi quất qua vai.
2. Đầu viên là 1 cube trắng và 2 viền hồng.
3. 6 ô đuôi ngắn dần theo mẫu 100–15%.
4. Tạo 4 ô vỡ quay riêng, rơi trong 0,25 giây.

**Điều khiển và kiểm tra.** Chỉnh riêng độ dài lấy đà 0,08–0,30 giây, bề rộng vệt 50–150%, số mảnh 0–12 và độ dài chớp 1–3 frame. Thử lượt trúng và lượt hụt. Khi hụt, vệt vẫn chạy hết đường nhưng bia không giật hoặc lóe. Trả pose theo follow-through, không giật về idle.

## Q · Laser Fence

### Cảnh thử

Đặt A và kéo B cắt ngang đường đi của hai bia. Một bia đi xuyên giữa hàng rào, bia kia đi song song bên ngoài. Chỉ bia cắt rào bị chậm và có Glitch. Sau 4 giây cho cả hai đi qua cùng một vị trí.

### Hoạt ảnh và các lớp hiệu ứng

Dùng bút chấm điểm A, kéo đường nháp đến B, mọc hai cọc theo thứ tự. Bật lõi trắng và hai thanh tím giữa cọc, giới hạn 520 px và giữ 4 giây. Khi bia cắt ngang, co tia về điểm cắt rồi bật mảnh glitch bám bia, không phủ toàn màn hình.

1. Phát A rồi B lệch 0,08 giây.
2. Chạy dòng UV theo một chiều từ A đến B.
3. Hai thanh viền có khe tối giữa, giữ cọc đến hết 4 giây.
4. Cho bia cắt ở giữa, sát cọc và đi song song ngoài rìa.
5. Kết thúc bằng rút lõi vào hai đầu, cọc gập trễ 3 frame.

**Điều khiển và kiểm tra.** Cho điều chỉnh riêng độ dày lõi/viền 50–150%, mật độ lớp phụ 0–200%, độ trễ giữa lớp 0–4 frame và đuôi tắt 0,1–0,45 giây. Đặt mốc va chạm trên timeline. Tắt toàn bộ lớp phụ để so pose, mốc tác động và đường bao. Bật lại từng lớp và chạy đủ các trường hợp mô tả ở trên trước khi duyệt.

## W · Flexbox Orbs

### Cảnh thử

Xếp một bia chính và hai bia phụ đủ gần để dây chuyền. Đánh dấu Glitch trên bia chính bằng Q trước lượt đầu. Bỏ hai bia phụ ở lượt sau để xem chuỗi tự dừng.

### Hoạt ảnh và các lớp hiệu ứng

Khép hai tay gom orb trong 0,15 giây. Orb lóe lõi trắng tại bia chính, bật sang tối đa hai bia gần lần lượt cách khoảng 3 frame. Dây điện chỉ hiện ở đoạn đang truyền, mục tiêu có Glitch vỡ thêm khối trắng.

1. Orb đi theo 3 đoạn gãy sắc, không vẽ trước nhánh chưa bật.
2. Mỗi điểm chạm đẩy 5 tia dẹt theo pháp tuyến.
3. Orb thứ hai nhỏ 85%, thứ ba 70%.
4. Khi thiếu bia, dừng chuỗi ở bia hợp lệ cuối.

**Điều khiển và kiểm tra.** Cho điều chỉnh riêng độ dày lõi/viền 50–150%, mật độ lớp phụ 0–200%, độ trễ giữa lớp 0–4 frame và đuôi tắt 0,1–0,45 giây. Đặt mốc va chạm trên timeline. Tắt toàn bộ lớp phụ để so pose, mốc tác động và đường bao. Bật lại từng lớp và chạy đủ các trường hợp mô tả ở trên trước khi duyệt.

## E · Ctrl+Z

### Cảnh thử

Đặt mốc A trên sàn ở t=0. Cho Pixel đi A→B trong giây đầu, B→C trong giây thứ hai, C→D trong giây thứ ba. Từ t=3,0 ở D, áp một trạng thái chậm ngay trước cast E. Pixel biến mất tại D và xuất hiện tức thời đúng A, trạng thái bị xóa. Lượt hai giữ nguyên đường đi nhưng cast tại t=3,5 để đích là mẫu t=0,5 giữa A và B. Vẽ đường đứt giúp so lịch sử, không nội suy nhân vật chạy ngược.

### Hoạt ảnh và các lớp hiệu ứng

Đặt một bóng vuông ở vị trí 3 giây trước. Thu pixel ở chân vị trí hiện tại rồi dịch tức thời về bóng, không nội suy đường chạy. Cuộn các ô sáng ngược theo đường và tháo dấu CC ngay lúc đến.

1. Bóng quá khứ chỉ là viền vuông thấp.
2. Lấy ba mẫu pose cũ mỗi 0,04 giây thành vệt lùi.
3. Thân cũ vỡ thành 12 mảnh, thân mới lắp trong 0,12 giây.
4. Khóa hướng sau khi đến, chớp chân rồi trả màu.

**Điều khiển và kiểm tra.** Cho điều chỉnh riêng độ dày lõi/viền 50–150%, mật độ lớp phụ 0–200%, độ trễ giữa lớp 0–4 frame và đuôi tắt 0,1–0,45 giây. Đặt mốc va chạm trên timeline. Tắt toàn bộ lớp phụ để so pose, mốc tác động và đường bao. Bật lại từng lớp và chạy đủ các trường hợp mô tả ở trên trước khi duyệt.

## R · Framework Rewrite

### Cảnh thử

Đặt ba bia, một Glitch trong lane, một thường trong lane và một ngoài mép. Trong 0,7 giây cho bia ngoài di chuyển song song. So điểm chạm và lớp Glitch tăng thêm khi lane xóa.

### Hoạt ảnh và các lớp hiệu ứng

Kẻ hai mép lane trước. Thước vàng quét vào giữa trong 0,7 giây, vẫn giữ mép rõ. Xóa lane bằng một phiến trắng phẳng, bia lóe đồng thời trong dải và vài hàng pixel sập xuống, bia Glitch có thêm vỡ trắng.

1. Kẻ lane với vạch chia khoảng cách.
2. Cho vạch tiến tăng độ sáng ở 0,5–0,7 giây.
3. Phiến quét phân thành 6 hàng với lõi chiếm giữa.
4. Chỉ chia vụn 0,2 giây sau sát thương.

**Điều khiển và kiểm tra.** Cho điều chỉnh riêng độ dày lõi/viền 50–150%, mật độ lớp phụ 0–200%, độ trễ giữa lớp 0–4 frame và đuôi tắt 0,1–0,45 giây. Đặt mốc va chạm trên timeline. Tắt toàn bộ lớp phụ để so pose, mốc tác động và đường bao. Bật lại từng lớp và chạy đủ các trường hợp mô tả ở trên trước khi duyệt.
